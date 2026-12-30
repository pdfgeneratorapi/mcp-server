
/**
 * StreamableHTTP server setup for HTTP-based MCP communication using Hono
 */
import { Hono, type MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { v4 as uuid } from 'uuid';
import {
  WebStandardStreamableHTTPServerTransport,
  createMcpHandler,
  isInitializeRequest,
  isLegacyRequest,
  type JSONRPCErrorResponse,
  type McpHttpHandler,
} from "@modelcontextprotocol/server";

// Import server configuration constants and factory
import { SERVER_NAME, SERVER_VERSION } from './config.js';
import { createMcpServer } from './server.js';
import { log } from './logger.js';
import { loadAuthConfig, type AuthConfig } from './auth/config.js';
import { buildProtectedResourceMetadata } from './auth/protectedResourceMetadata.js';
import { requireBearerToken } from './auth/middleware.js';
import { createRemoteKeySetProvider } from './auth/asMetadata.js';
import { createTokenVerifier, type TokenVerifier } from './auth/verifier.js';
import { createMintedCredentials, isEndedGrant, type UpstreamCredentials } from './credentials/upstream.js';
import { createInMemorySessionStore, ownedBy, ownerOf, type Session, type SessionOwner, type SessionStore } from './sessions/store.js';
import { endCancelledAnswers } from './transport/cancelledAnswers.js';
import { guardRequests, limitChunkedBody, loadTransportLimits } from './transport/guards.js';
import { identityKey, limitRequests, loadRateLimits, RateLimiter, tooManyRequests } from './transport/rateLimit.js';
import type { AuthInfo } from '@modelcontextprotocol/server';
import { loadScopeEnforcement, mayCallTool, SUPPORTED_SCOPES } from './auth/scopes.js';
import { challenges } from './auth/challenges.js';
import { scopedCallOf } from './metaTools.js';
import { clientInfoOf, describeRequest, envelopeClientOf, logRequests, logToolCall, type RequestFacts } from './telemetry.js';

// Constants
const SESSION_ID_HEADER_NAME = "mcp-session-id";
const JSON_RPC = "2.0";
const SESSION_TTL_MS = parseInt(process.env.SESSION_TTL_MINUTES || '30', 10) * 60 * 1000;
const SESSION_CLEANUP_INTERVAL_MS = 60 * 1000; // Check every minute
const SESSION_RETRY_AFTER_SECONDS = '60';
const WELL_KNOWN_PROTECTED_RESOURCE_PATH = '/.well-known/oauth-protected-resource';
const METADATA_CACHE_CONTROL = 'public, max-age=3600';

/**
 * StreamableHTTP MCP Server handler
 */
class MCPStreamableHttpServer {
  private cleanupTimer: ReturnType<typeof setInterval>;
  private readonly modern: McpHttpHandler;
  /** The telemetry of each 2026-07-28 request, for the tool handler of the server built for it. */
  private readonly modernFacts = new WeakMap<Request, RequestFacts>();
  /** The owners of the sessions being opened: each holds its place until the store has the session. */
  private readonly opening = new Set<SessionOwner>();

  constructor(
    private readonly credentials: UpstreamCredentials,
    private readonly resourceMetadataUrl: string,
    private readonly issuer: string,
    private readonly maxSessions: number,
    private readonly sessions: SessionStore = createInMemorySessionStore(),
    private readonly initializeLimiter: RateLimiter = new RateLimiter(0),
    private readonly maxSessionsPerSubject = 0,
    private readonly sessionMinIdleMs = 0,
  ) {
    this.cleanupTimer = setInterval(() => this.cleanupStaleSessions(), SESSION_CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref();

    // 2026-07-28 requests carry no session: a server is built for each one, and 2025-era
    // traffic never reaches this handler, so it keeps its sessions below
    this.modern = createMcpHandler(
      ({ requestInfo }) => createMcpServer(this.credentials, (record) => {
        const facts = requestInfo && this.modernFacts.get(requestInfo);

        if (facts) {
          facts.toolCall = record;
        }
      }),
      {
        legacy: 'reject',
        onerror: (error) => log.warn(`MCP request rejected: ${error.message}`),
      },
    );
  }

  /**
   * Remove sessions that have been idle longer than SESSION_TTL_MS
   */
  private cleanupStaleSessions() {
    for (const sessionId of this.sessions.expired(SESSION_TTL_MS, Date.now())) {
      log.debug(`Session expired (idle > ${SESSION_TTL_MS / 60000}m): ${sessionId}`);
      this.destroySession(sessionId);
    }
  }

  /**
   * Makes room for one more session of this workspace at its share. The share is per workspace, the
   * access token's subject: the token does not name the person who connected it. Only a session with
   * no request in flight that has been idle for the minimum time is closed, least recently active
   * first, and its client opens a new one.
   *
   * @returns null once there is room, or the seconds until a session may make room
   */
  private makeRoomFor(owner: SessionOwner): number | null {
    if (this.maxSessionsPerSubject === 0) {
      return null;
    }

    const own = this.sessions.ofSubject(owner.issuer, owner.subject);
    const opening = [...this.opening].filter(({ issuer, subject }) => issuer === owner.issuer && subject === owner.subject);
    let excess = own.length + opening.length - this.maxSessionsPerSubject + 1;
    let soonestMs = Infinity;
    const now = Date.now();

    for (const sessionId of own) {
      const session = this.sessions.get(sessionId);

      if (excess <= 0 || !session) {
        break;
      }

      const idleMs = now - session.lastActivity;

      if (session.inFlight === 0 && idleMs >= this.sessionMinIdleMs) {
        log.warn(`Closed the least recently active idle session of a workspace at its share (${this.maxSessionsPerSubject})`, { subject: owner.subject });
        this.destroySession(sessionId);
        excess -= 1;
        continue;
      }

      // A busy session can make room no sooner than the minimum idle time after it answers
      soonestMs = Math.min(soonestMs, session.inFlight > 0 ? this.sessionMinIdleMs : this.sessionMinIdleMs - idleMs);
    }

    if (excess <= 0) {
      return null;
    }

    return Math.max(1, Math.ceil((Number.isFinite(soonestMs) ? soonestMs : this.sessionMinIdleMs) / 1000));
  }

  /**
   * The response of a request of this session, which keeps the session busy until the client has
   * read the answer to the end or gone: a streamed answer outlives handleRequest. That a client
   * has gone is told by the request's signal.
   */
  private busyUntilAnswered(sessionId: string, response: Response, signal: AbortSignal): Response {
    let ended = false;
    const end = () => {
      if (!ended) {
        ended = true;
        this.sessions.end(sessionId);
      }
    };

    if (!response.body) {
      end();
      return response;
    }

    if (signal.aborted) {
      end();
    } else {
      signal.addEventListener('abort', end, { once: true });
    }

    const reader = response.body.getReader();
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();

          if (done) {
            end();
            controller.close();
            return;
          }

          controller.enqueue(value);
        } catch (error) {
          end();
          controller.error(error);
        }
      },
      cancel(reason) {
        end();
        return reader.cancel(reason);
      },
    });

    return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
  }

  /**
   * Clean up all resources for a session
   */
  private destroySession(sessionId: string) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return;
    }

    // Forget it first: closing the transport calls back into onclose.
    this.sessions.delete(sessionId);

    try {
      session.transport.close();
    } catch { /* ignore close errors */ }
  }

  /**
   * The session of this request, or null when it belongs to nobody the caller is.
   * An unknown and a foreign session answer alike, so session ids cannot be probed.
   */
  private ownSession(c: any, sessionId: string) {
    const owner = ownerOf(this.issuer, c.get('authInfo'));
    const session = this.sessions.get(sessionId);

    if (!session) {
      log.debug(`Unknown or expired session "${sessionId}"`);
      return null;
    }

    if (!owner || !ownedBy(session, owner)) {
      log.warn(`Refused session "${sessionId}" for another identity`);
      return null;
    }

    return session;
  }

  /**
   * Handle DELETE requests (spec session termination)
   */
  async handleDeleteRequest(c: any) {
    const sessionId = c.req.header(SESSION_ID_HEADER_NAME);

    if (!sessionId || !this.ownSession(c, sessionId)) {
      return c.json(this.createErrorResponse('Not Found: unknown session.'), 404);
    }

    this.destroySession(sessionId);
    log.debug(`Session terminated: ${sessionId}`);

    return c.body(null, 204);
  }
  
  /**
   * Handle GET requests (typically used for static files)
   */
  async handleGetRequest(c: any) {
    log.debug("GET request received - StreamableHTTP transport only supports POST");
    return c.text('Method Not Allowed', 405, {
      'Allow': 'POST'
    });
  }
  
  /**
   * Keeps the caller's own session a POST names busy until it is answered. Runs before anything
   * reads the body: that and getting the credential take time too, and the session must not make
   * room for another one meanwhile.
   */
  keepSessionBusy(): MiddlewareHandler {
    return async (c, next) => {
      const sessionId = c.req.method === 'POST' ? c.req.header(SESSION_ID_HEADER_NAME) : undefined;
      const session = sessionId ? this.ownSession(c, sessionId) : null;

      if (!sessionId || !session) {
        return next();
      }

      c.set('session', session);
      this.sessions.begin(sessionId);

      try {
        await next();
        c.res = this.busyUntilAnswered(sessionId, c.res, c.req.raw.signal);
      } catch (error) {
        this.sessions.end(sessionId);
        throw error;
      }
    };
  }

  /**
   * Handle POST requests (all MCP communication)
   */
  async handlePostRequest(c: any): Promise<Response> {
    const sessionId = c.req.header(SESSION_ID_HEADER_NAME);
    // The caller's own session, or undefined when the request names none or one the caller may not use
    const session: Session | undefined = c.get('session');
    const authInfo = c.get('authInfo');
    const facts: RequestFacts = c.get('telemetry') ?? {};

    try {
      // Read the body from a copy: the transport needs the request untouched
      const body = await c.req.raw.clone().json();
      Object.assign(facts, describeRequest(body));
      const refusal = this.scopeRefusal(body, authInfo);

      // A single call can be answered with the step-up challenge a client can act on;
      // a batch cannot, so its elements are refused one by one by the tool handler.
      if (refusal) {
        facts.refusal = 'insufficient_scope';
        return c.json(refusal.body, refusal.status, { 'WWW-Authenticate': refusal.wwwAuthenticate });
      }

      const ended = await this.endedGrant(body, authInfo);

      if (ended) {
        facts.refusal = 'ended_grant';
        return c.json(ended.body, ended.status, { 'WWW-Authenticate': ended.wwwAuthenticate });
      }

      if (!(await isLegacyRequest(c.req.raw, body))) {
        facts.client = envelopeClientOf(body);
        this.modernFacts.set(c.req.raw, facts);
        log.debug(`POST ${facts.method ?? 'request'} in protocol revision ${facts.client.protocolVersion ?? 'unknown'}, no session`);

        return await this.modern.fetch(c.req.raw, { authInfo, parsedBody: body });
      }

      log.debug(`POST request received ${sessionId ? 'with session ID: ' + sessionId : 'without session ID'}`);

      // Reuse the session only for the identity that opened it
      if (sessionId) {
        if (!session) {
          return c.json(this.createErrorResponse('Not Found: unknown session.'), 404);
        }

        facts.client = session.client;
        facts.deferred = facts.method === 'tools/call';

        const response = await session.transport.handleRequest(c.req.raw, { authInfo });

        // Refused by the transport, so the tool handler never saw it
        if (response.status >= 400) {
          facts.deferred = false;
        }

        return response;
      }

      // Create new transport for initialize requests
      if (this.isInitializeRequest(body)) {
        const owner = ownerOf(this.issuer, authInfo);
        facts.client = clientInfoOf(body);

        if (!owner) {
          log.error('Refusing a session: the verified token names no subject or client');
          facts.refusal = 'no_subject';
          return c.json(this.createErrorResponse('Unauthorized: the access token names no subject.'), 401);
        }

        const opened = this.initializeLimiter.take(identityKey(this.issuer, authInfo) ?? '');

        if (!opened.allowed) {
          log.warn('Refused a new session: the client opens sessions too fast', { subject: owner.subject, client: owner.clientId });
          facts.refusal = 'session_rate_limited';
          return tooManyRequests(c, opened.retryAfterSeconds, 'session limit reached');
        }

        const retryAfter = this.makeRoomFor(owner);

        if (retryAfter !== null) {
          log.warn(`Refused a new session: the workspace holds its share (${this.maxSessionsPerSubject}), none idle`, { subject: owner.subject, client: owner.clientId });
          facts.refusal = 'session_share';
          return tooManyRequests(c, retryAfter, 'session limit of the workspace reached');
        }

        if (this.sessions.size() + this.opening.size >= this.maxSessions) {
          log.warn(`Refused a new session: at capacity (${this.maxSessions})`);
          facts.refusal = 'session_capacity';
          return c.json(
            this.createErrorResponse('Service Unavailable: session capacity reached.'),
            503,
            { 'Retry-After': SESSION_RETRY_AFTER_SECONDS },
          );
        }

        // Nothing is awaited between the checks above and this, so requests that arrive together
        // cannot all pass them
        this.opening.add(owner);

        try {
          return await this.openSession(c, authInfo, owner, facts);
        } finally {
          this.opening.delete(owner);
        }
      }

      // Invalid request (no session ID and not initialize)
      return c.json(
        this.createErrorResponse("Bad Request: invalid session ID or method."),
        400
      );
    } catch (error) {
      log.error('Error handling MCP request:', error);
      return c.json(
        this.createErrorResponse("Internal server error."),
        500
      );
    }
  }

  /**
   * Opens a session for an initialize request that passed every limit
   */
  private async openSession(c: any, authInfo: AuthInfo | undefined, owner: SessionOwner, facts: RequestFacts): Promise<Response> {
    log.debug("Creating new StreamableHTTP transport for initialize request");

    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: () => uuid(),
      onsessionclosed: (closedSessionId: string) => {
        log.debug(`Session closed: ${closedSessionId}`);
        this.destroySession(closedSessionId);
      },
    });

    transport.onerror = (err) => {
      log.error('StreamableHTTP transport error:', err);
    };

    // Each tool call resolves its API credential from the verified token of that
    // request, never from the header
    const newServer = createMcpServer(this.credentials, (record, extra) => {
      logToolCall(record, extra.authInfo, this.sessions.get(extra.sessionId ?? '')?.client);
    });
    await newServer.connect(transport);
    endCancelledAnswers(transport);

    const response = await transport.handleRequest(c.req.raw, { authInfo });
    const newSessionId = transport.sessionId;

    if (newSessionId) {
      log.debug(`New session established: ${newSessionId}`);
      this.sessions.add(newSessionId, { transport, server: newServer, owner, lastActivity: Date.now(), inFlight: 0, client: facts.client });
    }

    return response;
  }

  /**
   * The step-up challenge for a single tools/call the grant does not cover, or whose operation it
   * does not cover.
   */
  private scopeRefusal(body: unknown, authInfo: AuthInfo | undefined) {
    if (loadScopeEnforcement() !== 'enforce' || Array.isArray(body)) {
      return null;
    }

    const request = body as { method?: string; params?: { name?: string; arguments?: Record<string, unknown> } };

    if (request?.method !== 'tools/call' || typeof request.params?.name !== 'string') {
      return null;
    }

    const call = scopedCallOf(request.params.name, request.params.arguments ?? {});

    if (call === null) {
      return null;
    }

    const decision = mayCallTool(call.name, authInfo ? authInfo.scopes : null, call.args);

    if (decision.allowed || decision.required === null) {
      return null;
    }

    log.warn(`Refused "${call.name}": the token does not grant "${decision.required}"`);

    // Clients ask for exactly these scopes, so name the ones already granted too
    return challenges.insufficientScope(this.resourceMetadataUrl, [...new Set([...(authInfo?.scopes ?? []), decision.required])]);
  }

  /**
   * The sign-in challenge for a single tools/call whose connection has ended (revoked, expired or
   * unknown to the authorization server), which a tool error would only report. The credential is
   * cached per client token, so the tool call that follows reuses it; a credential cached before the
   * end passes here, and only the call after the API refused it is challenged.
   */
  private async endedGrant(body: unknown, authInfo: AuthInfo | undefined) {
    if (Array.isArray(body) || (body as { method?: string } | null)?.method !== 'tools/call') {
      return null;
    }

    try {
      await this.credentials.get(authInfo);
    } catch (error) {
      if (isEndedGrant(error)) {
        log.warn(`Refused a tool call: the connection has ended (${error.code})`);
        return challenges.invalidToken(this.resourceMetadataUrl, SUPPORTED_SCOPES);
      }
    }

    return null;
  }

  /**
   * Create a JSON-RPC error response
   */
  private createErrorResponse(message: string): JSONRPCErrorResponse {
    return {
      jsonrpc: JSON_RPC,
      error: {
        code: -32000,
        message: message,
      },
      id: uuid(),
    };
  }
  
  /**
   * Check if the request is an initialize request
   */
  private isInitializeRequest(body: any): boolean {
    if (Array.isArray(body)) {
      return body.some(request => isInitializeRequest(request));
    }
    
    return isInitializeRequest(body);
  }
}

/**
 * Builds the Hono app with every route, without listening, so tests can drive it
 *
 * @param authConfig OAuth configuration (read from the environment by default)
 * @returns The Hono app instance
 */
export function createHttpApp(
  authConfig: AuthConfig = loadAuthConfig(),
  verifier: TokenVerifier = remoteTokenVerifier(authConfig),
  credentials: UpstreamCredentials = mintedCredentials(authConfig),
) {
  const app = new Hono();
  const protectedResourceMetadata = buildProtectedResourceMetadata(authConfig);

  // Enable CORS - restrict origins in production via CORS_ORIGIN env var
  // e.g. CORS_ORIGIN="https://example.com,https://app.example.com"
  // Browser clients can only read the challenge and the session id when they are exposed.
  const corsOrigin = process.env.CORS_ORIGIN;
  app.use('*', cors({
    origin: corsOrigin ? corsOrigin.split(',').map(o => o.trim()) : '*',
    exposeHeaders: ['WWW-Authenticate', 'Mcp-Session-Id', 'Retry-After'],
  }));

  // Create MCP handler (creates new server instances per session)
  const limits = loadTransportLimits(authConfig.resource);
  const rateLimits = loadRateLimits();
  const mcpHandler = new MCPStreamableHttpServer(
    credentials,
    authConfig.resourceMetadataUrl,
    authConfig.issuer,
    limits.maxSessions,
    createInMemorySessionStore(),
    new RateLimiter(rateLimits.initializePerMinute),
    limits.maxSessionsPerSubject,
    limits.sessionMinIdleSeconds * 1000,
  );
  
  // Add a simple health check endpoint
  app.get('/health', (c) => {
    return c.json({ status: 'OK', server: SERVER_NAME, version: SERVER_VERSION });
  });

  // Discovery must stay unauthenticated, and must be registered before the static catch-all
  // below, which would otherwise answer these paths with index.html.
  const serveProtectedResourceMetadata = (c: any) =>
    c.json(protectedResourceMetadata, 200, { 'Cache-Control': METADATA_CACHE_CONTROL });
  app.get(authConfig.resourceMetadataPath, serveProtectedResourceMetadata);
  app.get(WELL_KNOWN_PROTECTED_RESOURCE_PATH, serveProtectedResourceMetadata);
  app.all('/.well-known/*', (c) => c.json({ error: 'not_found' }, 404));

  // Main MCP endpoint supporting both GET and POST
  app.use('/mcp', logRequests());
  app.use('/mcp', guardRequests(limits));
  app.use('/mcp', requireBearerToken(authConfig, verifier));
  app.use('/mcp', limitRequests(new RateLimiter(rateLimits.requestsPerMinute), authConfig.issuer));
  app.use('/mcp', mcpHandler.keepSessionBusy());
  app.use('/mcp', limitChunkedBody(limits.maxBodyBytes));
  app.get("/mcp", (c) => mcpHandler.handleGetRequest(c));
  app.post("/mcp", (c) => mcpHandler.handlePostRequest(c));
  app.delete("/mcp", (c) => mcpHandler.handleDeleteRequest(c));
  
  // The landing page and the files beside it in public/
  app.get('/*', async (c) => {
    const filePath = c.req.path === '/' ? '/index.html' : c.req.path;
    try {
      // Use Node.js fs to serve static files
      const fs = await import('fs');
      const path = await import('path');
      const { fileURLToPath } = await import('url');
      
      const __dirname = path.dirname(fileURLToPath(import.meta.url));
      const publicPath = path.join(__dirname, '..', 'public');
      const fullPath = path.join(publicPath, filePath);
      
      // Simple security check to prevent directory traversal
      if (!fullPath.startsWith(publicPath)) {
        return c.text('Forbidden', 403);
      }
      
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          const content = fs.readFileSync(fullPath);
          
          // Set content type based on file extension
          const ext = path.extname(fullPath).toLowerCase();
          let contentType = 'text/plain';
          
          switch (ext) {
            case '.html': contentType = 'text/html'; break;
            case '.css': contentType = 'text/css'; break;
            case '.js': contentType = 'text/javascript'; break;
            case '.json': contentType = 'application/json'; break;
            case '.png': contentType = 'image/png'; break;
            case '.jpg': contentType = 'image/jpeg'; break;
            case '.svg': contentType = 'image/svg+xml'; break;
          }
          
          return new Response(content, {
            headers: { 'Content-Type': contentType }
          });
        }
      } catch {
        // File not found or other error
        return c.text('Not Found', 404);
      }
    } catch (err) {
      log.error('Error serving static file:', err);
      return c.text('Internal Server Error', 500);
    }
    
    return c.text('Not Found', 404);
  });

  return app;
}

function mintedCredentials(authConfig: AuthConfig): UpstreamCredentials {
  return createMintedCredentials({ url: authConfig.credentialsUrl, issuer: authConfig.issuer });
}

function remoteTokenVerifier(authConfig: AuthConfig): TokenVerifier {
  return createTokenVerifier({
    issuer: authConfig.issuer,
    audience: authConfig.resource,
    keySet: createRemoteKeySetProvider(authConfig),
  });
}

/**
 * Sets up a web server for the MCP server using StreamableHTTP transport
 *
 * @param port The port to listen on (default: 3000)
 * @param options Overrides for the OAuth configuration, token verifier and API credentials (tests)
 * @returns The Hono app instance, the HTTP server, and the actual listening port
 */
export async function setupStreamableHttpServer(
  port = 3000,
  options: { authConfig?: AuthConfig; verifier?: TokenVerifier; credentials?: UpstreamCredentials } = {},
) {
  const authConfig = options.authConfig ?? loadAuthConfig();
  const app = createHttpApp(
    authConfig,
    options.verifier ?? remoteTokenVerifier(authConfig),
    options.credentials ?? mintedCredentials(authConfig),
  );

  // Start the server
  const server = serve({
    fetch: app.fetch,
    port
  }, (info) => {
    log.info(`MCP StreamableHTTP Server running at http://localhost:${info.port}`);
    log.info(`- MCP Endpoint: http://localhost:${info.port}/mcp`);
    log.info(`- Health Check: http://localhost:${info.port}/health`);
  });

  // Resolve the actual listening port (useful when port=0)
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;

  return Object.assign(app, { server, port: actualPort });
}

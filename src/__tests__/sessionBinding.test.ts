import { connect } from 'node:net';
import { describe, it, expect, jest, afterEach } from '@jest/globals';
import type { AuthInfo } from '@modelcontextprotocol/server';

const mockAxios = jest.fn() as jest.Mock<any>;
jest.unstable_mockModule('axios', () => ({
  default: Object.assign(mockAxios, { isAxiosError: (e: any) => !!e?.isAxiosError }),
  __esModule: true,
}));

const { setupStreamableHttpServer, createHttpApp } = await import('../streamable-http.js');
const { loadAuthConfig } = await import('../auth/config.js');
const { loadTransportLimits } = await import('../transport/guards.js');

const RESOURCE = 'https://mcp.example.test/mcp';
const config = loadAuthConfig({ MCP_RESOURCE_URL: RESOURCE, OAUTH_ISSUER: 'https://auth.example.test' });

/**
 * A token reads "<subject>.<client>.<issued>[.<organization>]", so a test can act as another user,
 * client, organization or refreshed token.
 */
const verifier = {
  verify: async (token: string): Promise<AuthInfo> => {
    const [sub, clientId, , organization] = token.split('.');
    return {
      token,
      clientId,
      scopes: [],
      expiresAt: Math.floor(Date.now() / 1000) + 1800,
      extra: { sub, workspaceId: 1, organizationId: organization ? Number(organization) : undefined, jti: token },
    };
  },
};

const credentials = { get: async () => 'upstream-token', invalidate: () => {} };

const servers: Array<{ close: () => void }> = [];
afterEach(() => {
  mockAxios.mockReset();

  for (const server of servers.splice(0)) {
    server.close();
  }
});

async function startServer(env: Record<string, string> = {}) {
  const previous = { ...process.env };
  Object.assign(process.env, env);

  try {
    const app = await setupStreamableHttpServer(0, { authConfig: config, verifier, credentials });
    servers.push(app.server);
    return `http://localhost:${app.port}/mcp`;
  } finally {
    process.env = previous;
  }
}

function headers(token: string, sessionId?: string, extra: Record<string, string> = {}) {
  return {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/event-stream',
    'Authorization': `Bearer ${token}`,
    ...(sessionId ? { 'mcp-session-id': sessionId } : {}),
    ...extra,
  };
}

function initializeBody(id = 1) {
  return JSON.stringify({
    jsonrpc: '2.0',
    id,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } },
  });
}

async function openSession(url: string, token: string): Promise<string> {
  const response = await fetch(url, { method: 'POST', headers: headers(token), body: initializeBody() });
  const sessionId = response.headers.get('mcp-session-id');
  await response.text();

  expect(sessionId).toBeTruthy();
  return sessionId as string;
}

async function listTools(url: string, token: string, sessionId: string) {
  const response = await fetch(url, {
    method: 'POST',
    headers: headers(token, sessionId),
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  });
  await response.text();

  return response;
}

describe('session identity binding', () => {
  it('lets the owner keep using the session', async () => {
    const url = await startServer();
    const sessionId = await openSession(url, 'user-a.client-1.first');

    expect((await listTools(url, 'user-a.client-1.first', sessionId)).status).toBe(200);
  });

  /**
   * Sessions are bound to who owns them, not to the token's bytes, so a refreshed token
   * continues instead of being locked out.
   */
  it('accepts a refreshed token of the same user and client', async () => {
    const url = await startServer();
    const sessionId = await openSession(url, 'user-a.client-1.first');

    expect((await listTools(url, 'user-a.client-1.refreshed', sessionId)).status).toBe(200);
  });

  it.each([
    ['another user', 'user-b.client-1.first'],
    ['another client of the same user', 'user-a.client-2.first'],
  ])('answers 404 for a session belonging to %s', async (_label, token) => {
    const url = await startServer();
    const sessionId = await openSession(url, 'user-a.client-1.first');

    expect((await listTools(url, token, sessionId)).status).toBe(404);
  });

  it('accepts a refreshed token of the same grant in the same organization', async () => {
    const url = await startServer();
    const sessionId = await openSession(url, 'user-a.client-1.first.10');

    expect((await listTools(url, 'user-a.client-1.refreshed.10', sessionId)).status).toBe(200);
  });

  /**
   * One master user can connect the same client in two organizations; a session opened in one
   * must not continue in the other.
   */
  it.each([
    ['the same user and client in another organization', 'user-a.client-1.first.10', 'user-a.client-1.first.20'],
    ['a grant with an organization, for a session opened without one', 'user-a.client-1.first', 'user-a.client-1.first.10'],
  ])('answers 404 for %s', async (_label, opener, token) => {
    const url = await startServer();
    const sessionId = await openSession(url, opener);

    expect((await listTools(url, token, sessionId)).status).toBe(404);
  });

  it('answers 404 for a session it does not know, so ids cannot be probed', async () => {
    const url = await startServer();

    expect((await listTools(url, 'user-a.client-1.first', '00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });

  /**
   * Both answer 404 alike, but an expired session is routine and must not read as an attempt
   * on someone else's session.
   */
  it('logs only a session of another identity as refused for that identity', async () => {
    const output: string[] = [];
    jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { output.push(args.map(String).join(' ')); });
    const unknownSession = '00000000-0000-4000-8000-000000000000';

    try {
      const url = await startServer();
      const sessionId = await openSession(url, 'user-a.client-1.first');
      await listTools(url, 'user-b.client-1.first', sessionId);
      await listTools(url, 'user-a.client-1.first', unknownSession);

      expect(output.filter(line => line.includes('another identity'))).toEqual([expect.stringContaining(sessionId)]);
    } finally {
      jest.restoreAllMocks();
    }
  });

  it('terminates a session on DELETE and forgets it', async () => {
    const url = await startServer();
    const token = 'user-a.client-1.first';
    const sessionId = await openSession(url, token);

    const deleted = await fetch(url, { method: 'DELETE', headers: headers(token, sessionId) });
    await deleted.text();

    expect(deleted.status).toBeLessThan(300);
    expect((await listTools(url, token, sessionId)).status).toBe(404);
  });

  it('refuses to terminate a session of another user', async () => {
    const url = await startServer();
    const token = 'user-a.client-1.first';
    const sessionId = await openSession(url, token);

    const deleted = await fetch(url, { method: 'DELETE', headers: headers('user-b.client-1.first', sessionId) });
    await deleted.text();

    expect(deleted.status).toBe(404);
    expect((await listTools(url, token, sessionId)).status).toBe(200);
  });
});

describe('transport limits', () => {
  it('refuses a new session once the cap is reached, keeping the ones it has', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS: '1' });
    const sessionId = await openSession(url, 'user-a.client-1.first');

    const refused = await fetch(url, { method: 'POST', headers: headers('user-b.client-1.first'), body: initializeBody(3) });
    const body = await refused.json();

    expect(refused.status).toBe(503);
    expect(refused.headers.get('retry-after')).toBeTruthy();
    expect((body as any).error?.message ?? '').toMatch(/capacity|session/i);
    expect((await listTools(url, 'user-a.client-1.first', sessionId)).status).toBe(200);
  });

  /**
   * The share counts the sessions of a workspace through all its clients: the least recently active
   * idle one makes room for the next.
   */
  it('keeps one workspace within its share of the sessions, so another workspace still gets one', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS: '3', MCP_MAX_SESSIONS_PER_SUBJECT: '2', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const oldest = await openSession(url, 'user-a.client-1.first');
    const kept = await openSession(url, 'user-a.client-2.first');
    const newest = await openSession(url, 'user-a.client-3.first');

    const other = await fetch(url, { method: 'POST', headers: headers('user-b.client-1.first'), body: initializeBody(3) });
    await other.text();

    expect(other.status).toBe(200);
    expect(other.headers.get('mcp-session-id')).toBeTruthy();
    expect((await listTools(url, 'user-a.client-1.first', oldest)).status).toBe(404);
    expect((await listTools(url, 'user-a.client-2.first', kept)).status).toBe(200);
    expect((await listTools(url, 'user-a.client-3.first', newest)).status).toBe(200);
  });

  /**
   * A tool call can take a while, and closing its session under it drops the answer. At its share,
   * a workspace whose sessions are all busy waits for one instead.
   */
  it('never closes a session to make room while a request of it is in flight', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const busy = await openSession(url, 'workspace-a.client-1.first');
    let answer: (value: unknown) => void = () => {};
    mockAxios.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));

    const call = fetch(url, { method: 'POST', headers: headers('workspace-a.client-1.first', busy), body: toolCallBody(5) });
    await until(() => mockAxios.mock.calls.length > 0);

    const refused = await fetch(url, { method: 'POST', headers: headers('workspace-a.client-2.first'), body: initializeBody(3) });
    await refused.text();

    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(refused.headers.get('mcp-session-id')).toBeNull();

    answer({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{"response":{"status":"up"}}') });
    const answered = await call;

    expect(answered.status).toBe(200);
    expect(await answered.text()).toContain('"result"');

    // Once it has answered, the session is idle and makes room again
    const opened = await fetch(url, { method: 'POST', headers: headers('workspace-a.client-2.first'), body: initializeBody(4) });
    await opened.text();

    expect(opened.status).toBe(200);
    expect((await listTools(url, 'workspace-a.client-1.first', busy)).status).toBe(404);
  });

  /**
   * A call first gets its credential, which can take seconds: the session is busy from the moment
   * the call arrives, not only once the tool runs.
   */
  it('never closes a session to make room while a call of it is being prepared', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const busy = await openSession(url, 'workspace-a.client-1.first');
    let ready: (credential: string) => void = () => {};
    const prepared = jest.spyOn(credentials, 'get').mockImplementationOnce(() => new Promise((resolve) => { ready = resolve; }));
    mockAxios.mockResolvedValue(statusAnswer());

    try {
      const call = fetch(url, { method: 'POST', headers: headers('workspace-a.client-1.first', busy), body: toolCallBody(5) });
      await until(() => prepared.mock.calls.length > 0);
      const refused = await initialize(url, 'workspace-a.client-2.first');
      ready('upstream-token');
      const answered = await call;

      expect(refused.status).toBe(429);
      expect(answered.status).toBe(200);
      expect(await answered.text()).toContain('"result"');
      expect((await initialize(url, 'workspace-a.client-2.first')).status).toBe(200);
    } finally {
      prepared.mockRestore();
    }
  });

  /** A body sent in chunks is read before the call is handled, and its client can take its time. */
  it('never closes a session to make room while the body of a call of it arrives', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const busy = await openSession(url, 'workspace-a.client-1.first');
    const bytes = new TextEncoder().encode(toolCallBody(5));
    let sendRest: () => void = () => {};
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 20));
        sendRest = () => {
          controller.enqueue(bytes.slice(20));
          controller.close();
        };
      },
    });
    mockAxios.mockResolvedValue(statusAnswer());

    const call = fetch(url, { method: 'POST', headers: headers('workspace-a.client-1.first', busy), body, duplex: 'half' } as RequestInit);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const refused = await initialize(url, 'workspace-a.client-2.first');
    sendRest();
    const answered = await call;

    expect(refused.status).toBe(429);
    expect(answered.status).toBe(200);
    expect(await answered.text()).toContain('"result"');
    expect((await initialize(url, 'workspace-a.client-2.first')).status).toBe(200);
  });

  it('frees a session after a chunked body larger than the limit', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0', MCP_MAX_BODY_BYTES: '300' });
    const sessionId = await openSession(url, 'workspace-a.client-1.first');

    const refused = await fetch(url, {
      method: 'POST',
      headers: headers('workspace-a.client-1.first', sessionId),
      body: chunked('x'.repeat(500)),
      duplex: 'half',
    } as RequestInit);
    await refused.text();

    expect(refused.status).toBe(413);
    expect((await initialize(url, 'workspace-a.client-2.first')).status).toBe(200);
  });

  it('frees a session after a request it refuses before the transport sees it', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const sessionId = await openSession(url, 'workspace-a.client-1.first');

    const broken = await fetch(url, { method: 'POST', headers: headers('workspace-a.client-1.first', sessionId), body: '{' });
    await broken.text();

    expect(broken.status).toBe(500);
    expect((await initialize(url, 'workspace-a.client-2.first')).status).toBe(200);
  });

  /**
   * A cancelled call gets no answer, so its answer stream has to be ended for it.
   */
  it('ends the answer of a cancelled call and frees its session', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const token = 'workspace-a.client-1.first';
    const sessionId = await openSession(url, token);
    mockAxios.mockImplementation(() => new Promise(() => {}));

    const call = await fetch(url, { method: 'POST', headers: headers(token, sessionId), body: toolCallBody(7) });
    await until(() => mockAxios.mock.calls.length > 0);
    await cancel(url, token, sessionId, 7);

    expect(await call.text()).not.toContain('"id":7');
    expect((await initialize(url, 'workspace-a.client-2.first')).status).toBe(200);
  });

  it('still answers a call after a malformed cancel of it', async () => {
    const url = await startServer();
    const token = 'workspace-a.client-1.first';
    const sessionId = await openSession(url, token);
    let answer: (value: unknown) => void = () => {};
    mockAxios.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));

    const call = await fetch(url, { method: 'POST', headers: headers(token, sessionId), body: toolCallBody(7) });
    await until(() => mockAxios.mock.calls.length > 0);
    await fetch(url, {
      method: 'POST',
      headers: headers(token, sessionId),
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 7, reason: 5 } }),
    });
    answer(statusAnswer());

    expect(await call.text()).toContain('"id":7');
  });

  it.each([
    ['before', true],
    ['after', false],
  ])('ends the answer of a batch whose other calls are answered %s one of it is cancelled', async (_, answeredFirst) => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const token = 'workspace-a.client-1.first';
    const sessionId = await openSession(url, token);
    const answers: Array<(value: unknown) => void> = [];
    mockAxios.mockImplementation(() => new Promise((resolve) => { answers.push(resolve); }));
    const answerOthers = () => answers.slice(1).forEach((answer) => answer(statusAnswer()));

    const batch = await fetch(url, { method: 'POST', headers: headers(token, sessionId), body: batchBody() });
    const read = batch.text();
    await until(() => answers.length === 3);

    if (answeredFirst) {
      answerOthers();
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    await cancel(url, token, sessionId, 6);
    const refused = answeredFirst ? null : await initialize(url, 'workspace-a.client-2.first');
    answerOthers();
    const body = await read;

    // The calls still running keep the session, and get their answers
    expect(refused?.status ?? 429).toBe(429);
    expect(body).not.toContain('"id":6');
    expect(body).toContain('"id":7');
    expect(body).toContain('"id":8');
    expect((await initialize(url, 'workspace-a.client-2.first')).status).toBe(200);
  });

  it('answers the other calls of a batch that also cancels one of them', async () => {
    const url = await startServer();
    const token = 'workspace-a.client-1.first';
    const sessionId = await openSession(url, token);
    mockAxios.mockImplementationOnce(() => new Promise(() => {})).mockResolvedValue(statusAnswer());
    const cancelled = { jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 6 } };

    const batch = await fetch(url, {
      method: 'POST',
      headers: headers(token, sessionId),
      body: JSON.stringify([JSON.parse(toolCallBody(6)), cancelled, JSON.parse(toolCallBody(7))]),
    });

    expect(await batch.text()).toContain('"id":7');
  });

  it.each([
    ['a workspace', { MCP_MAX_SESSIONS_PER_SUBJECT: '2' }, () => 'workspace-a', 429],
    ['the server', { MCP_MAX_SESSIONS: '2' }, (index: number) => `workspace-${index}`, 503],
  ])('keeps the limit of %s for sessions opened at the same time', async (_, env, workspaceOf, refusal) => {
    const url = await startServer(env);
    const total = 20;
    let arrived = 0;
    let release: () => void = () => {};
    const together = new Promise<void>((resolve) => { release = resolve; });
    const verify = verifier.verify;
    const gated = jest.spyOn(verifier, 'verify').mockImplementation(async (token) => {
      arrived += 1;
      await together;
      return verify(token);
    });

    try {
      const opening = Array.from({ length: total }, (_unused, index) => initialize(url, `${workspaceOf(index)}.client-1.first`));
      await until(() => arrived === total);
      release();
      const statuses = (await Promise.all(opening)).map((response) => response.status);

      expect(statuses.filter((status) => status === 200)).toHaveLength(2);
      expect(statuses.filter((status) => status === refusal)).toHaveLength(total - 2);
    } finally {
      gated.mockRestore();
    }
  });

  it.each([
    ['with its length', false],
    ['in chunks', true],
  ])('frees the session of a client that leaves as soon as it has sent a batch %s', async (_, chunked) => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '0' });
    const token = 'workspace-a.client-1.first';
    const sessionId = await openSession(url, token);
    // The web server reads an answer that is ready at once, even for a client that has gone
    mockAxios.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{"response":{"status":"up"}}') };
    });

    // At slightly different moments, as the server has to be between two steps
    for (let sent = 0; sent < 20; sent++) {
      const leave = sendBatch(url, headers(token, sessionId), chunked);
      await new Promise((resolve) => setTimeout(resolve, Math.random()));
      await leave();
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    const opened = await fetch(url, { method: 'POST', headers: headers('workspace-a.client-2.first'), body: initializeBody(3) });
    await opened.text();

    expect(opened.status).toBe(200);
  });

  /**
   * A client between two calls of one conversation keeps its session: only a session idle for the
   * minimum time makes room, and the new one is told when to try again.
   */
  it('keeps a session active within the minimum idle time, telling the new one when to retry', async () => {
    const url = await startServer({ MCP_MAX_SESSIONS_PER_SUBJECT: '1', MCP_SESSION_MIN_IDLE_SECONDS: '60' });
    const recent = await openSession(url, 'workspace-a.client-1.first');

    const refused = await fetch(url, { method: 'POST', headers: headers('workspace-a.client-2.first'), body: initializeBody(3) });
    await refused.text();
    const retryAfter = Number(refused.headers.get('retry-after'));

    expect(refused.status).toBe(429);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
    expect((await listTools(url, 'workspace-a.client-1.first', recent)).status).toBe(200);
  });

  it('refuses a body larger than the limit', async () => {
    const url = await startServer({ MCP_MAX_BODY_BYTES: '200' });

    const response = await fetch(url, {
      method: 'POST',
      headers: headers('user-a.client-1.first'),
      body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_status', arguments: { padding: 'x'.repeat(500) } } }),
    });
    await response.text();

    expect(response.status).toBe(413);
  });

  it('refuses a chunked body larger than the limit', async () => {
    const url = await startServer({ MCP_MAX_BODY_BYTES: '200' });
    const payload = JSON.stringify({
      jsonrpc: '2.0',
      id: 4,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x'.repeat(500), version: '1.0.0' } },
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: headers('user-a.client-1.first'),
      body: chunked(payload),
      duplex: 'half',
    } as RequestInit);
    await response.text();

    expect(response.status).toBe(413);
    expect(response.headers.get('mcp-session-id')).toBeNull();
  });

  it('accepts a chunked body within the limit', async () => {
    const url = await startServer({ MCP_MAX_BODY_BYTES: '1000' });

    const response = await fetch(url, {
      method: 'POST',
      headers: headers('user-a.client-1.first'),
      body: chunked(initializeBody()),
      duplex: 'half',
    } as RequestInit);
    await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('mcp-session-id')).toBeTruthy();
  });
});

async function initialize(url: string, token: string) {
  const response = await fetch(url, { method: 'POST', headers: headers(token), body: initializeBody() });
  await response.text();

  return response;
}

async function cancel(url: string, token: string, sessionId: string, requestId: number) {
  const response = await fetch(url, {
    method: 'POST',
    headers: headers(token, sessionId),
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId } }),
  });

  expect(response.status).toBe(202);
}

function statusAnswer() {
  return { status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{"response":{"status":"up"}}') };
}

function toolCallBody(id: number) {
  return JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'read_operation', arguments: { id: 'get_status' } } });
}

function batchBody() {
  const calls = [6, 7, 8].map((id) => JSON.parse(toolCallBody(id)));

  return JSON.stringify([{ jsonrpc: '2.0', id: 5, method: 'ping' }, ...calls]);
}

/** Sends a batch over a connection of its own, which the returned function cuts. */
function sendBatch(url: string, requestHeaders: Record<string, string>, chunked: boolean) {
  const { hostname, port, pathname, host } = new URL(url);
  const body = batchBody();
  const length = Buffer.byteLength(body);
  const framing = chunked ? { 'Transfer-Encoding': 'chunked' } : { 'Content-Length': String(length) };
  const lines = Object.entries({ Host: host, ...requestHeaders, ...framing }).map(([name, value]) => `${name}: ${value}`);
  const socket = connect(Number(port), hostname);
  socket.on('error', () => {});
  socket.write(`POST ${pathname} HTTP/1.1\r\n${lines.join('\r\n')}\r\n\r\n${chunked ? `${length.toString(16)}\r\n${body}\r\n0\r\n\r\n` : body}`);

  return () => new Promise<void>((resolve) => {
    socket.once('close', () => resolve());
    socket.destroy();
  });
}

async function until(condition: () => boolean, timeoutMs = 2000) {
  const deadline = Date.now() + timeoutMs;

  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error('Timed out waiting for the condition');
    }

    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function chunked(payload: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(payload);

  return new ReadableStream({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += 64) {
        controller.enqueue(bytes.slice(offset, offset + 64));
      }
      controller.close();
    },
  });
}

describe('loadTransportLimits', () => {
  /**
   * The access token names the workspace, not the person who connected it, so every person and
   * client of a team workspace shares this limit.
   */
  it('lets one workspace hold 50 sessions unless configured, 0 turning the limit off', () => {
    expect(loadTransportLimits(RESOURCE, {}).maxSessionsPerSubject).toBe(50);
    expect(loadTransportLimits(RESOURCE, { MCP_MAX_SESSIONS_PER_SUBJECT: '0' }).maxSessionsPerSubject).toBe(0);
  });

  it.each(['abc', '-1', '1.5'])('refuses to start with a per-workspace session limit of "%s"', (value) => {
    expect(() => loadTransportLimits(RESOURCE, { MCP_MAX_SESSIONS_PER_SUBJECT: value })).toThrow(/MCP_MAX_SESSIONS_PER_SUBJECT/);
  });

  /** Neither can be turned off. */
  it.each([
    ['MCP_MAX_BODY_BYTES', '1MB'],
    ['MCP_MAX_BODY_BYTES', '0'],
    ['MCP_MAX_SESSIONS', '1k'],
    ['MCP_MAX_SESSIONS', '0'],
  ])('refuses to start with %s set to "%s"', (name, value) => {
    expect(() => loadTransportLimits(RESOURCE, { [name]: value })).toThrow(`${name} must be a whole number of 1 or more`);
  });

  it('allows 1 MB bodies and 1,000 sessions unless configured', () => {
    expect(loadTransportLimits(RESOURCE, {})).toMatchObject({ maxBodyBytes: 1_048_576, maxSessions: 1000 });
    expect(loadTransportLimits(RESOURCE, { MCP_MAX_BODY_BYTES: '2000', MCP_MAX_SESSIONS: '5' })).toMatchObject({ maxBodyBytes: 2000, maxSessions: 5 });
  });

  it('closes a session to make room only after two idle minutes unless configured', () => {
    expect(loadTransportLimits(RESOURCE, {}).sessionMinIdleSeconds).toBe(120);
    expect(loadTransportLimits(RESOURCE, { MCP_SESSION_MIN_IDLE_SECONDS: '0' }).sessionMinIdleSeconds).toBe(0);
  });

  it.each(['abc', '-1', '1.5'])('refuses to start with a minimum idle time of "%s"', (value) => {
    expect(() => loadTransportLimits(RESOURCE, { MCP_SESSION_MIN_IDLE_SECONDS: value })).toThrow(/MCP_SESSION_MIN_IDLE_SECONDS/);
  });
});

describe('host and origin guards', () => {
  it.each([
    ['answers for the configured resource host', 'https://mcp.example.test/mcp', false],
    ['refuses a host it does not answer for, which is how DNS rebinding arrives', 'https://evil.example.test/mcp', true],
  ])('%s', async (_label, requestUrl, refused) => {
    const app = createHttpApp(config, verifier, credentials);

    const response = await app.request(requestUrl, {
      method: 'POST',
      headers: headers('user-a.client-1.first'),
      body: initializeBody(),
    });
    const body = await response.text();

    expect(response.status === 403).toBe(refused);
    expect(body.includes('Unknown host')).toBe(refused);
  });

  it('accepts a desktop client, which sends no Origin at all', async () => {
    const url = await startServer({ CORS_ORIGIN: 'https://app.example.test' });

    expect((await fetch(url, { method: 'POST', headers: headers('user-a.client-1.first'), body: initializeBody() })).status).toBe(200);
  });

  it('refuses an Origin outside the configured list', async () => {
    const url = await startServer({ CORS_ORIGIN: 'https://app.example.test' });

    const response = await fetch(url, {
      method: 'POST',
      headers: headers('user-a.client-1.first', undefined, { Origin: 'https://evil.example.test' }),
      body: initializeBody(),
    });
    await response.text();

    expect(response.status).toBe(403);
  });

  it('accepts any Origin while none are configured, as desktop clients need', async () => {
    const url = await startServer();

    const response = await fetch(url, {
      method: 'POST',
      headers: headers('user-a.client-1.first', undefined, { Origin: 'https://anything.example.test' }),
      body: initializeBody(),
    });
    await response.text();

    expect(response.status).toBe(200);
  });
});

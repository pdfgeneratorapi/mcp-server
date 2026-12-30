/**
 * Guards on the MCP endpoint: which hosts and origins may reach it, and how large a
 * request may be.
 */
import type { Context, MiddlewareHandler } from 'hono';
import { log } from '../logger.js';
import { wholeNumber } from './rateLimit.js';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export interface TransportLimits {
  /** Hosts the MCP endpoint answers for; a request for any other host is refused. */
  allowedHosts: string[];
  /** Origins allowed to call it. Empty means any, which is what desktop clients need. */
  allowedOrigins: string[];
  maxBodyBytes: number;
  maxSessions: number;
  /**
   * Open sessions one workspace (the access token's subject) may hold through all its clients; 0
   * turns the limit off. The token names the workspace, not the person who connected it, so every
   * person and client of a team workspace shares it.
   */
  maxSessionsPerSubject: number;
  /** How long a session must have been idle, with no request in flight, before it makes room. */
  sessionMinIdleSeconds: number;
}

export function loadTransportLimits(resource: string, env: NodeJS.ProcessEnv = process.env): TransportLimits {
  const corsOrigin = (env.CORS_ORIGIN ?? '').trim();
  const allowedOrigins = corsOrigin === '' || corsOrigin === '*'
    ? []
    : corsOrigin.split(',').map(origin => origin.trim()).filter(Boolean);

  return {
    allowedHosts: [
      new URL(resource).host,
      ...(env.MCP_ALLOWED_HOSTS ?? '').split(',').map(host => host.trim()).filter(Boolean),
    ],
    allowedOrigins,
    maxBodyBytes: wholeNumber(env, 'MCP_MAX_BODY_BYTES', 1024 * 1024, 1),
    maxSessions: wholeNumber(env, 'MCP_MAX_SESSIONS', 1000, 1),
    maxSessionsPerSubject: wholeNumber(env, 'MCP_MAX_SESSIONS_PER_SUBJECT', 50),
    sessionMinIdleSeconds: wholeNumber(env, 'MCP_SESSION_MIN_IDLE_SECONDS', 120),
  };
}

function hostAllowed(host: string, allowedHosts: string[]): boolean {
  if (host === '') {
    return false;
  }

  // Loopback stays open so local development and tests work whatever the resource is.
  return allowedHosts.includes(host) || LOOPBACK_HOSTS.has(host.replace(/:\d+$/, ''));
}

/**
 * Refuses a request whose Host or Origin this server does not answer for, which is how
 * DNS rebinding arrives (MCP authorization spec).
 */
export function guardRequests(limits: TransportLimits): MiddlewareHandler {
  return async (c, next) => {
    const host = (c.req.header('Host') ?? new URL(c.req.url).host).toLowerCase();

    if (!hostAllowed(host, limits.allowedHosts)) {
      log.warn(`Refused a request for host "${host}"`);
      return c.json({ error: 'forbidden', error_description: 'Unknown host' }, 403);
    }

    const origin = c.req.header('Origin');

    if (origin !== undefined && limits.allowedOrigins.length > 0 && !limits.allowedOrigins.includes(origin)) {
      log.warn(`Refused a request from origin "${origin}"`);
      return c.json({ error: 'forbidden', error_description: 'Origin not allowed' }, 403);
    }

    const declaredLength = Number(c.req.header('Content-Length') ?? 0);

    if (declaredLength > limits.maxBodyBytes) {
      return tooLarge(c);
    }

    await next();
  };
}

/**
 * Applies the limit to a body that declares no length, before anything parses it. Runs
 * after the bearer token is verified.
 */
export function limitChunkedBody(maxBytes: number): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.header('Content-Length') === undefined && c.req.raw.body) {
      const body = await readAtMost(c.req.raw.body, maxBytes);

      if (body === null) {
        return tooLarge(c);
      }

      c.req.raw = new Request(c.req.raw, { body, duplex: 'half' } as RequestInit);
    }

    await next();
  };
}

function tooLarge(c: Context) {
  return c.json({ error: 'payload_too_large', error_description: 'Request body is too large' }, 413);
}

/**
 * The whole body, or null as soon as it grows past maxBytes, so an oversized body is
 * never held in memory.
 */
async function readAtMost(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array | null> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      return Buffer.concat(chunks, size);
    }

    size += value.byteLength;

    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }

    chunks.push(value);
  }
}

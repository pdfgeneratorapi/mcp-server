/**
 * Sessions of the HTTP transport, and who owns them.
 */
import type { Server } from '@modelcontextprotocol/server';
import type { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import type { AuthInfo } from '@modelcontextprotocol/server';
import type { ClientInfo } from '../telemetry.js';

/** Who a session belongs to. Never the token itself, so a refreshed token keeps working. */
export interface SessionOwner {
  issuer: string;
  subject: string;
  clientId: string;
  /** Absent for grants approved before the organization was recorded. */
  organizationId?: number;
}

export interface Session {
  transport: WebStandardStreamableHTTPServerTransport;
  server: Server;
  owner: SessionOwner;
  /** When a request of it last started or finished. */
  lastActivity: number;
  /** Requests of it whose answer the client has not read to the end yet. */
  inFlight: number;
  /** What the client said about itself on initialize. */
  client?: ClientInfo;
}

export interface SessionStore {
  get(sessionId: string): Session | undefined;
  add(sessionId: string, session: Session): void;
  /** A request of the session started: it is busy until as many end() calls follow. */
  begin(sessionId: string): void;
  /** A request of the session has been answered, or its client has gone. */
  end(sessionId: string): void;
  delete(sessionId: string): void;
  size(): number;
  expired(idleMs: number, now: number): string[];
  /** The sessions of one workspace, the token's subject, through any client, least recently active first. */
  ofSubject(issuer: string, subject: string): string[];
}

export function ownerOf(issuer: string, authInfo: AuthInfo | undefined): SessionOwner | undefined {
  const subject = authInfo?.extra?.sub;

  if (typeof subject !== 'string' || subject === '' || !authInfo?.clientId) {
    return undefined;
  }

  const organizationId = authInfo.extra?.organizationId;

  return {
    issuer,
    subject,
    clientId: authInfo.clientId,
    organizationId: typeof organizationId === 'number' ? organizationId : undefined,
  };
}

export function ownedBy(session: Session, owner: SessionOwner): boolean {
  return session.owner.issuer === owner.issuer
    && session.owner.subject === owner.subject
    && session.owner.clientId === owner.clientId
    && session.owner.organizationId === owner.organizationId;
}

/**
 * The default store. One process holds its own sessions; a shared backend would
 * implement the same interface.
 */
export function createInMemorySessionStore(): SessionStore {
  const sessions = new Map<string, Session>();

  return {
    get: (sessionId) => sessions.get(sessionId),
    add: (sessionId, session) => { sessions.set(sessionId, session); },
    begin: (sessionId) => {
      const session = sessions.get(sessionId);

      if (session) {
        session.inFlight += 1;
        session.lastActivity = Date.now();
      }
    },
    end: (sessionId) => {
      const session = sessions.get(sessionId);

      if (session) {
        session.inFlight = Math.max(0, session.inFlight - 1);
        session.lastActivity = Date.now();
      }
    },
    delete: (sessionId) => { sessions.delete(sessionId); },
    size: () => sessions.size,
    expired: (idleMs, now) => [...sessions.entries()]
      .filter(([, session]) => now - session.lastActivity > idleMs)
      .map(([sessionId]) => sessionId),
    ofSubject: (issuer, subject) => [...sessions.entries()]
      .filter(([, session]) => session.owner.issuer === issuer && session.owner.subject === subject)
      .sort(([, a], [, b]) => a.lastActivity - b.lastActivity)
      .map(([sessionId]) => sessionId),
  };
}

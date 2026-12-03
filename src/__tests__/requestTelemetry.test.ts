import { describe, it, expect, jest, afterEach, beforeEach } from '@jest/globals';
import type { AuthInfo } from '@modelcontextprotocol/server';

const mockAxios = jest.fn() as jest.Mock<any>;
jest.unstable_mockModule('axios', () => ({
  default: Object.assign(mockAxios, { isAxiosError: (e: any) => !!e?.isAxiosError }),
  __esModule: true,
}));

const { setupStreamableHttpServer } = await import('../streamable-http.js');
const { loadAuthConfig } = await import('../auth/config.js');
const { InvalidTokenError } = await import('../auth/errors.js');
const { REQUEST_MESSAGE } = await import('../telemetry.js');

const config = loadAuthConfig({ MCP_RESOURCE_URL: 'https://mcp.example.test/mcp', OAUTH_ISSUER: 'https://auth.example.test' });

const WORKSPACE_ID = 42;
const ORGANIZATION_ID = 9;
const CLIENT = { name: 'Claude Code', version: '2.1.286' };
const PROTOCOL_VERSION = '2025-06-18';

/** The token names the scopes it grants, with ~ for the colon a bearer token cannot hold. */
const verifier = {
  verify: async (token: string): Promise<AuthInfo> => {
    if (token === 'invalid') {
      throw new InvalidTokenError('test');
    }
    const [sub, clientId, scopes = ''] = token.split('.');
    return {
      token,
      clientId,
      scopes: scopes === '' ? [] : scopes.split('+').map(scope => scope.replace('~', ':')),
      expiresAt: Math.floor(Date.now() / 1000) + 1800,
      extra: { sub, workspaceId: WORKSPACE_ID, organizationId: ORGANIZATION_ID, jti: token },
    };
  },
};

const credentials = { get: async () => 'upstream-token', invalidate: () => {} };

const servers: Array<{ close: () => void }> = [];
const previousMode = process.env.MCP_SCOPE_ENFORCEMENT;
let output: string[] = [];

beforeEach(() => {
  output = [];
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    output.push(args.map(String).join(' '));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  mockAxios.mockReset();
  for (const server of servers.splice(0)) {
    server.close();
  }
  if (previousMode === undefined) {
    delete process.env.MCP_SCOPE_ENFORCEMENT;
  } else {
    process.env.MCP_SCOPE_ENFORCEMENT = previousMode;
  }
});

/** The request log lines written so far, parsed. */
function requestLines(): Array<Record<string, any>> {
  return output
    .filter(line => line.startsWith('{'))
    .map(line => JSON.parse(line))
    .filter(line => line.message === REQUEST_MESSAGE)
    .map(line => line.context);
}

function headers(token?: string, sessionId?: string) {
  return {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/event-stream',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(sessionId ? { 'mcp-session-id': sessionId } : {}),
  };
}

async function start() {
  const app = await setupStreamableHttpServer(0, { authConfig: config, verifier, credentials });
  servers.push(app.server);

  return `http://localhost:${app.port}/mcp`;
}

async function connect(token: string) {
  const url = await start();
  const init = await fetch(url, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: CLIENT },
    }),
  });
  const sessionId = init.headers.get('mcp-session-id') as string;
  await init.text();

  return { url, sessionId };
}

async function post(url: string, token: string | undefined, sessionId: string | undefined, message: object) {
  const response = await fetch(url, { method: 'POST', headers: headers(token, sessionId), body: JSON.stringify(message) });
  await response.text();

  return response;
}

function callTool(url: string, token: string, sessionId: string, name: string, args: object = {}) {
  return post(url, token, sessionId, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } });
}

/** The tools/call log lines, once as many as expected are written: each is written as its request ends. */
async function toolCallLines(count: number): Promise<Array<Record<string, any>>> {
  const lines = () => requestLines().filter(line => line.method === 'tools/call');

  for (let waited = 0; lines().length < count && waited < 1_000; waited += 10) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }

  return lines();
}

/** A 2026-07-28 tool call: no session, the envelope in `_meta` and the standard headers. */
async function callToolWithoutSession(url: string, token: string, name: string, args: object = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { ...headers(token), 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': 'tools/call', 'Mcp-Name': name },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name,
        arguments: args,
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientInfo': CLIENT,
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    }),
  });
  await response.text();

  return response;
}

describe('request telemetry', () => {
  it('logs who opened a session, with which client and protocol', async () => {
    await connect('user-7.client-1');

    expect(requestLines()).toEqual([expect.objectContaining({
      credential: 'oauth',
      client_id: 'client-1',
      user_id: 'user-7',
      workspace_id: WORKSPACE_ID,
      organization_id: ORGANIZATION_ID,
      client_name: CLIENT.name,
      client_version: CLIENT.version,
      protocol_version: PROTOCOL_VERSION,
      http_method: 'POST',
      method: 'initialize',
      status: 200,
      outcome: 'ok',
    })]);
  });

  it('carries the client of the session onto its later requests', async () => {
    const token = 'user-7.client-1';
    const { url, sessionId } = await connect(token);

    await post(url, token, sessionId, { jsonrpc: '2.0', id: 2, method: 'tools/list' });

    expect(requestLines()[1]).toEqual(expect.objectContaining({
      method: 'tools/list',
      client_name: CLIENT.name,
      protocol_version: PROTOCOL_VERSION,
      outcome: 'ok',
    }));
  });

  it('logs a tool call once, with its outcome and the API status', async () => {
    process.env.MCP_SCOPE_ENFORCEMENT = 'enforce';
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{"response":[]}') });
    const token = 'user-7.client-1.templates~read';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'read_operation', { id: 'get_templates' });

    const calls = requestLines().filter(line => line.method === 'tools/call');
    expect(calls).toEqual([expect.objectContaining({
      workspace_id: WORKSPACE_ID,
      client_name: CLIENT.name,
      tool: 'read_operation',
      operation: 'get_templates',
      outcome: 'ok',
      upstream_status: 200,
      duration_ms: expect.any(Number),
    })]);
  });

  it('logs the API status of a failed tool call', async () => {
    mockAxios.mockRejectedValue({ isAxiosError: true, response: { status: 404, statusText: 'Not Found', data: Buffer.from('{}') } });
    const token = 'user-7.client-1.templates~read';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'read_operation', { id: 'get_template', arguments: { templateId: 1 } });

    expect(requestLines().find(line => line.method === 'tools/call')).toEqual(expect.objectContaining({
      tool: 'read_operation',
      operation: 'get_template',
      outcome: 'error',
      upstream_status: 404,
    }));
  });

  /**
   * Tool arguments carry customer data and the token is a credential: neither may reach
   * the logs, whatever else a request line holds.
   */
  it('never logs the token or the tool arguments', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{}') });
    const token = 'user-7.client-1.templates~write';
    const argument = 'Quarterly invoice for a customer';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'update_operation', {
      id: 'update_template',
      arguments: { templateId: 1, requestBody: { name: argument } },
    });

    const lines = output.filter(line => line.includes(REQUEST_MESSAGE)).join('\n');
    expect(lines).toContain('update_template');
    expect(lines).not.toContain(token);
    expect(lines).not.toContain(argument);
  });

  it('names the builder tool of a run_builder_tool call refused for its scope', async () => {
    process.env.MCP_SCOPE_ENFORCEMENT = 'enforce';
    const token = 'user-7.client-1.templates~read';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'update_operation', { id: 'run_builder_tool', arguments: { template_id: 1, tool: 'remove_page' } });

    expect(requestLines().filter(line => line.method === 'tools/call')).toEqual([expect.objectContaining({
      tool: 'update_operation',
      operation: 'run_builder_tool',
      builder_tool: 'remove_page',
      status: 403,
      refusal: 'insufficient_scope',
    })]);
  });

  /**
   * The builder tool is an argument: a value that is not shaped like a tool name could be
   * anything the client sent, so it is left out like every other argument.
   */
  it('leaves out a builder tool value that is not a tool name', async () => {
    mockAxios.mockResolvedValue({ status: 404, headers: { 'content-type': 'application/json' }, data: Buffer.from('{}') });
    const token = 'user-7.client-1.templates~write';
    const argument = 'Quarterly invoice for a customer';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'update_operation', { id: 'run_builder_tool', arguments: { template_id: 1, tool: argument } });

    const call = requestLines().find(line => line.method === 'tools/call');
    expect(call).toEqual(expect.objectContaining({ tool: 'update_operation', operation: 'run_builder_tool' }));
    expect(call).not.toHaveProperty('builder_tool');
    expect(output.filter(line => line.includes(REQUEST_MESSAGE)).join('\n')).not.toContain(argument);
  });

  it('names the operation a run ran', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{}') });
    const token = 'user-7.client-1.templates~delete';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'delete_operation', { id: 'delete_template', arguments: { templateId: 1 } });

    expect(requestLines().filter(line => line.method === 'tools/call')).toEqual([expect.objectContaining({
      tool: 'delete_operation',
      operation: 'delete_template',
      outcome: 'ok',
      upstream_status: 200,
    })]);
  });

  it('names the operation of a run refused for its scope', async () => {
    process.env.MCP_SCOPE_ENFORCEMENT = 'enforce';
    const token = 'user-7.client-1.templates~read';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'delete_operation', { id: 'delete_template', arguments: { templateId: 1 } });

    expect(requestLines().filter(line => line.method === 'tools/call')).toEqual([expect.objectContaining({
      tool: 'delete_operation',
      operation: 'delete_template',
      status: 403,
      outcome: 'refused',
      refusal: 'insufficient_scope',
    })]);
  });

  it('names the operation of a run sent to the wrong tool', async () => {
    const token = 'user-7.client-1.templates~delete';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'read_operation', { id: 'delete_template', arguments: { templateId: 1 } });

    expect(requestLines().filter(line => line.method === 'tools/call')).toEqual([expect.objectContaining({
      tool: 'read_operation',
      operation: 'delete_template',
      outcome: 'refused',
      refusal: 'wrong_run_tool',
    })]);
  });

  it('tells an operation called as a tool apart from a tool that does not exist, and names the operation', async () => {
    const token = 'user-7.client-1.templates~read';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'get_templates', {});
    await callTool(url, token, sessionId, 'acme_payroll_export', {});

    const [asTool, unknown] = requestLines().filter(line => line.method === 'tools/call');
    expect(asTool).toEqual(expect.objectContaining({ tool: 'get_templates', operation: 'get_templates', outcome: 'refused', refusal: 'operation_as_tool' }));
    expect(unknown).toEqual(expect.objectContaining({ tool: 'acme_payroll_export', outcome: 'refused', refusal: 'unknown_tool' }));
    expect(unknown).not.toHaveProperty('operation');
  });

  it('names the operation of an operation called as a tool without a session too', async () => {
    const token = 'user-7.client-1.templates~write';
    const url = await start();

    await callToolWithoutSession(url, token, 'get_templates');
    await callToolWithoutSession(url, token, 'run_builder_tool', { template_id: 1, tool: 'add_component' });

    expect(await toolCallLines(2)).toEqual([
      expect.objectContaining({ protocol_version: '2026-07-28', tool: 'get_templates', operation: 'get_templates', refusal: 'operation_as_tool' }),
      expect.objectContaining({ tool: 'run_builder_tool', operation: 'run_builder_tool', builder_tool: 'add_component', refusal: 'operation_as_tool' }),
    ]);
  });

  it('names the operation of a run with its arguments beside the ID, and none of their values', async () => {
    const token = 'user-7.client-1.templates~read';
    const search = 'Quarterly invoice for a customer';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'read_operation', { id: 'get_templates', search });

    expect(requestLines().filter(line => line.method === 'tools/call')).toEqual([expect.objectContaining({
      tool: 'read_operation',
      operation: 'get_templates',
      outcome: 'refused',
      refusal: 'misplaced_arguments',
    })]);
    expect(output.filter(line => line.includes(REQUEST_MESSAGE)).join('\n')).not.toContain(search);
  });

  it('names the builder tool of a builder run made through update_operation', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{"response":{"status":"ok"}}') });
    const token = 'user-7.client-1.templates~write';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'update_operation', {
      id: 'run_builder_tool',
      arguments: { template_id: 1, tool: 'add_component' },
    });

    expect(requestLines().filter(line => line.method === 'tools/call')).toEqual([expect.objectContaining({
      tool: 'update_operation',
      operation: 'run_builder_tool',
      builder_tool: 'add_component',
      outcome: 'ok',
      upstream_status: 200,
    })]);
  });

  it('logs a search without its query', async () => {
    const token = 'user-7.client-1.templates~read';
    const query = 'invoice for a customer';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'search_operations', { query });

    const call = requestLines().find(line => line.method === 'tools/call');
    expect(call).toEqual(expect.objectContaining({ tool: 'search_operations', outcome: 'ok' }));
    expect(call).not.toHaveProperty('operation');
    expect(output.filter(line => line.includes(REQUEST_MESSAGE)).join('\n')).not.toContain(query);
  });

  /** The operation is an argument too: only the ID of an operation that exists is logged. */
  it('leaves out an operation value that is not an operation name, and the operation arguments', async () => {
    const token = 'user-7.client-1.templates~write';
    const argument = 'Quarterly invoice for a customer';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'call_operation', { id: argument, arguments: { name: argument } });

    const call = requestLines().find(line => line.method === 'tools/call');
    expect(call).toEqual(expect.objectContaining({ tool: 'call_operation', refusal: 'unknown_operation' }));
    expect(call).not.toHaveProperty('operation');
    expect(output.filter(line => line.includes(REQUEST_MESSAGE)).join('\n')).not.toContain(argument);
  });

  it('leaves out an operation ID no operation has, even one shaped like a name', async () => {
    const token = 'user-7.client-1.templates~write';
    const { url, sessionId } = await connect(token);

    await callTool(url, token, sessionId, 'call_operation', { id: 'acme_payroll_export' });

    const call = requestLines().find(line => line.method === 'tools/call');
    expect(call).toEqual(expect.objectContaining({ tool: 'call_operation', refusal: 'unknown_operation' }));
    expect(call).not.toHaveProperty('operation');
    expect(output.filter(line => line.includes(REQUEST_MESSAGE)).join('\n')).not.toContain('acme_payroll_export');
  });

  it('logs a request without a token', async () => {
    const url = await start();

    await post(url, undefined, undefined, { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });

    expect(requestLines()).toEqual([expect.objectContaining({
      credential: 'none',
      status: 401,
      outcome: 'refused',
      refusal: 'missing_token',
    })]);
  });

  it('logs a request with a token that does not verify', async () => {
    const url = await start();

    await post(url, 'invalid', undefined, { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });

    expect(requestLines()).toEqual([expect.objectContaining({
      credential: 'none',
      status: 401,
      refusal: 'invalid_token',
    })]);
  });

  it('logs a request for a session the caller does not own', async () => {
    const { url, sessionId } = await connect('user-7.client-1');

    await post(url, 'user-8.client-1', sessionId, { jsonrpc: '2.0', id: 2, method: 'tools/list' });

    expect(requestLines()[1]).toEqual(expect.objectContaining({
      user_id: 'user-8',
      method: 'tools/list',
      status: 404,
      refusal: 'unknown_session',
    }));
    expect(requestLines()[1].client_name).toBeUndefined();
  });
});

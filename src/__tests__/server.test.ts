import { describe, it, expect, jest } from '@jest/globals';

// Mock axios so execute.ts doesn't make real calls
const mockAxios = jest.fn() as jest.Mock<any>;
jest.unstable_mockModule('axios', () => {
  return {
    default: Object.assign(mockAxios, {
      isAxiosError: (e: any) => !!e.isAxiosError,
    }),
    __esModule: true,
  };
});

const { createMcpServer } = await import('../server.js');
const { createStaticCredentials } = await import('../credentials/upstream.js');
const { toolDefinitionMap } = await import('../tools.js');
const { SERVER_NAME, SERVER_VERSION } = await import('../config.js');
const { Client } = await import('@modelcontextprotocol/client');
const { InMemoryTransport } = await import('@modelcontextprotocol/server');

describe('createMcpServer', () => {
  describe('listTools handler', () => {
    it('should return all tools with simplified schemas', async () => {
      const server = createMcpServer(createStaticCredentials('test-token'));

      // Access the internal handler via the server's request handling
      // We test through the public interface by checking tool count
      const handler = (server as any)._requestHandlers;
      expect(handler).toBeDefined();
    });

    it('should return tool count matching toolDefinitionMap', async () => {
      expect(toolDefinitionMap.size).toBeGreaterThan(0);
      // Verify each tool has required fields
      for (const [name, def] of toolDefinitionMap) {
        expect(def.name).toBe(name);
        expect(def.method).toBeDefined();
        expect(def.pathTemplate).toBeDefined();
      }
    });

    // Clients decide from these hints whether to ask before calling a tool, so none may be left out.
    it('gives every tool a title and its read-only and destructive hints', async () => {
      const server = createMcpServer(createStaticCredentials('test-token'));
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);

      const { tools } = await client.listTools();

      expect(tools.filter((tool) => !tool.annotations?.title
        || typeof tool.annotations.readOnlyHint !== 'boolean'
        || typeof tool.annotations.destructiveHint !== 'boolean').map((tool) => tool.name)).toEqual([]);
    });

    // The icon used to point at a page that answers 404, so clients showed a generic one.
    it('announces the PDF Generator API icon, inline, as public/icon.png', async () => {
      const server = createMcpServer(createStaticCredentials('test-token'));
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
      const { readFileSync } = await import('node:fs');
      const { resolve } = await import('node:path');
      const png = readFileSync(resolve(process.cwd(), 'public/icon.png')).toString('base64');

      expect(client.getServerVersion()?.icons).toEqual([
        { src: `data:image/png;base64,${png}`, mimeType: 'image/png', sizes: ['256x256'] },
      ]);
    });

    it('should return tools via MCP protocol', async () => {
      const server = createMcpServer(createStaticCredentials('test-token'));
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await Promise.all([
        client.connect(clientTransport),
        server.connect(serverTransport),
      ]);

      const result = await client.listTools();

      expect(result.tools.map((tool) => tool.name)).toEqual(['search_operations', 'describe_operation', 'read_operation', 'call_operation', 'update_operation', 'delete_operation']);
      for (const tool of result.tools) {
        expect(tool.name).toBeDefined();
        expect(tool.description).toBeDefined();
        expect(tool.inputSchema).toBeDefined();
      }

      await client.close();
      await server.close();
    });
  });

  describe('callTool handler', () => {
    it('should call executeApiTool for known tools', async () => {
      mockAxios.mockResolvedValue({
        status: 200,
        headers: { 'content-type': 'application/json' },
        data: { success: true },
      });

      const server = createMcpServer(createStaticCredentials('test-token'));
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await Promise.all([
        client.connect(clientTransport),
        server.connect(serverTransport),
      ]);

      // Get first tool name from the map
      const firstToolName = toolDefinitionMap.keys().next().value!;

      const result = await client.callTool({ name: firstToolName, arguments: {} });

      expect(result.content).toBeDefined();
      expect(Array.isArray(result.content)).toBe(true);

      await client.close();
      await server.close();
    });

    it('should return error for unknown tool', async () => {
      const server = createMcpServer(createStaticCredentials('test-token'));
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await Promise.all([
        client.connect(clientTransport),
        server.connect(serverTransport),
      ]);

      const result = await client.callTool({ name: 'nonexistent_tool_xyz', arguments: {} }) as any;

      expect(result.content).toBeDefined();
      expect(result.content[0].text).toContain('Unknown tool');
      expect(result.isError).toBe(true);

      await client.close();
      await server.close();
    });

    /** stdio has no OAuth grant: it runs with the configured API key, as it always has. */
    it('runs any operation without an OAuth grant, as over stdio, when scopes are enforced', async () => {
      const previousMode = process.env.MCP_SCOPE_ENFORCEMENT;
      process.env.MCP_SCOPE_ENFORCEMENT = 'enforce';
      mockAxios.mockReset();
      mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: { success: true } });

      const server = createMcpServer(createStaticCredentials('test-token'));
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      const client = new Client({ name: 'test-client', version: '1.0.0' });
      await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);

      try {
        const search = await client.callTool({ name: 'search_operations', arguments: { query: 'delete template' } }) as any;
        const result = await client.callTool({
          name: 'delete_operation',
          arguments: { id: 'delete_template', arguments: { templateId: 7 } },
        }) as any;

        expect(search.content[0].text).toContain('delete_template');
        expect(result.isError).not.toBe(true);
        expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({ method: 'DELETE' }));
      } finally {
        await client.close();
        await server.close();
        if (previousMode === undefined) {
          delete process.env.MCP_SCOPE_ENFORCEMENT;
        } else {
          process.env.MCP_SCOPE_ENFORCEMENT = previousMode;
        }
      }
    });
  });

  describe('server creation', () => {
    it('should create a Server instance', () => {
      const server = createMcpServer();
      expect(server).toBeDefined();
    });

    it('should create unique instances per call', () => {
      const s1 = createMcpServer();
      const s2 = createMcpServer();
      expect(s1).not.toBe(s2);
    });

    it('should accept upstream credentials', () => {
      const server = createMcpServer(createStaticCredentials('my-token'));
      expect(server).toBeDefined();
    });

    it('should use correct server name and version', () => {
      expect(SERVER_NAME).toBe('pdf-generator-api');
      expect(SERVER_VERSION).toBe('7.3.0');
    });
  });
});

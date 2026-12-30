import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const mockAxios = jest.fn() as jest.Mock<any>;
jest.unstable_mockModule('axios', () => ({
  default: Object.assign(mockAxios, { isAxiosError: (e: any) => !!e?.isAxiosError }),
  __esModule: true,
}));

const {
  CALL_OPERATION,
  DELETE_OPERATION,
  DESCRIBE_OPERATION,
  READ_OPERATION,
  SEARCH_OPERATIONS,
  UPDATE_OPERATION,
  describeOperationsResult,
  describeTokens,
  exampleArguments,
  grantedOperations,
  isRunTool,
  metaTools,
  notGrantedMessage,
  operationExample,
  resolveRun,
  runToolOf,
  scopedCallOf,
  searchOperationsResult,
} = await import('../metaTools.js');
const { estimateTokens, operations } = await import('../operations.js');
const { executeApiTool } = await import('../execute.js');
const { createMcpServer } = await import('../server.js');
const { createStaticCredentials } = await import('../credentials/upstream.js');
const { API_BASE_URL } = await import('../config.js');
const { Client } = await import('@modelcontextprotocol/client');
const { InMemoryTransport } = await import('@modelcontextprotocol/server');

const all = [...operations.values()];
const operation = (id: string) => operations.get(id)!;
const textOf = (result: { content: unknown[] }) => (result.content[0] as { text: string }).text;
const UPDATE_NOT_LISTED = 'If update_operation is not among your tools, your list of this server\'s tools is out of date: ask the user to refresh this server\'s tools in their client, or to remove the server and add it again.';

beforeEach(() => {
  mockAxios.mockReset();
});

async function connectedClient() {
  const server = createMcpServer(createStaticCredentials('upstream-token'));
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);

  return client;
}

describe('the meta-tools', () => {
  it('are the six tools that search, describe and run operations', () => {
    expect([...metaTools.keys()]).toEqual([SEARCH_OPERATIONS, DESCRIBE_OPERATION, READ_OPERATION, CALL_OPERATION, UPDATE_OPERATION, DELETE_OPERATION]);
  });

  /**
   * Clients skip the confirmation for read-only tools and may ask before destructive ones, so a
   * user who always allows call_operation is still asked before anything stored is changed or
   * deleted.
   */
  it('hint that call_operation creates, and update_operation and delete_operation destroy', () => {
    expect(metaTools.get(SEARCH_OPERATIONS)!.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(metaTools.get(DESCRIBE_OPERATION)!.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(metaTools.get(READ_OPERATION)!.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(metaTools.get(CALL_OPERATION)!.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: false });
    expect(metaTools.get(UPDATE_OPERATION)!.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
    expect(metaTools.get(DELETE_OPERATION)!.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
  });

  it('give every tool a title', () => {
    expect([...metaTools.values()].map(tool => tool.annotations.title)).toEqual([
      'Search Operations',
      'Describe Operations',
      'Run a Read-Only Operation',
      'Run a Create Operation',
      'Run an Update Operation',
      'Run a Delete Operation',
    ]);
  });

  /** A client may retry an idempotent tool: a delete deletes nothing more the second time, but a create creates again. */
  it('hint that read_operation and delete_operation are idempotent', () => {
    expect(metaTools.get(READ_OPERATION)!.annotations.idempotentHint).toBe(true);
    expect(metaTools.get(CALL_OPERATION)!.annotations.idempotentHint).toBe(false);
    expect(metaTools.get(UPDATE_OPERATION)!.annotations.idempotentHint).toBe(false);
    expect(metaTools.get(DELETE_OPERATION)!.annotations.idempotentHint).toBe(true);
  });

  it.each([['constructor'], ['toString'], ['__proto__'], ['hasOwnProperty'], ['search_operations'], ['get_templates']])('does not take %s for a run tool', (name) => {
    expect(isRunTool(name)).toBe(false);
  });

  it.each([[READ_OPERATION], [CALL_OPERATION], [UPDATE_OPERATION], [DELETE_OPERATION]])('takes %s for a run tool', (name) => {
    expect(isRunTool(name)).toBe(true);
  });

  /**
   * update_template keeps the fields it is not sent, but update_form replaces the whole form, so
   * a model reading only update_operation must not take one for the other.
   */
  it('tell a client that a template update keeps the fields left out, and a form update replaces the whole form', () => {
    expect(metaTools.get(UPDATE_OPERATION)?.description).toContain(
      'update a template, where each field sent replaces the stored one and a field left out keeps its stored value; replace the whole configuration of a form, so send all of it;',
    );
  });

  /** A tool that takes arguments the client builds must name the API it calls, or link its reference. */
  it.each([[READ_OPERATION], [CALL_OPERATION], [UPDATE_OPERATION], [DELETE_OPERATION]])('name the API that %s calls, and link its reference', (name) => {
    expect(metaTools.get(name)?.description).toMatch(/^Runs an operation of the PDF Generator API v4 \(reference: https:\/\/docs\.pdfgeneratorapi\.com\/en\/v4\) that /);
  });

  it.each([[READ_OPERATION], [CALL_OPERATION], [UPDATE_OPERATION], [DELETE_OPERATION]])('tell a client the tool for each kind of operation, in %s', (name) => {
    expect(metaTools.get(name)?.description).toContain('Each operation runs only with the tool for what it does, which search_operations names: read_operation if it only reads, call_operation if it creates something, update_operation if it changes something stored and delete_operation if it deletes something.');
  });

  it.each([[READ_OPERATION], [CALL_OPERATION], [UPDATE_OPERATION], [DELETE_OPERATION]])('tell a client to give every argument inside arguments, in %s and its arguments field', (name) => {
    const tool = metaTools.get(name);

    expect(tool?.description).toContain("Give the operation's ID, and every argument it takes inside arguments, as describe_operation shows them.");
    expect((tool?.inputSchema.properties as any).arguments.description)
      .toBe('Every argument of the operation, as the input schema describe_operation returns gives them. No argument goes beside id.');
  });

  it('name the tool that runs each operation', () => {
    expect(runToolOf(operation('get_templates'))).toBe('read_operation');
    expect(runToolOf(operation('preview_template'))).toBe('call_operation, or read_operation for a saved template with no definition and no data');
    expect(runToolOf(operation('measure_text'))).toBe('call_operation, or read_operation for texts with no <, & or {%');
    expect(runToolOf(operation('delete_template'))).toBe('delete_operation');
    expect(runToolOf(operation('convert_html_to_pdf'))).toBe('call_operation');
    expect(runToolOf(operation('update_template'))).toBe('update_operation');
    expect(runToolOf(operation('promote_template_version'))).toBe('update_operation');
    expect(runToolOf(operation('run_builder_tool'))).toBe('read_operation, call_operation when it sends data, or update_operation when the builder tool changes the template');
  });
});

describe('grantedOperations', () => {
  it('grants every operation when scopes are not enforced', () => {
    expect(grantedOperations(['templates:read'], 'off')).toHaveLength(all.length);
    expect(grantedOperations([], 'off')).toHaveLength(all.length);
  });

  it('grants every operation without an OAuth grant, as over stdio', () => {
    expect(grantedOperations(null, 'enforce')).toHaveLength(all.length);
  });

  it('grants a token that carries no scopes only the operations that need none', () => {
    const ids = grantedOperations([], 'enforce').map(item => item.id);

    expect(ids).toContain('get_status');
    expect(ids).not.toContain('get_templates');
    expect(ids).not.toContain('delete_template');
    expect(ids.length).toBeLessThan(all.length);
  });

  it('grants what the scopes allow, with the operations that need no scope', () => {
    const ids = grantedOperations(['templates:read'], 'enforce').map(item => item.id);

    expect(ids).toEqual(expect.arrayContaining(['get_templates', 'run_builder_tool', 'get_status', 'get_template_library']));
    expect(ids).not.toContain('delete_template');
    expect(ids).not.toContain('generate_document');
  });

  it('hides what a grant cannot run in warn mode too, as tools/list does', () => {
    expect(grantedOperations(['templates:read'], 'warn').map(item => item.id)).not.toContain('delete_template');
  });

  it('hides nothing from a grant with no scopes in warn mode, as it can run everything there', () => {
    expect(grantedOperations([], 'warn')).toEqual(grantedOperations([], 'off'));
    expect(grantedOperations([], 'enforce').map(item => item.id)).not.toContain('get_templates');
  });

  it('counts the narrower scopes a broader one implies', () => {
    expect(grantedOperations(['templates:delete'], 'enforce').map(item => item.id))
      .toEqual(expect.arrayContaining(['delete_template', 'update_template', 'get_template']));
  });
});

describe('search_operations', () => {
  it('lists each match on a line: id, title, category, the tool that runs it and the tokens describing it costs', () => {
    const result = searchOperationsResult({ query: 'watermark' }, all);

    expect(result.isError).toBeUndefined();
    expect(textOf(result)).toBe([
      'id | title | category | run with | tokens to describe',
      `add_watermark | Add Watermark to PDF | pdf | call_operation | ${describeTokens(operation('add_watermark'))}`,
    ].join('\n'));
  });

  it('names update_operation as the tool that runs an update', () => {
    const lines = textOf(searchOperationsResult({ query: 'update template' }, all)).split('\n');

    expect(lines).toContain(`update_template | Update Template | templates | update_operation | ${describeTokens(operation('update_template'))}`);
  });

  it('searches only the granted operations', () => {
    const granted = grantedOperations(['templates:read'], 'enforce');

    expect(textOf(searchOperationsResult({ query: 'delete template' }, granted))).not.toContain('delete_template');
  });

  it('lists a category for an empty query, and takes a limit', () => {
    const lines = textOf(searchOperationsResult({ category: 'workspaces', limit: 2 }, all)).split('\n');

    expect(lines.slice(1, 3).map(line => line.split(' | ')[0])).toEqual(['get_workspaces', 'create_workspace']);
    expect(lines[3]).toBe('Showing 2 of 4: raise limit, up to 25, or narrow the search to see the rest.');
  });

  /** Some clients send null for every optional argument they leave out. */
  it('takes null for an argument left out', () => {
    const result = searchOperationsResult({ query: 'watermark', category: null, limit: null }, all);

    expect(result.isError).toBeUndefined();
    expect(textOf(result)).toContain('add_watermark | Add Watermark to PDF');
    expect(textOf(searchOperationsResult({ query: null, category: 'workspaces' }, all))).toContain('get_workspaces');
  });

  it('says how many it left out, and how to see them', () => {
    const lines = textOf(searchOperationsResult({ category: 'templates' }, all)).split('\n');

    expect(lines).toHaveLength(12);
    expect(lines[11]).toBe('Showing 10 of 23: raise limit, up to 25, or narrow the search to see the rest.');
  });

  it.each([[25], [100]])('only says to narrow the search when the limit, given as %d, is already the most', (limit) => {
    const lines = textOf(searchOperationsResult({ limit }, all.slice(0, 30))).split('\n');

    expect(lines).toHaveLength(27);
    expect(lines[26]).toBe('Showing 25 of 30: narrow the search to see the rest.');
  });

  it('says nothing more when it lists every match', () => {
    const lines = textOf(searchOperationsResult({ category: 'templates', limit: 25 }, all)).split('\n');

    expect(lines).toHaveLength(24);
    expect(lines.some(line => line.startsWith('Showing'))).toBe(false);
  });

  it('says when nothing matches, without an error', () => {
    const result = searchOperationsResult({ query: 'spaceship' }, all);

    expect(result.isError).toBeUndefined();
    expect(textOf(result)).toBe('No operation matches "spaceship". Search in other words, or list a category with an empty query: templates, documents, workspaces, forms, pdf, einvoice, status.');
  });

  it.each([
    [{ query: 5 }, 'Error: query must be text.'],
    [{ query: 'pdf', category: 'invoices' }, 'Error: category must be one of: templates, documents, workspaces, forms, pdf, einvoice, status.'],
    [{ query: 'pdf', limit: 2.5 }, 'Error: limit must be a whole number from 1 to 25.'],
    [{ query: 'pdf', limit: '3' }, 'Error: limit must be a whole number from 1 to 25.'],
  ])('refuses %j', (args, message) => {
    const result = searchOperationsResult(args, all);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe(message);
  });
});

describe('describe_operation', () => {
  it('returns the description, the whole input schema, example arguments and the tool that runs it', () => {
    const result = describeOperationsResult({ ids: ['delete_template'] }, all);
    const definition = operation('delete_template').definition;

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(textOf(result))).toEqual([{
      id: 'delete_template',
      title: 'Delete Template',
      category: 'templates',
      runWith: 'delete_operation',
      description: definition.description,
      inputSchema: definition.inputSchema,
      example: { templateId: 1 },
    }]);
  });

  /** A client budgets its describe calls on the figure a search shows. */
  it('costs an operation what describing it returns, not its schema alone', () => {
    for (const id of ['get_status', 'generate_document', 'create_template']) {
      const [entry] = JSON.parse(textOf(describeOperationsResult({ ids: [id] }, all)));

      expect(describeTokens(operation(id))).toBe(estimateTokens(entry));
      expect(describeTokens(operation(id))).toBeGreaterThan(estimateTokens(operation(id).definition.inputSchema));
    }
  });

  it('describes each operation once, in the order asked', () => {
    const described = JSON.parse(textOf(describeOperationsResult({ ids: ['get_status', 'get_templates', 'get_status'] }, all)));

    expect(described.map((entry: { id: string }) => entry.id)).toEqual(['get_status', 'get_templates']);
  });

  it('says which IDs are unknown or not granted, next to the ones it describes', () => {
    const granted = grantedOperations(['templates:read'], 'enforce');
    const result = describeOperationsResult({ ids: ['get_template', 'delete_template', 'make_coffee'] }, granted);
    const described = JSON.parse(textOf(result));

    expect(result.isError).toBeFalsy();
    expect(described[0].id).toBe('get_template');
    expect(described[0].inputSchema).toBeDefined();
    expect(described.slice(1)).toEqual([
      { id: 'delete_template', error: 'This connection is not allowed to run "delete_template". It needs the "templates:delete" permission; reconnect and grant it.' },
      { id: 'make_coffee', error: 'There is no operation "make_coffee". Find one with search_operations.' },
    ]);
  });

  it('words a missing permission as a run refused for it does', () => {
    expect(notGrantedMessage('delete_template', 'templates:delete'))
      .toBe('This connection is not allowed to run "delete_template". It needs the "templates:delete" permission; reconnect and grant it.');
  });

  it('is an error when it could describe none of them', () => {
    expect(describeOperationsResult({ ids: ['make_coffee'] }, all).isError).toBe(true);
  });

  it.each([
    [{}],
    [{ ids: [] }],
    [{ ids: 'get_status' }],
    [{ ids: [1] }],
  ])('refuses %j', (args) => {
    const result = describeOperationsResult(args, all);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe('Error: ids must list the IDs of operations, from search_operations.');
  });

  it('describes at most 5 operations at a time', () => {
    const result = describeOperationsResult({ ids: ['get_status', 'get_templates', 'get_template', 'get_forms', 'get_form', 'get_workspaces'] }, all);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe('Error: Describe at most 5 operations at a time.');
  });

  it('counts an ID asked for twice once', () => {
    const ids = ['get_status', 'get_templates', 'get_template', 'get_forms', 'get_form', 'get_status'];

    expect(JSON.parse(textOf(describeOperationsResult({ ids }, all)))).toHaveLength(5);
  });
});

describe('resolveRun', () => {
  it('runs an operation with its arguments', () => {
    expect(resolveRun(READ_OPERATION, { id: 'get_template', arguments: { templateId: 7 } }))
      .toEqual({ operation: operation('get_template'), args: { templateId: 7 } });
    expect(resolveRun(DELETE_OPERATION, { id: 'delete_template', arguments: { templateId: 7 } }))
      .toEqual({ operation: operation('delete_template'), args: { templateId: 7 } });
  });

  it('runs an operation without arguments on none, or on null', () => {
    expect(resolveRun(READ_OPERATION, { id: 'get_status' })).toEqual({ operation: operation('get_status'), args: {} });
    expect(resolveRun(READ_OPERATION, { id: 'get_status', arguments: null })).toEqual({ operation: operation('get_status'), args: {} });
  });

  it.each([
    [READ_OPERATION, { id: 'delete_template' }, 'wrong_run_tool', '"delete_template" deletes data, so run it with delete_operation.'],
    [CALL_OPERATION, { id: 'delete_template' }, 'wrong_run_tool', '"delete_template" deletes data, so run it with delete_operation.'],
    [CALL_OPERATION, { id: 'get_templates' }, 'wrong_run_tool', '"get_templates" only reads, so run it with read_operation.'],
    [DELETE_OPERATION, { id: 'generate_document' }, 'wrong_run_tool', '"generate_document" creates something, so run it with call_operation.'],
    [READ_OPERATION, { id: 'update_template' }, 'wrong_run_tool', `"update_template" changes stored data, so run it with update_operation. ${UPDATE_NOT_LISTED}`],
    [CALL_OPERATION, { id: 'update_template' }, 'wrong_run_tool', `"update_template" changes stored data, so run it with update_operation. ${UPDATE_NOT_LISTED}`],
    [READ_OPERATION, { id: 'run_builder_tool', arguments: { template_id: 7, tool: 'add_component' } }, 'wrong_run_tool', `"run_builder_tool" changes stored data, so run it with update_operation. ${UPDATE_NOT_LISTED}`],
    [UPDATE_OPERATION, { id: 'run_builder_tool', arguments: { template_id: 7, tool: 'list_pages' } }, 'wrong_run_tool', '"run_builder_tool" only reads, so run it with read_operation.'],
    [CALL_OPERATION, { id: 'make_coffee' }, 'unknown_operation', 'There is no operation "make_coffee". Find one with search_operations.'],
    [CALL_OPERATION, {}, 'invalid_arguments', 'Give the ID of an operation, from search_operations.'],
    [CALL_OPERATION, { id: '' }, 'invalid_arguments', 'Give the ID of an operation, from search_operations.'],
    [READ_OPERATION, { id: 'get_template', arguments: [7] }, 'invalid_arguments', 'arguments must be an object, as describe_operation shows for "get_template".'],
    [READ_OPERATION, { id: 'get_templates', search: 'invoice' }, 'misplaced_arguments', 'read_operation takes only id and arguments, not search. Give every argument of "get_templates" inside arguments, named as describe_operation shows them.'],
    [READ_OPERATION, { id: 'get_templates', arguments: { page: 2 }, search: 'invoice' }, 'misplaced_arguments', 'read_operation takes only id and arguments, not search. Give every argument of "get_templates" inside arguments, named as describe_operation shows them.'],
    [READ_OPERATION, { id: 'get_templates', arguments: { search: 'invoice' }, search: 'invoice' }, 'misplaced_arguments', 'read_operation takes only id and arguments, not search. Give every argument of "get_templates" inside arguments, named as describe_operation shows them.'],
    [READ_OPERATION, { id: 'get_templates', params: { search: 'invoice' } }, 'misplaced_arguments', 'read_operation takes only id and arguments, not params. Give every argument of "get_templates" inside arguments, named as describe_operation shows them.'],
    [CALL_OPERATION, { id: 'run_builder_tool', template_id: 7, tool: 'add_component' }, 'misplaced_arguments', 'call_operation takes only id and arguments, not template_id and tool. Give every argument of "run_builder_tool" inside arguments, named as describe_operation shows them.'],
    [DELETE_OPERATION, { id: 'delete_template', templateId: 7, force: true, reason: 'old' }, 'misplaced_arguments', 'delete_operation takes only id and arguments, not templateId, force and reason. Give every argument of "delete_template" inside arguments, named as describe_operation shows them.'],
  ])('%s refuses %j', (tool, args, refusal, message) => {
    expect(resolveRun(tool, args)).toEqual({ refusal, message });
  });

  /** A client may send null for an argument it leaves out, and a null beside the ID drops nothing. */
  it('takes a key beside the ID that is null as one left out', () => {
    expect(resolveRun(READ_OPERATION, { id: 'get_templates', arguments: { search: 'invoice' }, search: null }))
      .toEqual({ operation: operation('get_templates'), args: { search: 'invoice' } });
  });

  it('runs a builder tool that only reads with read_operation, and one that changes the template with update_operation', () => {
    expect(resolveRun(READ_OPERATION, { id: 'run_builder_tool', arguments: { template_id: 7, tool: 'list_pages' } }))
      .toMatchObject({ operation: operation('run_builder_tool') });
    expect(resolveRun(UPDATE_OPERATION, { id: 'run_builder_tool', arguments: { template_id: 7, tool: 'add_component' } }))
      .toMatchObject({ operation: operation('run_builder_tool') });
  });

  it.each([
    [READ_OPERATION, 'get_templates'],
    [CALL_OPERATION, 'generate_document'],
    [UPDATE_OPERATION, 'update_template'],
    [DELETE_OPERATION, 'delete_template'],
  ])('runs with %s an operation of its own level, %s', (tool, id) => {
    expect(resolveRun(tool, { id })).toEqual({ operation: operation(id), args: {} });
  });

  /**
   * A tool that ran both safe and unsafe operations would be refused by a connector directory,
   * and its hints would be wrong for some of its runs: each one runs its own level only.
   */
  const RUN_TOOLS = [READ_OPERATION, CALL_OPERATION, UPDATE_OPERATION, DELETE_OPERATION];
  const LEVEL_EXAMPLES: [string, string][] = [
    ['get_templates', 'read_operation'],
    ['preview_template', 'call_operation'],
    ['measure_text', 'call_operation'],
    ['generate_document', 'call_operation'],
    ['copy_template', 'call_operation'],
    ['update_template', 'update_operation'],
    ['promote_template_version', 'update_operation'],
    ['delete_template', 'delete_operation'],
    ['delete_workspace', 'delete_operation'],
  ];

  it.each(RUN_TOOLS.flatMap(tool => LEVEL_EXAMPLES
    .filter(([, runTool]) => runTool !== tool)
    .map(([id, runTool]) => [tool, id, runTool])))('%s refuses %s, which runs with %s', (tool, id, runTool) => {
    const run = resolveRun(tool, { id });

    expect(run).toMatchObject({ refusal: 'wrong_run_tool' });
    expect((run as { message: string }).message).toContain(`so run it with ${runTool}.`);
  });
});

describe('scopedCallOf', () => {
  it('checks the operation a run names, with its arguments', () => {
    expect(scopedCallOf(UPDATE_OPERATION, { id: 'run_builder_tool', arguments: { template_id: 7, tool: 'add_component' } }))
      .toEqual({ name: 'run_builder_tool', args: { template_id: 7, tool: 'add_component' } });
  });

  it.each([
    [SEARCH_OPERATIONS, { query: 'delete template' }],
    [DESCRIBE_OPERATION, { ids: ['delete_template'] }],
    ['delete_template', { templateId: 7 }],
    [READ_OPERATION, { id: 'delete_template' }],
    [CALL_OPERATION, { id: 'delete_template' }],
    [CALL_OPERATION, { id: 'get_templates' }],
    [CALL_OPERATION, { id: 'run_builder_tool', arguments: { template_id: 7, tool: 'add_component' } }],
    [DELETE_OPERATION, { id: 'update_template', arguments: { templateId: 7 } }],
    [CALL_OPERATION, { id: 'make_coffee' }],
    [UPDATE_OPERATION, { id: 'run_builder_tool', template_id: 7, tool: 'add_component' }],
  ])('checks nothing for %s %j, which runs no operation', (tool, args) => {
    expect(scopedCallOf(tool, args)).toBeNull();
  });
});

describe('exampleArguments', () => {
  it('fills only the required fields, with the example, the default or the first allowed value', () => {
    expect(exampleArguments({
      type: 'object',
      properties: {
        a: { type: 'string', example: 'Invoice' },
        b: { type: 'string', default: 'url' },
        c: { type: 'string', enum: ['', 'pdf', 'html'] },
        d: { type: 'string' },
      },
      required: ['a', 'b', 'c'],
    })).toEqual({ a: 'Invoice', b: 'url', c: 'pdf' });
  });

  it('puts a placeholder where a schema gives no value', () => {
    expect(exampleArguments({
      type: 'object',
      properties: { name: { type: 'string' }, count: { type: 'integer' }, draft: { type: 'boolean' } },
      required: ['name', 'count', 'draft', 'undeclared'],
    })).toEqual({ name: '<name>', count: 1, draft: false, undeclared: '<undeclared>' });
  });

  it('keeps numbers within their bounds', () => {
    expect(exampleArguments({
      type: 'object',
      properties: {
        width: { type: 'number', exclusiveMinimum: 0 },
        pages: { type: 'integer', exclusiveMinimum: 2.5 },
        scale: { type: 'number', minimum: 0.05 },
        older: { type: 'integer', minimum: 3, exclusiveMinimum: true },
      },
      required: ['width', 'pages', 'scale', 'older'],
    })).toEqual({ width: 1, pages: 3, scale: 0.05, older: 4 });
  });

  it('takes the first option of a union, merges an allOf and goes into nested objects', () => {
    expect(exampleArguments({
      type: 'object',
      properties: {
        requestBody: {
          oneOf: [
            { type: 'object', properties: { file_url: { type: 'string' } }, required: ['file_url'] },
            { type: 'object', properties: { file_base64: { type: 'string' } }, required: ['file_base64'] },
          ],
        },
        options: {
          allOf: [
            { type: 'object', properties: { a: { type: 'integer' } }, required: ['a'] },
            { type: 'object', properties: { b: { type: 'boolean' } }, required: ['b'] },
          ],
        },
      },
      required: ['requestBody', 'options'],
    })).toEqual({ requestBody: { file_url: '<file_url>' }, options: { a: 1, b: false } });
  });

  it('puts one item in an array that needs one, and none otherwise', () => {
    expect(exampleArguments({
      type: 'object',
      properties: {
        ids: { type: 'array', items: { type: 'integer' }, minItems: 1 },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['ids', 'tags'],
    })).toEqual({ ids: [1], tags: [] });
  });

  it('takes a nullable type as the type it is otherwise', () => {
    expect(exampleArguments({ type: 'object', properties: { note: { type: ['null', 'string'] } }, required: ['note'] }))
      .toEqual({ note: '<note>' });
  });

  it('keeps a null the schema gives as its example or default', () => {
    expect(exampleArguments({ type: 'object', properties: { n: { type: ['integer', 'null'], default: null } }, required: ['n'] }))
      .toEqual({ n: null });
  });

  it('takes an allOf of anything but objects as its first part', () => {
    expect(exampleArguments({ type: 'object', properties: { s: { allOf: [{ type: 'string' }, { minLength: 1 }] } }, required: ['s'] }))
      .toEqual({ s: '<s>' });
  });

  /** Their schemas require no field of the template, so an example built from them would be empty. */
  it.each([['generate_document'], ['preview_template']])('gives %s a template ID and data from the API spec', (id) => {
    expect(operationExample(operation(id))).toMatchObject({
      requestBody: { template: { id: 19375, data: { id: 123, name: 'John Smith', birthdate: '2000-01-01', role: 'Developer' } } },
    });
  });

  it('builds the example of any other operation from its schema', () => {
    expect(operationExample(operation('delete_template'))).toEqual({ templateId: 1 });
  });

  it('gives an empty object for a schema that is not an object', () => {
    expect(exampleArguments({ type: 'string' })).toEqual({});
  });

  /** An example the operation turns down would cost the client a failed call. */
  it.each(all.map(item => [item.id]))('gives %s arguments its schema accepts', async (id) => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{}') });
    const { definition } = operation(id);
    const result = await executeApiTool(id, definition, operationExample(operation(id)));

    expect(textOf(result)).not.toMatch(/^Invalid arguments/);
  });
});

describe('the server', () => {
  it('lists the six meta-tools, and no operation as a tool of its own', async () => {
    const { tools } = await (await connectedClient()).listTools();

    expect(tools.map(tool => tool.name)).toEqual([SEARCH_OPERATIONS, DESCRIBE_OPERATION, READ_OPERATION, CALL_OPERATION, UPDATE_OPERATION, DELETE_OPERATION]);
    expect(tools.find(tool => tool.name === UPDATE_OPERATION)?.annotations).toMatchObject({ title: 'Run an Update Operation', readOnlyHint: false, destructiveHint: true });
    expect(tools.find(tool => tool.name === DELETE_OPERATION)?.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
  });

  /** A client or directory may read only the top-level title, where the MCP specification puts it since 2025-06-18. */
  it('gives each tool its title at the top level, the same as in its annotations', async () => {
    const { tools } = await (await connectedClient()).listTools();

    expect(tools.map(tool => [tool.name, tool.title])).toEqual([
      [SEARCH_OPERATIONS, 'Search Operations'],
      [DESCRIBE_OPERATION, 'Describe Operations'],
      [READ_OPERATION, 'Run a Read-Only Operation'],
      [CALL_OPERATION, 'Run a Create Operation'],
      [UPDATE_OPERATION, 'Run an Update Operation'],
      [DELETE_OPERATION, 'Run a Delete Operation'],
    ]);
    expect(tools.filter(tool => tool.title !== tool.annotations?.title)).toEqual([]);
  });

  it('searches and describes without calling the API', async () => {
    const client = await connectedClient();
    const found = await client.callTool({ name: SEARCH_OPERATIONS, arguments: { query: 'qr code' } });
    const described = await client.callTool({ name: DESCRIBE_OPERATION, arguments: { ids: ['generate_qr_code'] } });

    expect(textOf(found as any)).toContain('generate_qr_code | Generate QR Code | pdf | call_operation');
    expect(JSON.parse(textOf(described as any))[0].id).toBe('generate_qr_code');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('runs an operation through read_operation as the operation itself', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{"response":{"id":7}}') });
    const client = await connectedClient();

    const result = await client.callTool({ name: READ_OPERATION, arguments: { id: 'get_template', arguments: { templateId: 7 } } });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({
      method: 'GET',
      url: `${API_BASE_URL}/templates/7`,
      headers: expect.objectContaining({ authorization: 'Bearer upstream-token' }),
    }));
  });

  it('runs an operation through call_operation', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{}') });
    const client = await connectedClient();

    await client.callTool({ name: CALL_OPERATION, arguments: { id: 'copy_template', arguments: { templateId: 7 } } });

    expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({ method: 'POST', url: `${API_BASE_URL}/templates/7/copy` }));
  });

  it('runs an operation through update_operation', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{}') });
    const client = await connectedClient();

    const result = await client.callTool({ name: UPDATE_OPERATION, arguments: { id: 'promote_template_version', arguments: { templateId: 7, templateVersion: 3 } } });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({ method: 'PUT', url: `${API_BASE_URL}/templates/7/versions/3/promote` }));
  });

  it('runs an operation through delete_operation', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{}') });
    const client = await connectedClient();

    await client.callTool({ name: DELETE_OPERATION, arguments: { id: 'delete_template', arguments: { templateId: 7 } } });

    expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({ method: 'DELETE', url: `${API_BASE_URL}/templates/7` }));
  });

  it('validates the arguments against the operation\'s schema', async () => {
    const client = await connectedClient();

    const result = await client.callTool({ name: READ_OPERATION, arguments: { id: 'get_template', arguments: { templateId: 'seven' } } });

    expect(result.isError).toBe(true);
    expect(textOf(result as any)).toMatch(/^Invalid arguments for tool 'get_template': templateId/);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('tells a client calling an operation as a tool how to run it now, or to have its tool list refreshed', async () => {
    const client = await connectedClient();

    const read = await client.callTool({ name: 'get_templates', arguments: {} });
    const call = await client.callTool({ name: 'delete_template', arguments: { templateId: 7 } });
    const builder = await client.callTool({ name: 'run_builder_tool', arguments: { template_id: 7, tool: 'list_pages' } });
    const staleList = 'If search_operations, describe_operation, read_operation, call_operation, update_operation and delete_operation are not among your tools, your list of this server\'s tools is out of date: ask the user to refresh this server\'s tools in their client, or to remove the server and add it again.';

    expect(read.isError).toBe(true);
    expect(textOf(read as any)).toBe(`Error: There is no tool "get_templates": it is an operation. ${staleList} Otherwise, run it with read_operation, with the arguments describe_operation shows for it.`);
    expect(textOf(call as any)).toBe(`Error: There is no tool "delete_template": it is an operation. ${staleList} Otherwise, run it with delete_operation, with the arguments describe_operation shows for it.`);
    expect(textOf(builder as any)).toBe(`Error: There is no tool "run_builder_tool": it is an operation. ${staleList} Otherwise, run it with read_operation, call_operation when it sends data, or update_operation when the builder tool changes the template, with the arguments describe_operation shows for it.`);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('refuses a tool named like an inherited object property as a tool it does not have', async () => {
    const result = await (await connectedClient()).callTool({ name: 'constructor', arguments: { id: 'get_status' } });

    expect(result.isError).toBe(true);
    expect(textOf(result as any)).toBe('Error: Unknown tool requested: constructor. Find what you need with search_operations.');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('refuses a tool it does not have', async () => {
    const result = await (await connectedClient()).callTool({ name: 'make_coffee', arguments: {} });

    expect(result.isError).toBe(true);
    expect(textOf(result as any)).toBe('Error: Unknown tool requested: make_coffee. Find what you need with search_operations.');
  });

  it('refuses a run with arguments beside the ID before calling the API', async () => {
    const result = await (await connectedClient()).callTool({ name: READ_OPERATION, arguments: { id: 'get_templates', search: 'invoice' } });

    expect(result.isError).toBe(true);
    expect(textOf(result as any)).toBe('Error: read_operation takes only id and arguments, not search. Give every argument of "get_templates" inside arguments, named as describe_operation shows them.');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('refuses a run with the wrong tool before calling the API', async () => {
    const client = await connectedClient();

    const result = await client.callTool({ name: READ_OPERATION, arguments: { id: 'delete_template', arguments: { templateId: 7 } } });

    expect(result.isError).toBe(true);
    expect(textOf(result as any)).toBe('Error: "delete_template" deletes data, so run it with delete_operation.');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  /** A client that kept the tool list of a version before update_operation sends updates to call_operation. */
  it('tells a client that sends an update to call_operation to run it with update_operation, or to have its tool list refreshed', async () => {
    const client = await connectedClient();

    const result = await client.callTool({ name: CALL_OPERATION, arguments: { id: 'update_template', arguments: { templateId: 7, requestBody: { name: 'Invoice' } } } });

    expect(result.isError).toBe(true);
    expect(textOf(result as any)).toBe(`Error: "update_template" changes stored data, so run it with update_operation. ${UPDATE_NOT_LISTED}`);
    expect(mockAxios).not.toHaveBeenCalled();
  });
});

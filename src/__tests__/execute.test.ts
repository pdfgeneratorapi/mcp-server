import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { crc32 } from 'node:zlib';
import type { McpToolDefinition } from '../types.js';
import { readZip } from '../zip.js';

// Mock axios before importing execute
const mockAxios = jest.fn() as jest.Mock<any>;
jest.unstable_mockModule('axios', () => {
  const actual = jest.requireActual('axios') as any;
  const fn = Object.assign(mockAxios, {
    isAxiosError: actual.isAxiosError ?? ((e: any) => !!e.isAxiosError),
  });
  return { default: fn, __esModule: true };
});

// Import after mocking
const { executeApiTool, InvalidArgumentsError } = await import('../execute.js');
const { toolDefinitionMap } = await import('../tools.js');

function makeTool(overrides: Partial<McpToolDefinition> = {}): McpToolDefinition {
  return {
    name: 'testTool',
    description: 'test',
    inputSchema: { type: 'object', properties: {} },
    method: 'get',
    pathTemplate: '/test',
    executionParameters: [],
    requestBodyContentType: undefined,
    ...overrides,
  };
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

function jsonBytes(value: unknown): ArrayBuffer {
  return toArrayBuffer(Buffer.from(JSON.stringify(value)));
}

function upstreamAuth(...tokens: string[]) {
  let call = 0;

  return {
    getToken: jest.fn(async () => tokens[Math.min(call++, tokens.length - 1)]),
    invalidate: jest.fn(),
  };
}

function axiosError(status: number) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, statusText: '', data: {}, headers: {} },
    config: {},
  });
}

beforeEach(() => {
  mockAxios.mockReset();
});

describe('executeApiTool', () => {
  it('should make a GET request and return JSON response', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: { result: 'ok' },
    });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(mockAxios).toHaveBeenCalledTimes(1);
    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.method).toBe('GET');
    expect(config.url).toContain('/test');
    expect(config.timeout).toBe(30000);

    expect(result.content[0] as any).toMatchObject({
      type: 'text',
      text: expect.stringContaining('{"result":"ok"}'),
    });
  });

  it('should authenticate with the upstream credential', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: {},
    });

    await executeApiTool('testTool', makeTool(), {}, upstreamAuth('upstream-token'));

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.headers.authorization).toBe('Bearer upstream-token');
  });

  it('should not set Authorization header without upstream credentials', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: {},
    });

    await executeApiTool('testTool', makeTool(), {});

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.headers.authorization).toBeUndefined();
  });

  it('should not fetch a credential for arguments that fail validation', async () => {
    const auth = upstreamAuth('upstream-token');
    const tool = makeTool({
      inputSchema: { type: 'object', properties: { templateId: { type: 'integer' } }, required: ['templateId'] },
    });

    const result = await executeApiTool('testTool', tool, {}, auth);

    expect(result.isError).toBe(true);
    expect(auth.getToken).not.toHaveBeenCalled();
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('should retry once with a fresh credential after a 401', async () => {
    const auth = upstreamAuth('stale-token', 'fresh-token');
    mockAxios
      .mockRejectedValueOnce(axiosError(401))
      .mockResolvedValueOnce({ status: 200, headers: { 'content-type': 'application/json' }, data: { ok: true } });

    const result = await executeApiTool('testTool', makeTool(), {}, auth);

    expect(result.isError).toBeFalsy();
    expect(auth.invalidate).toHaveBeenCalledTimes(1);
    expect(mockAxios).toHaveBeenCalledTimes(2);
    expect((mockAxios.mock.calls[1][0] as any).headers.authorization).toBe('Bearer fresh-token');
  });

  it('should give up after a second 401', async () => {
    const auth = upstreamAuth('stale-token', 'still-stale-token');
    mockAxios.mockRejectedValue(axiosError(401));

    const result = await executeApiTool('testTool', makeTool(), {}, auth);

    expect(result.isError).toBe(true);
    expect(mockAxios).toHaveBeenCalledTimes(2);
    expect(auth.invalidate).toHaveBeenCalledTimes(1);
  });

  it('should not retry other errors', async () => {
    const auth = upstreamAuth('upstream-token');
    mockAxios.mockRejectedValue(axiosError(403));

    await executeApiTool('testTool', makeTool(), {}, auth);

    expect(mockAxios).toHaveBeenCalledTimes(1);
    expect(auth.invalidate).not.toHaveBeenCalled();
  });

  it('should report a credential that cannot be obtained as a tool error', async () => {
    const auth = {
      getToken: jest.fn(async () => { throw new Error('The user belongs to several organizations.'); }),
      invalidate: jest.fn(),
    };

    const result = await executeApiTool('testTool', makeTool(), {}, auth);

    expect(result.isError).toBe(true);
    expect((result.content[0] as any).text).toContain('The user belongs to several organizations.');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each(['Authorization', 'Proxy-Authorization', 'Cookie', 'Host', 'Content-Length', 'Transfer-Encoding', 'Connection', 'X-Forwarded-For', 'Forwarded'])(
    'should never let a tool argument set the %s header',
    async (header) => {
      mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: {} });
      const tool = makeTool({
        inputSchema: { type: 'object', properties: { [header]: { type: 'string' } } },
        executionParameters: [{ name: header, in: 'header' }],
      });

      await executeApiTool('testTool', tool, { [header]: 'injected' }, upstreamAuth('upstream-token'));

      const headers = (mockAxios.mock.calls[0][0] as any).headers as Record<string, string>;
      expect(Object.values(headers)).not.toContain('injected');
      expect(headers.authorization).toBe('Bearer upstream-token');
    },
  );

  it('should still pass other header parameters', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: {} });
    const tool = makeTool({
      inputSchema: { type: 'object', properties: { 'X-Request-Id': { type: 'string' } } },
      executionParameters: [{ name: 'X-Request-Id', in: 'header' }],
    });

    await executeApiTool('testTool', tool, { 'X-Request-Id': 'abc' });

    expect((mockAxios.mock.calls[0][0] as any).headers['x-request-id']).toBe('abc');
  });

  it('should ask the API for the raw response bytes', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: jsonBytes({}) });

    await executeApiTool('testTool', makeTool(), {});

    expect((mockAxios.mock.calls[0][0] as any).responseType).toBe('arraybuffer');
  });

  it('should send a JSON body that arrives as bytes compact, without indentation', async () => {
    const body = { name: 'Ångström', pages: [{ components: [{ cls: 'labelComponent', padding: { top: 0 } }] }] };
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json; charset=utf-8' }, data: jsonBytes(body) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toBe(`API Response (Status: 200):\n${JSON.stringify(body)}`);
  });

  /**
   * Decoding a PDF as text replaces every invalid UTF-8 sequence, so the file could never
   * be recovered; binary bodies must reach the client byte for byte.
   */
  it('should return a binary body intact as an embedded resource', async () => {
    const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from([0x00, 0xff, 0xfe, 0x80, 0xc3, 0x28, 0xa0, 0xa1]), Buffer.from('\n%%EOF')]);
    mockAxios.mockResolvedValue({
      status: 201,
      headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="INV-2026-001.pdf"' },
      data: toArrayBuffer(pdf),
    });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.isError).toBeFalsy();
    const resource = (result.content as any[]).find(item => item.type === 'resource').resource;
    expect(resource.mimeType).toBe('application/pdf');
    expect(resource.uri).toContain('INV-2026-001.pdf');
    expect(Buffer.from(resource.blob, 'base64').equals(pdf)).toBe(true);
    expect((result.content[0] as any).text).toContain(`${pdf.length} bytes`);
  });

  /** A document name may hold a %, which the API keeps, and a % alone is not percent-encoding. */
  it.each([
    ['inline; filename="50%_off.pdf"', '50%_off.pdf'],
    ['attachment; filename="100% done.zip"', '100% done.zip'],
    ['attachment; filename="INV%20001.pdf"', 'INV%20001.pdf'],
    ["attachment; filename*=UTF-8''Rechnung%20%C3%84.pdf", 'Rechnung Ä.pdf'],
    ["attachment; filename*=UTF-8''50%_off.pdf", '50%_off.pdf'],
    ["attachment; filename*=UTF-8'de'Rechnung%20%C3%84.pdf", 'Rechnung Ä.pdf'],
    ["attachment; filename*=ISO-8859-1''Report%20Q1.pdf", 'Report Q1.pdf'],
    ["attachment; filename*=iso-8859-1''Gr%FC%DFe.pdf", 'Grüße.pdf'],
    ["attachment; filename*=Shift_JIS''%82%A0.pdf", '%82%A0.pdf'],
  ])('names a file from %s as %s, without failing', async (contentDisposition, filename) => {
    mockAxios.mockResolvedValue({ status: 201, headers: { 'content-type': 'application/pdf', 'content-disposition': contentDisposition }, data: toArrayBuffer(Buffer.from('%PDF-1.4')) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.isError).toBeFalsy();
    expect((result.content[0] as any).text).toBe(`API Response (Status: 201): application/pdf file "${filename}", 8 bytes`);
  });

  it('shows a PNG named with a bare % as an image, for an operation that shows images', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIABQABNjN9GQAAAABJRElFTkSuQmCC', 'base64');
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'image/png', 'content-disposition': 'inline; filename="100% done.png"' }, data: toArrayBuffer(png) });

    const result = await executeApiTool('testTool', makeTool({ imageResponse: true }), {});

    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      { type: 'text', text: 'API Response (Status: 200): 1 image' },
      { type: 'image', data: png.toString('base64'), mimeType: 'image/png' },
    ]);
  });

  /**
   * A call that asks for output base64 itself gets the base64 text, to pass the document to another
   * operation as its file_base64; only a call that leaves the output to its default gets a file.
   */
  describe('a document asked for with output base64', () => {
    const pdf = Buffer.from('%PDF-1.4 converted');
    const body = { response: pdf.toString('base64'), meta: { name: 'page.pdf', display_name: 'page', encoding: 'base64', 'content-type': 'application/pdf' } };

    beforeEach(() => {
      mockAxios.mockResolvedValue({ status: 201, headers: { 'content-type': 'application/json' }, data: jsonBytes(body) });
    });

    it.each([
      ['convert_html_to_pdf', { requestBody: { content: '<p>Invoice</p>', output: 'base64' } }],
      ['add_watermark', { requestBody: { file_url: 'https://example.com/a.pdf', watermark: { text: { content: 'DRAFT' } }, output: 'base64' } }],
      ['sign_document', { requestBody: { file_url: 'https://example.com/a.pdf', output: 'base64' } }],
    ])('comes back as the JSON the API sent from %s', async (id, args) => {
      const result = await executeApiTool(id, toolDefinitionMap.get(id)!, args);

      expect(result.content).toEqual([{ type: 'text', text: `API Response (Status: 201):\n${JSON.stringify(body)}` }]);
    });

    it.each([
      ['convert_html_to_pdf', { requestBody: { content: '<p>Invoice</p>' } }],
      ['sign_document', { requestBody: { file_url: 'https://example.com/a.pdf' } }],
    ])('comes back as a file from %s when the call leaves the output to its default', async (id, args) => {
      const result = await executeApiTool(id, toolDefinitionMap.get(id)!, args);

      expect((result.content as any[]).map(item => item.type)).toEqual(['text', 'resource']);
    });
  });

  /**
   * With output base64, the API answers with the file as base64 inside JSON. As text, a one-page
   * PDF would cost the client thousands of tokens, so it comes back as output file does.
   */
  it('returns a document the API sends as base64 in JSON as an embedded resource, as for output file', async () => {
    const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from([0x00, 0xff, 0xfe, 0x80]), Buffer.from('\n%%EOF')]);
    const meta = { name: 'resource-check.pdf', display_name: 'resource-check.pdf', encoding: 'base64', 'content-type': 'application/pdf' };
    mockAxios.mockResolvedValue({ status: 201, headers: { 'content-type': 'application/json' }, data: jsonBytes({ response: pdf.toString('base64'), meta }) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      { type: 'text', text: `API Response (Status: 201): application/pdf file "resource-check.pdf", ${pdf.length} bytes` },
      { type: 'resource', resource: { uri: 'file:///resource-check.pdf', mimeType: 'application/pdf', blob: pdf.toString('base64') } },
    ]);
  });

  it('shows a base64 image as an image block for an operation that shows images', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIABQABNjN9GQAAAABJRElFTkSuQmCC', 'base64');
    const meta = { name: 'page-1.png', encoding: 'base64', 'content-type': 'image/png' };
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: jsonBytes({ response: png.toString('base64'), meta }) });

    const result = await executeApiTool('testTool', makeTool({ imageResponse: true }), {});

    expect(result.content).toEqual([
      { type: 'text', text: 'API Response (Status: 200): 1 image' },
      { type: 'image', data: png.toString('base64'), mimeType: 'image/png' },
    ]);
  });

  it.each([
    ['an XML e-invoice, which the client reads as text', { response: Buffer.from('<Invoice/>').toString('base64'), meta: { name: 'invoice.xml', encoding: 'base64', 'content-type': 'application/xml' } }],
    ['a body whose meta says another encoding, though it mentions base64', { response: 'JVBERi0xLjQK', meta: { name: 'base64.pdf', encoding: 'binary', 'content-type': 'application/pdf' } }],
    ['a response that is not base64', { response: 'not base64!', meta: { name: 'a.pdf', encoding: 'base64', 'content-type': 'application/pdf' } }],
    ['a response that is not a string', { response: { id: 7 }, meta: { encoding: 'base64', 'content-type': 'application/pdf' } }],
    ['an empty response, which would look like an empty file', { response: '', meta: { name: 'a.pdf', encoding: 'base64', 'content-type': 'application/pdf' } }],
    ['a response whose length is not a multiple of 4', { response: 'JVBERi0', meta: { name: 'a.pdf', encoding: 'base64', 'content-type': 'application/pdf' } }],
    ['an empty list of pages', { response: [], meta: { name: 'document.png', encoding: 'base64', 'content-type': 'image/png' } }],
    ['a list of pages with one that is not base64', { response: ['iVBORw0KGgo=', 'not base64!'], meta: { name: 'document.png', encoding: 'base64', 'content-type': 'image/png' } }],
  ])('leaves %s as JSON text', async (_case, body) => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: jsonBytes(body) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.content).toEqual([{ type: 'text', text: `API Response (Status: 200):\n${JSON.stringify(body)}` }]);
  });

  /** convert_pdf_to_image answers output base64 with a list, one base64 image a page. */
  it('returns each page of a list of base64 images as a file of its own, numbered', async () => {
    const pages = [Buffer.from('page one'), Buffer.from('page two!')];
    const meta = { name: 'document.png', display_name: 'document', encoding: 'base64', 'content-type': 'image/png' };
    mockAxios.mockResolvedValue({ status: 201, headers: { 'content-type': 'application/json' }, data: jsonBytes({ response: pages.map(page => page.toString('base64')), meta }) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.content).toEqual([
      { type: 'text', text: `API Response (Status: 201): image/png file "document-1.png" (1 of 2, in page order), ${pages[0].length} bytes` },
      { type: 'resource', resource: { uri: 'file:///document-1.png', mimeType: 'image/png', blob: pages[0].toString('base64') } },
      { type: 'text', text: `API Response (Status: 201): image/png file "document-2.png" (2 of 2, in page order), ${pages[1].length} bytes` },
      { type: 'resource', resource: { uri: 'file:///document-2.png', mimeType: 'image/png', blob: pages[1].toString('base64') } },
    ]);
  });

  it('names the one page of a list of base64 images as the API does', async () => {
    const page = Buffer.from('page one');
    const meta = { name: 'document.png', encoding: 'base64', 'content-type': 'image/png' };
    mockAxios.mockResolvedValue({ status: 201, headers: { 'content-type': 'application/json' }, data: jsonBytes({ response: [page.toString('base64')], meta }) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[1] as any).resource.uri).toBe('file:///document.png');
  });

  /** optimize_document reports in meta.stats how much smaller the PDF got, which the client needs to tell the user. */
  it('keeps what the API says besides the file, such as optimize_document\'s stats', async () => {
    const pdf = Buffer.from('%PDF-1.4 optimized');
    const meta = { name: 'small.pdf', display_name: 'small', encoding: 'base64', 'content-type': 'application/pdf', stats: { original_size: 120, optimized_size: 48, unit: 'KB' } };
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: jsonBytes({ response: pdf.toString('base64'), meta }) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.content).toEqual([
      { type: 'text', text: `API Response (Status: 200): application/pdf file "small.pdf", ${pdf.length} bytes\n{"meta":{"stats":{"original_size":120,"optimized_size":48,"unit":"KB"}}}` },
      { type: 'resource', resource: { uri: 'file:///small.pdf', mimeType: 'application/pdf', blob: pdf.toString('base64') } },
    ]);
  });

  /** generate_qr_code's meta has no name: the file is named from its type. */
  it('names a base64 file the API gives no name from its type', async () => {
    const png = Buffer.from('qr code png');
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: jsonBytes({ response: png.toString('base64'), meta: { encoding: 'base64', 'content-type': 'image/png' } }) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.content).toEqual([
      { type: 'text', text: `API Response (Status: 200): image/png file "document.png", ${png.length} bytes` },
      { type: 'resource', resource: { uri: 'file:///document.png', mimeType: 'image/png', blob: png.toString('base64') } },
    ]);
  });

  it('should decode a text body that arrives as bytes', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/xml' }, data: toArrayBuffer(Buffer.from('<Invoice>€</Invoice>')) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('<Invoice>€</Invoice>');
  });

  it('should still explain an API error whose body arrives as bytes', async () => {
    mockAxios.mockRejectedValue(Object.assign(new Error('Request failed with status code 422'), {
      isAxiosError: true,
      response: { status: 422, statusText: 'Unprocessable Entity', data: jsonBytes({ message: 'The template id is invalid.' }), headers: { 'content-type': 'application/json' } },
      config: {},
    }));

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.isError).toBe(true);
    expect((result.content[0] as any).text).toContain('The template id is invalid.');
  });

  it('should replace path parameters', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: {},
    });

    const tool = makeTool({
      pathTemplate: '/templates/{templateId}',
      inputSchema: { type: 'object', properties: { templateId: { type: 'number' } } },
      executionParameters: [{ name: 'templateId', in: 'path' }],
    });

    await executeApiTool('getTemplate', tool, { templateId: 42 });

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.url).toContain('/templates/42');
    expect(config.url).not.toContain('{templateId}');
  });

  it('should pass query parameters', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: {},
    });

    const tool = makeTool({
      inputSchema: { type: 'object', properties: { page: { type: 'number' }, per_page: { type: 'number' } } },
      executionParameters: [
        { name: 'page', in: 'query' },
        { name: 'per_page', in: 'query' },
      ],
    });

    await executeApiTool('listTool', tool, { page: 2, per_page: 10 });

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.params).toEqual({ page: 2, per_page: 10 });
  });

  it('should set header parameters', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: {},
    });

    const tool = makeTool({
      inputSchema: { type: 'object', properties: { 'X-Custom': { type: 'string' } } },
      executionParameters: [{ name: 'X-Custom', in: 'header' }],
    });

    await executeApiTool('headerTool', tool, { 'X-Custom': 'value' });

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.headers['x-custom']).toBe('value');
  });

  it('should include request body for POST', async () => {
    mockAxios.mockResolvedValue({
      status: 201,
      headers: { 'content-type': 'application/json' },
      data: { id: 1 },
    });

    const tool = makeTool({
      method: 'post',
      inputSchema: { type: 'object', properties: { requestBody: { type: 'object' } } },
      requestBodyContentType: 'application/json',
    });

    await executeApiTool('createTool', tool, { requestBody: { name: 'test' } });

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.method).toBe('POST');
    expect(config.data).toEqual({ name: 'test' });
    expect(config.headers['content-type']).toBe('application/json');
  });

  it('should handle string response', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/plain' },
      data: 'plain text response',
    });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.content[0] as any).toMatchObject({
      type: 'text',
      text: expect.stringContaining('plain text response'),
    });
  });

  it('should handle empty response', async () => {
    mockAxios.mockResolvedValue({
      status: 204,
      headers: { 'content-type': 'application/json' },
      data: null,
    });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(result.content[0] as any).toMatchObject({
      type: 'text',
      text: expect.stringContaining('204'),
    });
  });

  it('should handle axios error with response', async () => {
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = {
      status: 404,
      statusText: 'Not Found',
      data: 'Resource not found',
    };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('404');
    expect(result.isError).toBe(true);
  });

  it('should handle axios network error', async () => {
    const error = new Error('Network error') as any;
    error.isAxiosError = true;
    error.request = {};
    error.code = 'ECONNREFUSED';
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('Network Error');
    expect((result.content[0] as any).text).toContain('ECONNREFUSED');
    expect(result.isError).toBe(true);
  });

  it('should handle non-axios error', async () => {
    mockAxios.mockRejectedValue(new Error('Something broke'));

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('Something broke');
    expect(result.isError).toBe(true);
  });

  it('should return error for unresolved path parameters', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: {},
      data: {},
    });

    const tool = makeTool({
      pathTemplate: '/templates/{templateId}',
      inputSchema: { type: 'object', properties: { templateId: { type: 'number' } } },
      executionParameters: [{ name: 'templateId', in: 'path' }],
    });

    // Don't provide templateId — path param stays unresolved
    const result = await executeApiTool('getTemplate', tool, {});

    expect((result.content[0] as any).text).toContain('Failed to resolve path parameters');
    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('should handle numeric response data', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'text/plain' },
      data: 12345,
    });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('12345');
  });

  // --- Additional coverage tests ---

  it('should return validation error for invalid arguments (ZodError path)', async () => {
    const tool = makeTool({
      inputSchema: {
        type: 'object',
        properties: {
          count: { type: 'number' },
        },
      },
    });

    // Pass a string where number is expected — Zod should reject
    const result = await executeApiTool('testTool', tool, { count: 'not-a-number' });

    expect((result.content[0] as any).text).toContain('Invalid arguments');
    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('should handle non-Error thrown during unexpected errors', async () => {
    mockAxios.mockRejectedValue('a plain string error');

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('Unexpected error');
    expect((result.content[0] as any).text).toContain('a plain string error');
    expect(result.isError).toBe(true);
  });

  it('should handle axios error with JSON response data', async () => {
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = {
      status: 422,
      statusText: 'Unprocessable Entity',
      data: { error: 'validation_failed', message: 'Invalid template ID' },
    };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('422');
    expect((result.content[0] as any).text).toContain('validation_failed');
    expect(result.isError).toBe(true);
  });

  it('should handle axios error with no response body', async () => {
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = {
      status: 500,
      statusText: 'Internal Server Error',
      data: null,
    };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('500');
    expect((result.content[0] as any).text).toContain('No response body');
    expect(result.isError).toBe(true);
  });

  it('should handle axios request setup error (no response, no request)', async () => {
    const error = new Error('Invalid URL') as any;
    error.isAxiosError = true;
    // No .response and no .request — this is a setup error
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('Request Setup Error');
    expect((result.content[0] as any).text).toContain('Invalid URL');
    expect(result.isError).toBe(true);
  });

  /** A client fixes its call from the API's own message, so the field errors must reach it. */
  it('returns a validation error that lists several fields whole', async () => {
    const fields = ['width', 'height', 'top', 'left', 'fontSize'].map((name, index) => `pages.0.components.${index}.${name}`);
    const body = {
      message: `The ${fields[0]} field is required. (and ${fields.length - 1} more errors)`,
      errors: Object.fromEntries(fields.map(field => [field, [`The ${field} field is required.`]])),
    };
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = { status: 422, statusText: 'Unprocessable Entity', data: Buffer.from(JSON.stringify(body)) };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect(JSON.stringify(body).length).toBeGreaterThan(200);
    expect((result.content[0] as any).text).toBe(`API Error: Status 422 (Unprocessable Entity). Response: ${JSON.stringify(body)}`);
    expect(result.isError).toBe(true);
  });

  it('cuts an error body longer than 2000 characters', async () => {
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = {
      status: 400,
      statusText: 'Bad Request',
      data: 'x'.repeat(2001),
    };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toBe(`API Error: Status 400 (Bad Request). Response: ${'x'.repeat(2000)}...`);
    expect(result.isError).toBe(true);
  });

  it('returns an error body of exactly 2000 characters whole, with no mark that it was cut', async () => {
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = { status: 400, statusText: 'Bad Request', data: 'x'.repeat(2000) };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toBe(`API Error: Status 400 (Bad Request). Response: ${'x'.repeat(2000)}`);
  });

  /** The server's own logs never hold tool results, which can carry customer data, so they keep the short excerpt. */
  it('logs only the first 200 characters of an error body, while the client gets up to 2000', async () => {
    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = { status: 422, statusText: 'Unprocessable Entity', data: 'y'.repeat(2001) };
    mockAxios.mockRejectedValue(error);

    try {
      const result = await executeApiTool('testTool', makeTool(), {});
      const logged = errorLog.mock.calls.map(call => call.join(' ')).join('\n');

      expect((result.content[0] as any).text).toBe(`API Error: Status 422 (Unprocessable Entity). Response: ${'y'.repeat(2000)}...`);
      expect(logged).toContain(`API Error: Status 422 (Unprocessable Entity). Response: ${'y'.repeat(200)}...`);
      expect(logged).not.toContain('y'.repeat(201));
    } finally {
      errorLog.mockRestore();
    }
  });

  it('should handle axios network error without error code', async () => {
    const error = new Error('Network error') as any;
    error.isAxiosError = true;
    error.request = {};
    // No error.code
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('Network Error');
    expect(result.isError).toBe(true);
  });

  it('should handle null/invalid inputSchema gracefully', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: { ok: true },
    });

    const tool = makeTool({ inputSchema: null as any });
    const result = await executeApiTool('testTool', tool, {});

    // Should fall back to passthrough schema and succeed
    expect(result.content[0] as any).toMatchObject({
      type: 'text',
      text: expect.stringContaining('200'),
    });
  });

  it('should skip null/undefined parameter values', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: {},
    });

    const tool = makeTool({
      inputSchema: {
        type: 'object',
        properties: {
          page: { type: 'number' },
          filter: { type: 'string' },
        },
      },
      executionParameters: [
        { name: 'page', in: 'query' },
        { name: 'filter', in: 'query' },
      ],
    });

    await executeApiTool('testTool', tool, { page: 1 });

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.params).toEqual({ page: 1 });
    expect(config.params.filter).toBeUndefined();
  });

  it('should handle JSON stringify error for response data', async () => {
    // Create circular reference that JSON.stringify can't handle
    const circular: any = { a: 1 };
    circular.self = circular;

    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: circular,
    });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('Stringify Error');
  });

  it('should handle axios error with un-serializable JSON response data', async () => {
    const circular: any = { a: 1 };
    circular.self = circular;

    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = {
      status: 500,
      statusText: 'Internal Server Error',
      data: circular,
    };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('500');
    expect((result.content[0] as any).text).toContain('Could not serialize data');
    expect(result.isError).toBe(true);
  });

  it('should handle axios error without statusText', async () => {
    const error = new Error('Request failed') as any;
    error.isAxiosError = true;
    error.response = {
      status: 503,
      statusText: '',
      data: 'Service Unavailable',
    };
    mockAxios.mockRejectedValue(error);

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content[0] as any).text).toContain('503');
    expect((result.content[0] as any).text).toContain('Status text not available');
    expect(result.isError).toBe(true);
  });

  it('should not include request body when requestBody arg is undefined', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/json' },
      data: {},
    });

    const tool = makeTool({
      method: 'post',
      requestBodyContentType: 'application/json',
    });

    await executeApiTool('testTool', tool, {});

    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.data).toBeUndefined();
  });
});

/**
 * Clients see each nullable field with a single type, but arguments are validated against
 * the tool definition itself, so null is still accepted where the API allows it.
 */
describe('executeApiTool with nullable fields', () => {
  it('accepts null for the nullable fields of create_template', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: { response: {} } });
    const requestBody = {
      name: 'Labels',
      layout: { format: 'A4', orientation: 'portrait', margins: { top: 1, right: 1, bottom: 1, left: 1 }, repeatLayout: null },
      pages: [{ layout: null, backgroundImage: null }],
    };

    const result = await executeApiTool('create_template', toolDefinitionMap.get('create_template')!, { requestBody });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledTimes(1);
    expect((mockAxios.mock.calls[0][0] as any).data).toMatchObject(requestBody);
  });
});

/**
 * A form action is an object with one key, and validation used to keep only the keys of the first
 * action shape, so every action but storing the document reached the API empty.
 */
describe('executeApiTool with form actions', () => {
  const actions = [
    { store_document: true },
    { download_document: true },
    { sign_document: true },
    { send_document: { url: 'https://hooks.example.test/form', headers: [{ name: 'Authorization', value: 'Bearer abc' }] } },
  ];

  it.each(['create_form', 'update_form'])('sends every action of %s as given', async (toolName) => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: { response: {} } });
    const fields = [{ label: 'Name', name: 'name', type: 'text', required: true }];
    const args = { ...(toolName === 'update_form' ? { formId: 7 } : {}), requestBody: { name: 'Contact', template_id: 57782, actions, fields } };

    const result = await executeApiTool(toolName, toolDefinitionMap.get(toolName)!, args);

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data.actions).toEqual(actions);
  });
});

/**
 * Validation used to fill in every schema default the client left out, so update_template overwrote a
 * stored fontSubsetting true with false, and document metadata got the author "Organization name".
 */
describe('executeApiTool with schema defaults', () => {
  const ok = { status: 200, headers: { 'content-type': 'application/json' }, data: { response: {} } };

  const tool = makeTool({
    method: 'post',
    requestBodyContentType: 'application/json',
    inputSchema: {
      type: 'object',
      properties: {
        requestBody: {
          type: 'object',
          properties: {
            output: { type: 'string', enum: ['base64', 'url'], default: 'base64' },
            metadata: { type: 'object', properties: { author: { type: 'string', default: 'Organization name' } } },
            default: { type: 'string', description: 'A field that happens to be named default' },
          },
        },
      },
    },
  });

  it('sends update_template only the fields the client gave', async () => {
    mockAxios.mockResolvedValue(ok);

    await executeApiTool('update_template', toolDefinitionMap.get('update_template')!, {
      templateId: 42,
      requestBody: { name: 'Invoice' },
    });

    expect((mockAxios.mock.calls[0][0] as any).data).toEqual({ name: 'Invoice' });
  });

  /**
   * An update replaces only the fields it sends, so changing one setting needs no name: the stored
   * one is kept. Validation refused it before it reached the API (PGA-4225).
   */
  it('sends update_template a setting on its own, without the name', async () => {
    mockAxios.mockResolvedValue(ok);

    const result = await executeApiTool('update_template', toolDefinitionMap.get('update_template')!, {
      templateId: 42,
      requestBody: { fontSubsetting: false },
    });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data).toEqual({ fontSubsetting: false });
  });

  it('still needs a name to create a template', async () => {
    const result = await executeApiTool('create_template', toolDefinitionMap.get('create_template')!, {
      requestBody: { fontSubsetting: false },
    });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('leaves out a default nested in an object', async () => {
    mockAxios.mockResolvedValue(ok);

    await executeApiTool('convert', tool, { requestBody: { metadata: {} } });

    expect((mockAxios.mock.calls[0][0] as any).data).toEqual({ metadata: {} });
  });

  it('still checks a field that has a default', async () => {
    const result = await executeApiTool('convert', tool, { requestBody: { output: 'pdf' } });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('still checks a property named default', async () => {
    mockAxios.mockResolvedValue(ok);

    const rejected = await executeApiTool('convert', tool, { requestBody: { default: 5 } });
    await executeApiTool('convert', tool, { requestBody: { default: 'kept' } });

    expect(rejected.isError).toBe(true);
    expect((mockAxios.mock.calls[0][0] as any).data).toEqual({ default: 'kept' });
  });

  it('keeps the defaults in the schema the client is shown', async () => {
    mockAxios.mockResolvedValue(ok);

    await executeApiTool('convert', tool, { requestBody: {} });

    expect((tool.inputSchema as any).properties.requestBody.properties.output.default).toBe('base64');
  });
});

describe('a tool that answers with images', () => {
  const tool = makeTool({ imageResponse: true });
  const pagesZip = () => readFileSync(resolve(process.cwd(), 'src/__tests__/fixtures/pdf-services-pages.zip'));

  it('shows a PNG as an image', async () => {
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from('page one')]);
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'image/png' }, data: toArrayBuffer(png) });

    const result = await executeApiTool('testTool', tool, {});

    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      { type: 'text', text: 'API Response (Status: 200): 1 image' },
      { type: 'image', data: png.toString('base64'), mimeType: 'image/png' },
    ]);
  });

  it('shows every image of a zip, in order', async () => {
    const zip = pagesZip();
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/zip' }, data: toArrayBuffer(zip) });

    const result = await executeApiTool('testTool', tool, {});

    const [first, second] = readZip(zip);
    expect(result.isError).toBeFalsy();
    expect(result.content).toEqual([
      { type: 'text', text: 'API Response (Status: 200): 2 images' },
      { type: 'image', data: first.data.toString('base64'), mimeType: 'image/png' },
      { type: 'image', data: second.data.toString('base64'), mimeType: 'image/png' },
    ]);
  });

  it('leaves out what in a zip is not an image', async () => {
    const zip = zipOf({ 'page_001.png': Buffer.from('page'), 'notes.txt': Buffer.from('not a page') });
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/zip' }, data: toArrayBuffer(zip) });

    const result = await executeApiTool('testTool', tool, {});

    expect(result.content).toEqual([
      { type: 'text', text: 'API Response (Status: 200): 1 image' },
      { type: 'image', data: Buffer.from('page').toString('base64'), mimeType: 'image/png' },
    ]);
  });

  it('says so when the zip cannot be read', async () => {
    mockAxios.mockResolvedValue({
      status: 200,
      headers: { 'content-type': 'application/zip' },
      data: toArrayBuffer(Buffer.from('not a zip')),
    });

    const result = await executeApiTool('testTool', tool, {});

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([{
      type: 'text',
      text: 'The API answered with a zip that could not be read: The data is not a zip archive.',
    }]);
  });

  it('still answers JSON as text', async () => {
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'application/json' }, data: jsonBytes({ ok: true }) });

    const result = await executeApiTool('testTool', tool, {});

    expect(result.content).toEqual([{ type: 'text', text: 'API Response (Status: 200):\n{"ok":true}' }]);
  });

  it('keeps an image an embedded file for a tool that does not answer with images', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    mockAxios.mockResolvedValue({ status: 200, headers: { 'content-type': 'image/png' }, data: toArrayBuffer(png) });

    const result = await executeApiTool('testTool', makeTool(), {});

    expect((result.content as any[]).map(item => item.type)).toEqual(['text', 'resource']);
  });
});

describe('a tool that prepares its request body', () => {
  const ok = { status: 200, headers: { 'content-type': 'application/json' }, data: jsonBytes({ ok: true }) };

  function preparingTool(prepareRequestBody: (body: Record<string, any>) => Record<string, any>) {
    return makeTool({
      method: 'post',
      requestBodyContentType: 'application/json',
      inputSchema: {
        type: 'object',
        properties: { requestBody: { type: 'object', properties: { pages: { type: 'string' } } } },
      },
      prepareRequestBody,
    });
  }

  it('sends the body the tool completed', async () => {
    mockAxios.mockResolvedValue(ok);

    await executeApiTool('testTool', preparingTool(body => ({ ...body, output: 'file' })), { requestBody: { pages: '1' } });

    expect((mockAxios.mock.calls[0][0] as any).data).toEqual({ pages: '1', output: 'file' });
  });

  it('refuses the call the tool refuses, before fetching a credential or reaching the API', async () => {
    const auth = upstreamAuth('token');
    const tool = preparingTool(() => {
      throw new InvalidArgumentsError('pages covers 4 pages; at most 3 are shown.');
    });

    const result = await executeApiTool('testTool', tool, { requestBody: { pages: '1-4' } }, auth);

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([{
      type: 'text',
      text: "Invalid arguments for tool 'testTool': pages covers 4 pages; at most 3 are shown.",
    }]);
    expect(mockAxios).not.toHaveBeenCalled();
    expect(auth.getToken).not.toHaveBeenCalled();
  });

  it('reports any other failure of the tool as a tool error', async () => {
    const tool = preparingTool(() => {
      throw new Error('the tool broke');
    });

    const result = await executeApiTool('testTool', tool, { requestBody: { pages: '1' } });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([{ type: 'text', text: 'the tool broke' }]);
    expect(mockAxios).not.toHaveBeenCalled();
  });
});

/** A zip of stored entries, laid out the plain way. */
function zipOf(files: Record<string, Buffer>): Buffer {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;

  for (const [fileName, data] of Object.entries(files)) {
    const name = Buffer.from(fileName);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt32LE(crc32(data), 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);

    parts.push(local, name, data);
    directory.push(central, name);
    offset += local.length + name.length + data.length;
  }

  const centralDirectory = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(directory.length / 2, 8);
  end.writeUInt16LE(directory.length / 2, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...parts, centralDirectory, end]);
}


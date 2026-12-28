import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import { createRequire } from 'node:module';

const mockAxios = jest.fn() as jest.Mock<any>;
jest.unstable_mockModule('axios', () => ({
  default: Object.assign(mockAxios, { isAxiosError: (e: any) => !!e?.isAxiosError }),
  __esModule: true,
}));

const { executeApiTool } = await import('../execute.js');
/** The real client, to see the query string it would send for a request the test captured. */
const realAxios = createRequire(import.meta.url)('axios');
const { catalogue } = await import('../catalogue.js');

const ok = { status: 200, headers: { 'content-type': 'application/json' }, data: Buffer.from('{"response":{}}') };
const SCHEMA_FAILURE = 'Failed to generate/evaluate Zod schema';

let output: string[] = [];

beforeEach(() => {
  output = [];
  mockAxios.mockResolvedValue(ok);
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    output.push(args.map(String).join(' '));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  mockAxios.mockReset();
});

function run(tool: string, args: Record<string, unknown>) {
  return executeApiTool(tool, catalogue.get(tool)!, args, undefined);
}

const textOf = (result: { content: unknown[] }) => (result.content[0] as { text: string }).text;

/** A tool whose one argument, code, has the schema given. */
const toolWith = (code: Record<string, unknown>) => ({
  name: 'testTool',
  description: 'test',
  inputSchema: { type: 'object', properties: { code } },
  method: 'get',
  pathTemplate: '/test',
  executionParameters: [],
  requestBodyContentType: undefined,
});

describe('tool argument schemas', () => {
  it.each([...catalogue.keys()])('builds the argument schema of %s', async (tool) => {
    await run(tool, {});

    expect(output.filter(line => line.includes(SCHEMA_FAILURE))).toEqual([]);
  });

  /**
   * A body that is one of several shapes (a file by URL or as base64) is where the schema used to
   * fail to build, which let any arguments through to the API.
   */
  it('refuses a wrong argument type in a body that is one of several shapes', async () => {
    const result = await run('encrypt_document', { requestBody: { file_url: 42, owner_password: 'secret' } });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain("Invalid arguments for tool 'encrypt_document'");
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([
    [{ file_url: 'https://example.test/a.pdf', owner_password: 'secret' }],
    [{ file_base64: 'JVBERi0=', owner_password: 'secret' }],
  ])('accepts each of the shapes: %o', async (requestBody) => {
    const result = await run('encrypt_document', { requestBody });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining(requestBody) }));
  });

  it.each([
    ['generate_document', { requestBody: { template: { id: 58057, data: { name: 'Alex' } }, format: 'pdf', output: 'url' } }],
    ['generate_document', { requestBody: { template: { id: 58057, data: [{ name: 'Alex' }, { name: 'Sam' }] }, output: 'url' } }],
    ['open_editor', { templateId: 58057, requestBody: { data: { name: 'Alex' } } }],
    ['open_editor', { templateId: 58057, requestBody: { data: [{ name: 'Alex' }] } }],
    ['convert_url_to_pdf', { requestBody: { url: 'https://example.test/report', wait_for_css: '#report-ready', wait_timeout: 10, on_wait_timeout: 'print' } }],
    ['create_form', { requestBody: {
      name: 'Order',
      actions: [{ store_document: true }],
      fields: [{ label: 'Size', name: 'size', type: 'select', required: true, default: 'Medium', subRows: [{ options: 'Small,Medium,Large' }] }],
    } }],
    ['get_forms', { search: 'Certificate', order_by: 'name', order_direction: 'asc' }],
  ])('lets a usual %s call through', async (tool, args) => {
    const result = await run(tool, args);

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledTimes(1);
  });

  const margins = { top: 1, right: 1, bottom: 1, left: 1 };

  it.each([
    ['A3', { format: 'A3', orientation: 'landscape', margins }],
    ['a custom size', { format: 'custom', width: 10, height: 15, orientation: 'portrait', margins }],
  ])('lets a template layout in %s through', async (_, layout) => {
    const result = await run('create_template', { requestBody: { name: 'Poster', layout } });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledTimes(1);
  });

  it('refuses a template layout without the margins the API requires', async () => {
    const result = await run('validate_template', { requestBody: { name: 'Poster', layout: { format: 'A4', orientation: 'portrait' } } });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('requestBody.layout.margins');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each(['create_template', 'update_template', 'validate_template'])('lets %s give a page a background colour', async (tool) => {
    const result = await run(tool, { templateId: 1, requestBody: { name: 'Flyer', pages: [{ components: [], backgroundColor: '#336699' }] } });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data.pages[0].backgroundColor).toBe('#336699');
  });

  it.each(['#33669980', '#3698', 'rgb(51, 102, 153)', 'rgba(51, 102, 153, 0.5)'])(
    'lets a page background colour carry an alpha, as %s',
    async (color) => {
      const result = await run('create_template', { requestBody: { name: 'Flyer', pages: [{ components: [], backgroundColor: color }] } });

      expect(result.isError).toBeFalsy();
      expect((mockAxios.mock.calls[0][0] as any).data.pages[0].backgroundColor).toBe(color);
    }
  );

  it.each(['#12345', 'rgba(51, 102)'])('refuses %s as a page background colour', async (color) => {
    const result = await run('create_template', { requestBody: { name: 'Flyer', pages: [{ components: [], backgroundColor: color }] } });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('refuses a page background colour that is not hex', async () => {
    const result = await run('create_template', { requestBody: { name: 'Flyer', pages: [{ components: [], backgroundColor: 'red' }] } });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('requestBody.pages.0.backgroundColor');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each(['create_template', 'update_template', 'validate_template'])('lets %s say how a page background image fits the page', async (tool) => {
    const result = await run(tool, { templateId: 1, requestBody: { name: 'Flyer', pages: [{ components: [], backgroundImage: 'https://example.com/bg.svg', backgroundImageFit: 'contain' }] } });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data.pages[0].backgroundImageFit).toBe('contain');
  });

  // get_template answers null for a page with no fit, and a client sends the page back as it got it.
  it.each(['create_template', 'update_template', 'validate_template'])('lets %s send a page background image fit of null', async (tool) => {
    const result = await run(tool, { templateId: 1, requestBody: { name: 'Flyer', pages: [{ components: [], backgroundImage: 'https://example.com/bg.svg', backgroundImageFit: null }] } });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data.pages[0].backgroundImageFit).toBeNull();
  });

  it.each(['create_template', 'update_template', 'validate_template'])('refuses a page background image fit in %s that is not one of the three', async (tool) => {
    const result = await run(tool, { templateId: 1, requestBody: { name: 'Flyer', pages: [{ components: [], backgroundImageFit: 'tile' }] } });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('requestBody.pages.0.backgroundImageFit');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([['Japanese', 'ja'], ['Portuguese', 'pt']])('lets open_editor open the editor in %s', async (_, language) => {
    const result = await run('open_editor', { templateId: 58057, requestBody: { data: { name: 'Alex' }, language } });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data.language).toBe(language);
  });

  it('refuses an editor language the editor does not have', async () => {
    const result = await run('open_editor', { templateId: 58057, requestBody: { data: { name: 'Alex' }, language: 'xx' } });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('requestBody.language');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('sends a URL to PDF conversion with only the URL, for the API to fill in its defaults', async () => {
    const result = await run('convert_url_to_pdf', { requestBody: { url: 'https://example.test/report' } });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data).toEqual({ url: 'https://example.test/report' });
  });

  it.each([
    ['generate_document_async', { template: { id: 58057, data: {} } }],
    ['generate_document_batch_async', { template: [{ id: 58057, data: {} }] }],
  ])('refuses %s without the callback the API requires', async (tool, requestBody) => {
    const result = await run(tool, { requestBody });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('requestBody.callback');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([
    ['get_templates', { search: 'Invoice', order_by: 'name', order_direction: 'asc' }],
    ['get_workspaces', { search: 'demo', order_by: 'identifier', order_direction: 'asc', activated: 1 }],
    ['get_documents', { search: 'Invoice', format: 'pdf' }],
  ])('sends the search, sort and filters of %s to the API', async (tool, args) => {
    const result = await run(tool, args);

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).params).toEqual(args);
  });

  it.each([
    ['a public template id', { template: { id: 'ff3b3a3b9e8e', data: {} } }],
    ['data from a URL', { template: { id: 58057, data: 'https://example.test/data.json' } }],
    ['attachments, print and empty labels', {
      template: { id: 58057, data: {} },
      attachments: [{ name: 'invoice.xml', content: 'PD94bWw+' }],
      print: true,
      empty_labels: 2,
    }],
  ])('lets generate_document send %s', async (_, requestBody) => {
    const result = await run('generate_document', { requestBody });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data).toEqual(requestBody);
  });

  it.each(['xlsx', 'zip'])('refuses the deprecated %s format before it reaches the API', async (format) => {
    const result = await run('generate_document', { requestBody: { template: { id: 58057, data: {} }, format } });

    expect(result.isError).toBe(true);
    expect((result.content[0] as { text: string }).text).toContain('requestBody.format');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each(['url', 'viewer'])('lets make_accessible answer with a %s', async (output) => {
    const result = await run('make_accessible', { requestBody: { file_url: 'https://example.test/a.pdf', output, options: ['add_tags'] } });

    expect(result.isError).toBeFalsy();
  });

  it('refuses a make_accessible option the API does not have', async () => {
    const result = await run('make_accessible', { requestBody: { file_url: 'https://example.test/a.pdf', options: ['make_it_nice'] } });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  describe('signing', () => {
    const file_url = 'https://example.test/a.pdf';
    const image_url = 'https://example.test/signature.png';
    const location = { page: 1, left: 2.5, bottom: 3, width: 4 };

    it.each([
      ['an invisible signature', { file_url }],
      ['no signer and no signature, both sent as null', { file_url, signer: null, signature: null }],
      ['a signer', { file_url, signer: { first_name: 'Jane', last_name: 'Doe', email: 'jane@example.com', signature_id: 'Signature1' } }],
      ['a visible signature from an image URL', { file_url, signature: { image_url, location } }],
      ['a visible signature from a base64 image, on a base64 PDF', { file_base64: 'JVBERi0=', signature: { image_base64: 'iVBORw0=', location }, output: 'file' }],
    ])('lets sign_document sign with %s', async (_, requestBody) => {
      const result = await run('sign_document', { requestBody });

      expect(result.isError).toBeFalsy();
      expect(mockAxios).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['a link as its output, which signing does not give', { file_url, output: 'url' }],
      ['a visible signature without a location', { file_url, signature: { image_url } }],
      ['a signature box with no width', { file_url, signature: { image_url, location: { ...location, width: 0 } } }],
      ['a signature field name with a period', { file_url, signer: { signature_id: 'Signature.1' } }],
      ['no PDF', { signer: { first_name: 'Jane' } }],
    ])('refuses %s for sign_document before it reaches the API', async (_, requestBody) => {
      const result = await run('sign_document', { requestBody });

      expect(result.isError).toBe(true);
      expect(mockAxios).not.toHaveBeenCalled();
    });

    it.each([
      ['a URL', { file_url }],
      ['base64', { file_base64: 'JVBERi0=' }],
    ])('lets validate_pdf_signatures check a PDF from %s', async (_, requestBody) => {
      const result = await run('validate_pdf_signatures', { requestBody });

      expect(result.isError).toBeFalsy();
      expect(mockAxios).toHaveBeenCalledTimes(1);
    });

    it('refuses validate_pdf_signatures without a PDF before it reaches the API', async () => {
      const result = await run('validate_pdf_signatures', { requestBody: {} });

      expect(result.isError).toBe(true);
      expect(mockAxios).not.toHaveBeenCalled();
    });

    it.each([null, 'draw', 'draw-simple-electronic-signature'])('lets generate_viewer_url prefill the signature type %s', async (signature_type) => {
      const result = await run('generate_viewer_url', { publicId: 'abc123', requestBody: { output: 'viewer', prefill: { signature_type } } });

      expect(result.isError).toBeFalsy();
    });

    it('refuses a prefill signature type the API does not have', async () => {
      const result = await run('generate_viewer_url', { publicId: 'abc123', requestBody: { prefill: { signature_type: 'wet-ink' } } });

      expect(result.isError).toBe(true);
      expect(mockAxios).not.toHaveBeenCalled();
    });
  });

  it('lets create_einvoice make an XRechnung', async () => {
    const result = await run('create_einvoice', { requestBody: { type: 'XRECHNUNG-UBL', data: {} } });

    expect((result.content[0] as { text: string }).text).not.toContain('requestBody.type');
  });

  const generate = [
    ['generate_document', { template: { id: 58057, data: {} } }],
    ['generate_document_async', { template: { id: 58057, data: {} }, callback: { url: 'https://example.test/callback' } }],
    ['generate_document_batch', { template: [{ id: 58057, data: {} }] }],
    ['generate_document_batch_async', { template: [{ id: 58057, data: {} }], callback: { url: 'https://example.test/callback' } }],
  ] as const;

  it.each(generate)('sends %s how a PDF viewer opens the document', async (tool, requestBody) => {
    const display_mode = { layout: 'TwoColumnLeft', mode: 'UseThumbs', zoom: 'real' };

    const result = await run(tool, { requestBody: { ...requestBody, display_mode } });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data.display_mode).toEqual(display_mode);
  });

  it.each(generate)('refuses a page layout a PDF viewer does not have for %s before it reaches the API', async (tool, requestBody) => {
    const result = await run(tool, { requestBody: { ...requestBody, display_mode: { layout: 'ThreeColumns' } } });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each(generate)('sends %s a null display mode as null, as the API takes it', async (tool, requestBody) => {
    const result = await run(tool, { requestBody: { ...requestBody, display_mode: null } });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).data.display_mode).toBeNull();
  });

  it('says a required body that is one of several shapes is required, when none is sent', async () => {
    const result = await run('add_watermark', {});

    expect((result.content[0] as { text: string }).text).toContain('requestBody (invalid_type): Required');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([
    [{ zoom: 'fit' }, 'requestBody.display_mode.zoom', "'fullpage' | 'fullwidth' | 'real' | 'default'"],
    [{ layout: 'ThreeColumns' }, 'requestBody.display_mode.layout', "'SinglePage' | 'OneColumn' | 'TwoColumnLeft' | 'TwoColumnRight'"],
    ['fullwidth', 'requestBody.display_mode', 'Expected object or null, received string'],
  ])('names the field and what a PDF viewer takes when %j is not one of them', async (display_mode, field, allowed) => {
    const result = await run('generate_document', { requestBody: { template: { id: 58057, data: {} }, display_mode } });

    const text = (result.content[0] as { text: string }).text;
    expect(text).toContain(field);
    expect(text).toContain(allowed);
  });

  it.each([
    ['a zoom', { zoom: 'fit' }],
    ['an opening panel', { mode: 'UseAttachments' }],
    ['a setting', { Layout: 'OneColumn' }],
  ])('refuses %s a PDF viewer does not have before it reaches the API', async (_, display_mode) => {
    const result = await run('generate_document', { requestBody: { template: { id: 58057, data: {} }, display_mode } });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([
    ['a template name longer than 120 characters', 'create_template', { name: 'x'.repeat(121) }],
    ['a callback URL that is not https', 'generate_document_async', {
      template: { id: 58057, data: {} },
      callback: { url: 'http://example.test/callback' },
    }],
  ])('refuses %s before it reaches the API', async (_, tool, requestBody) => {
    const result = await run(tool, { requestBody });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([
    ['get_template', { templateId: 19375 }],
    ['get_template_version', { templateId: 19375, templateVersion: 3 }],
    ['get_template_library_item', { publicId: 'invoice' }],
  ])('lets %s ask the API to leave the embedded images out', async (tool, args) => {
    const result = await run(tool, { ...args, images: 'omit' });

    expect(result.isError).toBeFalsy();
    expect((mockAxios.mock.calls[0][0] as any).params).toEqual({ images: 'omit' });
  });

  it('measures texts', async () => {
    const requestBody = {
      unit: 'in',
      texts: [
        { text: 'Thank you for your order', width: 2.2, fontSize: 12 },
        { text: 'Invoice', width: 3, fontSize: 24, fontFamily: 'opensans', fontType: ['bold'], lineHeight: 1, letterSpacing: 2.5 },
        { text: 'Tight', width: 3, fontSize: 24, letterSpacing: -10 },
      ],
    };

    const result = await run('measure_text', { requestBody });

    expect(result.isError).toBeFalsy();
    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.method).toBe('POST');
    expect(config.url).toMatch(/\/templates\/measure-text$/);
    expect(config.data).toEqual(requestBody);
  });

  it.each([
    ['no text', { texts: [] }],
    ['more than 20 texts', { texts: Array.from({ length: 21 }, () => ({ text: 'Invoice', width: 3, fontSize: 12 })) }],
    ['a box with no width', { texts: [{ text: 'Invoice', width: 0, fontSize: 12 }] }],
    ['a line height of 0', { texts: [{ text: 'Invoice', width: 3, fontSize: 12, lineHeight: 0 }] }],
    ['a font size with a fraction', { texts: [{ text: 'Invoice', width: 3, fontSize: 12.5 }] }],
    ['a style that does not change the width', { texts: [{ text: 'Invoice', width: 3, fontSize: 12, fontType: ['underline'] }] }],
    ['a unit the API does not take', { unit: 'mm', texts: [{ text: 'Invoice', width: 3, fontSize: 12 }] }],
    ['a letter spacing tighter than -10 px', { texts: [{ text: 'Invoice', width: 3, fontSize: 12, letterSpacing: -10.5 }] }],
    ['a letter spacing wider than 100 px', { texts: [{ text: 'Invoice', width: 3, fontSize: 12, letterSpacing: 101 }] }],
    ['a letter spacing given as a CSS length', { texts: [{ text: 'Invoice', width: 3, fontSize: 12, letterSpacing: '2px' }] }],
  ])('refuses %s for measure_text before it reaches the API', async (_, requestBody) => {
    const result = await run('measure_text', { requestBody });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('opens several library templates in one call', async () => {
    const result = await run('get_template_library_items', { ids: ['invoice', 'quote'], images: 'omit' });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledTimes(1);
    const config = mockAxios.mock.calls[0][0] as any;
    expect(config.url).toMatch(/\/templates\/library\/items$/);
    expect(config.params).toEqual({ ids: ['invoice', 'quote'], images: 'omit' });
    expect(realAxios.getUri(config)).toBe(`${config.url}?ids%5B%5D=invoice&ids%5B%5D=quote&images=omit`);
  });

  it.each([
    ['no id', { ids: [] }],
    ['more than 5 ids', { ids: ['a', 'b', 'c', 'd', 'e', 'f'] }],
    ['the ids as one string', { ids: 'invoice,quote' }],
    ['an id given twice', { ids: ['invoice', 'invoice'] }],
    ['an images value the API does not take', { ids: ['invoice'], images: 'thumbnails' }],
  ])('refuses %s for get_template_library_items before it reaches the API', async (_, args) => {
    const result = await run('get_template_library_items', args);

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });
});

describe('string lengths', () => {
  /** One character, as the API counts it, and two UTF-16 code units. */
  const EMOJI = '\u{1F600}';
  const form = (fieldDefault: unknown) => ({
    requestBody: {
      name: 'Order',
      actions: [{ store_document: true }],
      fields: [{ label: 'Note', name: 'note', type: 'text', required: false, default: fieldDefault }],
    },
  });

  it('takes a name as long as the limit in characters, though twice as long in UTF-16 code units', async () => {
    const name = EMOJI.repeat(120);
    const result = await run('create_template', { requestBody: { name } });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ name }) }));
  });

  it('refuses a name a character longer than the limit, naming it', async () => {
    const result = await run('create_template', { requestBody: { name: EMOJI.repeat(121) } });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('requestBody.name (too_big): String must contain at most 120 character(s)');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('refuses a name shorter than the limit, naming it', async () => {
    const result = await run('create_template', { requestBody: { name: '' } });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('requestBody.name (too_small): String must contain at least 1 character(s)');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('takes an owner password of 32 characters that are each two UTF-16 code units', async () => {
    const result = await run('encrypt_document', {
      requestBody: { file_url: 'https://example.com/document.pdf', owner_password: EMOJI.repeat(32) },
    });

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledTimes(1);
  });

  it('refuses an owner password of 33 characters', async () => {
    const result = await run('encrypt_document', {
      requestBody: { file_url: 'https://example.com/document.pdf', owner_password: EMOJI.repeat(33) },
    });

    expect(result.isError).toBe(true);
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([
    ['255 characters', EMOJI.repeat(255)],
    ['null', null],
  ])('takes a nullable field of up to its limit in characters, or null: %s', async (_label, value) => {
    const result = await run('create_form', form(value));

    expect(result.isError).toBeFalsy();
    expect(mockAxios).toHaveBeenCalledTimes(1);
  });

  it('refuses a nullable field longer than its limit, naming it', async () => {
    const result = await run('create_form', form(EMOJI.repeat(256)));

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('requestBody.fields.0.default (too_big): String must contain at most 255 character(s)');
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it.each([
    ['UBL', false],
    ['XYZ', true],
  ])('keeps the values an enum allows beside a length: %s refused is %s', async (code, refused) => {
    const result = await executeApiTool('testTool', toolWith({ type: 'string', enum: ['UBL', 'CII'], maxLength: 3 }) as any, { code }, undefined);

    expect(Boolean(result.isError)).toBe(refused);
  });

  it.each([
    [null, false],
    [EMOJI.repeat(2), false],
    [EMOJI.repeat(3), true],
  ])('keeps a nullable beside a length, counted in characters: %s refused is %s', async (code, refused) => {
    const result = await executeApiTool('testTool', toolWith({ type: 'string', nullable: true, maxLength: 2 }) as any, { code }, undefined);

    expect(Boolean(result.isError)).toBe(refused);
  });

  it.each([
    [EMOJI.repeat(2), false],
    [EMOJI.repeat(3), true],
  ])('counts in characters beside nullable: false: %s refused is %s', async (code, refused) => {
    const result = await executeApiTool('testTool', toolWith({ type: 'string', nullable: false, maxLength: 2 }) as any, { code }, undefined);

    expect(Boolean(result.isError)).toBe(refused);
  });

  it('keeps a length that is not a whole number, rather than dropping it', async () => {
    const result = await executeApiTool('testTool', toolWith({ type: 'string', maxLength: 2.5 }) as any, { code: 'abcd' }, undefined);

    expect(result.isError).toBe(true);
  });

  it('counts a value as sent, the whitespace around it included, as its format is checked', async () => {
    const result = await run('create_template', { requestBody: { name: ` ${EMOJI.repeat(120)}` } });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('requestBody.name (too_big): String must contain at most 120 character(s)');
  });

  it('leaves a string with a keyword it does not know to the library, keeping its message', async () => {
    const result = await executeApiTool('testTool', toolWith({ type: 'string', maxLength: 2, errorMessage: { maxLength: 'Too long' } }) as any, { code: 'abc' }, undefined);

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('code (too_big): Too long');
  });

  it('leaves a string the library transforms to the library, rather than counting what it parsed', async () => {
    const result = await executeApiTool('testTool', toolWith({ type: 'string', maxLength: 3, contentMediaType: 'application/json' }) as any, { code: '5' }, undefined);

    expect(result.isError).toBeFalsy();
  });

  it('refuses a value of another type before counting it', async () => {
    const result = await run('create_template', { requestBody: { name: 120 } });

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('requestBody.name (invalid_type): Expected string, received number');
  });
});

describe('the limit of wrong values in a call', () => {
  const LIMIT = 50_000;

  const check = (items: Record<string, unknown>, code: unknown[]) =>
    executeApiTool('testTool', toolWith({ type: 'array', items }) as any, { code }, undefined);

  it.each([
    ['of another type', { type: 'string' }, 0],
    ['outside an enum', { type: 'string', enum: ['a', 'b'] }, 'c'],
    ['too long, which is counted in characters here', { type: 'string', maxLength: 2 }, 'abc'],
    ['no option of a union takes', { anyOf: [{ type: 'string' }, { type: 'object' }] }, 0],
  ])('stops checking a list of items %s', async (_case, items, wrong) => {
    const result = await check(items, Array(LIMIT + 1).fill(wrong));

    expect(result.isError).toBe(true);
    expect(textOf(result)).toBe("Invalid arguments for tool 'testTool': more than 50000 values are not what the tool takes");
    expect(mockAxios).not.toHaveBeenCalled();
  });

  it('names every wrong value up to the limit', async () => {
    const result = await check({ type: 'string' }, Array(LIMIT).fill(0));

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('code.0 (invalid_type): Expected string, received number');
    expect(textOf(result)).toContain(`code.${LIMIT - 1} (invalid_type): Expected string, received number`);
  });

  it('counts each call on its own', async () => {
    const overHalf = Array(LIMIT / 2 + 1).fill(0);
    await check({ type: 'string' }, overHalf);

    expect(textOf(await check({ type: 'string' }, overHalf))).toContain('code.0 (invalid_type)');
  });

  it('takes a list of that many right values', async () => {
    const result = await check({ type: 'string' }, Array(LIMIT * 2).fill('a'));

    expect(result.isError).toBeFalsy();
  });

  it('takes a large valid batch, whose unions discard options', async () => {
    const template = { id: 1, data: [{ a: 1 }] };
    const result = await run('generate_document_batch', { requestBody: { template: Array(10_000).fill(template) } });

    expect(result.isError).toBeFalsy();
  });
});

import { describe, it, expect } from '@jest/globals';
import {
  CATEGORIES,
  estimateTokens,
  callLevel,
  operations,
  searchOperations,
  type Operation,
} from '../operations.js';
import { catalogue } from '../catalogue.js';

const operation = (id: string): Operation => {
  const found = operations.get(id);

  if (!found) {
    throw new Error(`No operation "${id}"`);
  }

  return found;
};

const ids = (found: Operation[]) => found.map(item => item.id);
const search = (...args: Parameters<typeof searchOperations>) => searchOperations(...args).found;

describe('the operation index', () => {
  it('has one operation for each catalogue entry, each with a category and a title', () => {
    expect([...operations.keys()]).toEqual([...catalogue.keys()]);

    for (const item of operations.values()) {
      expect(CATEGORIES).toContain(item.category);
      expect(item.title).not.toBe('');
      expect(item.definition).toBe(catalogue.get(item.id));
    }
  });

  it.each([
    ['get_templates', 'templates'],
    ['run_builder_tool', 'templates'],
    ['measure_text', 'templates'],
    ['preview_template', 'documents'],
    ['generate_document', 'documents'],
    ['delete_workspace', 'workspaces'],
    ['share_form', 'forms'],
    ['convert_html_to_pdf', 'pdf'],
    ['show_pdf_pages', 'pdf'],
    ['create_xrechnung_einvoice', 'einvoice'],
  ])('puts %s, which needs a scope, in its scope family: %s', (id, category) => {
    expect(operation(id).category).toBe(category);
  });

  it('keeps the status category for the health check alone', () => {
    expect(ids([...operations.values()].filter(item => item.category === 'status'))).toEqual(['get_status']);
  });

  it.each([
    ['get_status', 'status'],
    ['get_template_schema', 'templates'],
    ['get_template_library_items', 'templates'],
    ['get_form_schema', 'forms'],
    ['get_einvoice_schema', 'einvoice'],
  ])('puts %s, which needs no scope, in %s', (id, category) => {
    expect(operation(id).category).toBe(category);
  });

  it('takes the title and the level from the annotations: read-only, destructive, or neither', () => {
    expect(operation('get_templates')).toMatchObject({ title: 'List Templates', level: 'read' });
    expect(operation('preview_template')).toMatchObject({ title: 'Preview Template Pages', level: 'create' });
    expect(operation('generate_document')).toMatchObject({ title: 'Generate PDF Document', level: 'create' });
    expect(operation('update_template')).toMatchObject({ title: 'Update Template', level: 'update' });
    expect(operation('delete_template')).toMatchObject({ title: 'Delete Template', level: 'delete' });
    expect(operation('run_builder_tool').level).toBe('update');
  });

  /**
   * Each level has its own run tool, and only update_operation and delete_operation are hinted
   * destructive. An operation added to the catalogue has to be put at a level here, so one that
   * changes stored data cannot run unannounced through call_operation.
   */
  it.each([
    ['create', [
      'add_watermark', 'convert_html_to_pdf', 'convert_pdf_to_image', 'convert_url_to_pdf', 'copy_template',
      'create_einvoice', 'create_facturx_einvoice', 'create_form', 'create_template', 'create_workspace',
      'create_xrechnung_einvoice', 'decrypt_document', 'encrypt_document', 'extract_form_fields', 'fill_form_fields',
      'generate_document', 'generate_document_async', 'generate_document_batch', 'generate_document_batch_async',
      'generate_qr_code', 'generate_viewer_url', 'import_form', 'import_template', 'make_accessible', 'measure_text',
      'open_editor', 'open_form_builder', 'open_form_builder_for_existing_form', 'optimize_document', 'preview_template',
      'share_form', 'show_pdf_pages', 'sign_document', 'store_document', 'validate_pdf_signatures',
    ]],
    ['update', ['promote_template_version', 'run_builder_tool', 'update_form', 'update_template']],
    ['delete', ['delete_document', 'delete_form', 'delete_template', 'delete_template_version', 'delete_workspace']],
  ])('puts at the %s level exactly these operations', (level, ids) => {
    const atLevel = [...operations.values()].filter(item => item.level === level).map(item => item.id);

    expect(atLevel.sort()).toEqual([...ids].sort());
  });

  it('estimates tokens at four characters a token', () => {
    expect(estimateTokens({ a: 1 })).toBe(2);
    expect(estimateTokens({ type: 'object', properties: {} })).toBe(9);
  });
});

describe('what one call does', () => {
  it('is the operation\'s level, for an operation whose arguments do not decide it', () => {
    expect(callLevel(operation('get_template'), {})).toBe('read');
    expect(callLevel(operation('generate_document'), {})).toBe('create');
    expect(callLevel(operation('update_template'), {})).toBe('update');
    expect(callLevel(operation('delete_workspace'), {})).toBe('delete');
  });

  it.each([
    ['get_template_structure', 'read'],
    ['list_components', 'read'],
    ['validate_template', 'read'],
    ['add_component', 'update'],
    ['remove_page', 'update'],
    ['a_tool_added_later', 'update'],
    [undefined, 'update'],
    [42, 'update'],
  ])('is a read for a builder run of %s only when the builder tool only reads: %s', (tool, level) => {
    expect(callLevel(operation('run_builder_tool'), { template_id: 1, tool })).toBe(level);
  });

  /**
   * A builder tool that only reads lays the template out with the data it is sent, and the server
   * fetches the addresses in it, so with data it runs as a create (PGA-4443).
   */
  it.each([
    [{}, 'read'],
    [{ requestBody: null }, 'read'],
    [{ requestBody: {} }, 'read'],
    [{ requestBody: { data: null } }, 'read'],
    [{ requestBody: { data: {} } }, 'read'],
    [{ requestBody: { data: [] } }, 'read'],
    [{ requestBody: { data: { logo: 'http://169.254.169.254/latest' } } }, 'create'],
    [{ requestBody: { data: [{ name: 'Ann' }] } }, 'create'],
    [{ requestBody: { data: 'text' } }, 'create'],
    [{ requestBody: 'text' }, 'create'],
  ])('is a read for validate_template sent %j only when it sends no data: %s', (args, level) => {
    expect(callLevel(operation('run_builder_tool'), { template_id: 1, tool: 'validate_template', ...args })).toBe(level);
  });

  it('is an update for a builder tool that changes the template, with data or without', () => {
    expect(callLevel(operation('run_builder_tool'), { template_id: 1, tool: 'add_component', requestBody: { data: { a: 1 } } })).toBe('update');
  });

  it.each([
    [{ requestBody: { template: { id: 42 } } }, 'read'],
    [{ requestBody: { template: { id: 42, version_id: 7 }, pages: '1-2', resolution: 120 } }, 'read'],
    [{ requestBody: { template: { id: 42, version_id: null, data: {} } } }, 'read'],
    [{ requestBody: { template: { id: 42, data: [] } } }, 'read'],
    [{ requestBody: { template: { id: 42, data: { logo: 'http://example.test/a.png' } } } }, 'create'],
    [{ requestBody: { template: { definition: { pages: [] } } } }, 'create'],
    [{ requestBody: { template: { id: 42, definition: { pages: [] } } } }, 'create'],
    // Validation answers a wrong type on the tool the call was sent to (PGA-4511)
    [{ requestBody: { template: { id: '42' } } }, 'read'],
    [{ requestBody: { template: { id: 42.5, version_id: '7' } } }, 'read'],
    [{ requestBody: { template: { id: { url: 'http://example.test/a.json' } } } }, 'create'],
    [{ requestBody: { template: { id: 42, version_id: ['7'] } } }, 'create'],
    [{ requestBody: { template: { id: null } } }, 'create'],
    [{ requestBody: { template: {} } }, 'create'],
    [{ requestBody: { template: { id: 42 }, extra: 1 } }, 'create'],
    [{ requestBody: { template: { id: 42 } }, other: 1 }, 'create'],
    [{ requestBody: { template: { id: 42 }, pages: ['1'] } }, 'create'],
    [{}, 'create'],
  ])('is a read for preview_template sent %j only for a saved template as it is stored: %s', (args, level) => {
    expect(callLevel(operation('preview_template'), args)).toBe(level);
  });

  it.each([
    [{ requestBody: { texts: [{ text: 'Total: 42 EUR', width: 50 }], unit: 'mm' } }, 'read'],
    [{ requestBody: { texts: [{ text: 'a > b', width: 50, fontFamily: 'Open Sans' }] } }, 'read'],
    [{ requestBody: { texts: [{ text: '<b>Total</b>', width: 50 }] } }, 'create'],
    [{ requestBody: { texts: [{ text: 'Tom &amp; Jerry', width: 50 }] } }, 'create'],
    [{ requestBody: { texts: [{ text: 'x', width: 50, fontFamily: '<img src=x>' }] } }, 'create'],
    [{ requestBody: { texts: [{ text: 'x', width: 50, style: 'x' }] } }, 'create'],
    [{ requestBody: { texts: [{ text: '{name}: 50%', width: 50 }] } }, 'read'],
    [{ requestBody: { texts: [{ text: '{% \'\\x3cimg src=x\\x3e\' %}', width: 50 }] } }, 'create'],
    [{ requestBody: { texts: [{ text: 'Total {% 1 + 1 %}', width: 50 }] } }, 'create'],
    [{ requestBody: { texts: [{ text: 'x', width: 50, fontFamily: '{% f %}' }] } }, 'create'],
    [{ requestBody: { texts: 'plain' } }, 'create'],
    [{}, 'create'],
  ])('is a read for measure_text sent %j only for texts with no <, & or {%: %s', (args, level) => {
    expect(callLevel(operation('measure_text'), args)).toBe(level);
  });
});

describe('searchOperations', () => {
  it.each([
    ['watermark', 'add_watermark'],
    ['html pdf', 'convert_html_to_pdf'],
    ['delete template', 'delete_template'],
    ['list templates', 'get_templates'],
    ['generate pdf from template', 'generate_document'],
    ['async job', 'get_async_job_status'],
    ['xrechnung', 'create_xrechnung_einvoice'],
    ['qr code', 'generate_qr_code'],
    ['preview template', 'preview_template'],
    ['build template', 'get_builder_guide'],
    ['add component', 'run_builder_tool'],
    ['fonts', 'list_fonts'],
    ['share form', 'share_form'],
    ['sign a pdf', 'sign_document'],
    ['esign', 'sign_document'],
    ['pades', 'sign_document'],
    ['verify the signatures in a pdf', 'validate_pdf_signatures'],
    ['check status', 'get_status'],
    ['add signature', 'sign_document'],
    ['check pdf signature', 'validate_pdf_signatures'],
    ['check signature', 'validate_pdf_signatures'],
    ['signing url', 'generate_viewer_url'],
    ['form signing', 'create_form'],
    ['form for signing', 'create_form'],
    ['signing link', 'generate_viewer_url'],
    ['link to sign', 'generate_viewer_url'],
    ['credit note pdf', 'create_facturx_einvoice'],
    ['prefill signer', 'generate_viewer_url'],
    ['signer', 'sign_document'],
    ['pdf to png', 'show_pdf_pages'],
    ['pdf viewer', 'generate_viewer_url'],
    ['sign in viewer', 'generate_viewer_url'],
    ['pdf status', 'get_status'],
    ['pdf library', 'get_template_library'],
    ['check the status', 'get_status'],
    ['document signatures', 'get_document_signatures'],
    ['template versions', 'list_template_versions'],
    ['pdf to image', 'convert_pdf_to_image'],
    ['template schema', 'get_template_schema'],
    ['measure text', 'measure_text'],
    ['edit template in editor', 'open_editor'],
  ])('ranks "%s" first at %s', (query, expected) => {
    expect(search(query)[0]?.id).toBe(expected);
  });

  /**
   * Their descriptions name the Document Viewer, Document settings, a PNG's box, a status field, a
   * library, credits, the signer's details, a plan, a cost and get_document_signatures.
   */
  it.each([
    'png', 'pdf to png', 'pdf viewer', 'settings', 'box', 'pdf status', 'pdf library', 'credit note pdf', 'check credits', 'pdf details', 'send form', 'get pdf form', 'validate form',
    'cost', 'how much does it cost', 'plan', 'pricing plan',
  ])('leads "%s" to no signing operation', (query) => {
    expect(['sign_document', 'validate_pdf_signatures']).not.toContain(search(query)[0]?.id);
  });

  it('ranks get_documents above validate_pdf_signatures for "get pdf", whose description names get_document_signatures', () => {
    const found = ids(search('get pdf'));

    expect(found.indexOf('get_documents')).toBeGreaterThanOrEqual(0);
    expect(found.indexOf('get_documents')).toBeLessThan(found.indexOf('validate_pdf_signatures') === -1 ? Infinity : found.indexOf('validate_pdf_signatures'));
  });

  it('ranks the three signature operations first for "signature", which can mean any of them', () => {
    expect(ids(search('signature')).slice(0, 3).sort()).toEqual(['get_document_signatures', 'sign_document', 'validate_pdf_signatures']);
  });

  it.each([
    ['compress pdf', 'optimize_document'],
    ['password protect pdf', 'encrypt_document'],
    ['zugferd', 'create_facturx_einvoice'],
    ['restore template version', 'promote_template_version'],
    ['duplicate template', 'copy_template'],
    ['remove template', 'delete_template'],
    ['website to pdf', 'convert_url_to_pdf'],
  ])('finds "%s" by a word only its keywords carry: %s', (query, expected) => {
    expect(search(query)[0]?.id).toBe(expected);
  });

  it.each([
    ['edit template'],
    ['modify template'],
    ['rename template'],
  ])('finds the ways to change a template for "%s"', (query) => {
    expect(ids(search(query))).toEqual(expect.arrayContaining(['update_template', 'run_builder_tool']));
  });

  it.each([['zoom'], ['initial zoom'], ['bookmarks panel'], ['fullscreen']])(
    'finds the generate operations, which say how a PDF viewer opens the document, for "%s"',
    (query) => {
      expect(ids(search(query))[0]).toBe('generate_document');
    },
  );

  it('finds both the page images and the generate operations for "thumbnails", which can mean either', () => {
    expect(ids(search('thumbnails'))).toEqual(expect.arrayContaining(['show_pdf_pages', 'preview_template', 'generate_document']));
  });

  it('keeps a text outline with the text operations, not with how a PDF viewer opens', () => {
    expect(ids(search('outline'))[0]).toBe('measure_text');
  });

  it('finds no operation by what its description says it cannot do', () => {
    expect(ids(search('preview'))).toEqual(['preview_template', 'show_pdf_pages']);
    expect(ids(search('testing'))).not.toContain('create_facturx_einvoice');
  });

  it.each([['display_mode'], ['display mode'], ['mode']])('finds the generate operations first by the name of their display_mode, "%s"', (query) => {
    expect(ids(search(query)).slice(0, 4).sort()).toEqual([
      'generate_document', 'generate_document_async', 'generate_document_batch', 'generate_document_batch_async',
    ]);
  });

  it('finds the generate operations first for a free test document, which they make with testing', () => {
    expect(ids(search('testing'))[0]).toBe('generate_document');
  });

  it.each([
    ['pdf thumbnails', 'show_pdf_pages'],
    ['display pdf', 'show_pdf_pages'],
    ['test template', 'validate_template'],
  ])('ranks the operation made for "%s" above the generate operations, which only take it as an argument', (query, first) => {
    expect(ids(search(query))[0]).toBe(first);
  });

  it.each([['list documents'], ['get document'], ['outline'], ['type']])(
    'finds no e-invoice operation for "%s" through its credit-note instructions',
    (query) => {
      expect(ids(search(query)).filter((id) => id.includes('einvoice'))).toEqual([]);
    },
  );

  it('finds the e-invoice operations first for a credit note, by the heading of their instructions', () => {
    expect(ids(search('credit note')).slice(0, 3).sort()).toEqual(['create_einvoice', 'create_facturx_einvoice', 'create_xrechnung_einvoice']);
  });

  it('keeps a question about what costs credits away from the e-invoice operations', () => {
    expect(ids(search('credits'))[0]).toBe('preview_template');
  });

  it('ranks an operation matching every term above those matching some', () => {
    expect(ids(search('delete template')).slice(0, 2)).toEqual(['delete_template', 'delete_template_version']);
  });

  it('matches a plural and a prefix', () => {
    expect(ids(search('watermarks'))).toEqual(['add_watermark']);
    expect(ids(search('waterm'))).toEqual(['add_watermark']);
  });

  it('ignores case and punctuation', () => {
    expect(ids(search('XRechnung!'))).toEqual(['create_xrechnung_einvoice']);
  });

  it('leaves out results far below the best one', () => {
    expect(ids(search('watermark'))).toEqual(['add_watermark']);
  });

  it('finds nothing for words no operation carries', () => {
    expect(search('spaceship')).toEqual([]);
  });

  it('searches one category only when given one', () => {
    expect(ids(search('delete', { category: 'forms' }))).toEqual(['delete_form']);
  });

  it('searches only the operations given', () => {
    expect(ids(search('template', { operations: [operation('get_templates'), operation('get_status')] })))
      .toEqual(['get_templates']);
  });

  it('lists operations in catalogue order for a query of stop words only', () => {
    expect(ids(search('the', { category: 'workspaces' })))
      .toEqual(['get_workspaces', 'create_workspace', 'get_workspace', 'delete_workspace']);
    expect(ids(search('', { category: 'workspaces' })))
      .toEqual(['get_workspaces', 'create_workspace', 'get_workspace', 'delete_workspace']);
  });

  it('says how many operations matched in all, beyond the limit', () => {
    expect(searchOperations('', { category: 'templates' })).toEqual({ found: expect.any(Array), total: 23 });
    expect(searchOperations('', { category: 'templates' }).found).toHaveLength(10);
    expect(searchOperations('watermark')).toEqual({ found: [operation('add_watermark')], total: 1 });
  });

  it('returns 10 results by default, and between 1 and 25 when asked', () => {
    expect(search('')).toHaveLength(10);
    expect(search('', { limit: 3 })).toHaveLength(3);
    expect(search('', { limit: 100 })).toHaveLength(25);
    expect(search('', { limit: 0 })).toHaveLength(1);
    expect(search('', { limit: 2.7 })).toHaveLength(2);
  });
});

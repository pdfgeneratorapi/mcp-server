/**
 * Least-privilege scopes over the tool catalogue: a client that only reads templates
 * cannot delete a workspace.
 */
import { catalogue } from '../catalogue.js';

export type ScopeEnforcement = 'off' | 'warn' | 'enforce';

/** Broader actions cover the narrower ones, within one family. */
const IMPLIED_ACTIONS: Record<string, string[]> = {
  delete: ['write', 'read'],
  write: ['read'],
};

/**
 * The scope each tool needs. null means none: static schemas and the status check carry
 * no customer data.
 */
export const TOOL_SCOPES: Record<string, string | null> = {
  get_status: null,
  get_template_schema: null,
  get_form_schema: null,
  get_einvoice_schema: null,
  // The public template library: shared templates, no customer data.
  get_template_library: null,
  get_template_library_item: null,
  get_template_library_items: null,

  get_templates: 'templates:read',
  get_template: 'templates:read',
  // The workspace's fonts include those licensed to its organization only.
  list_fonts: 'templates:read',
  get_template_data: 'templates:read',
  validate_template: 'templates:read',
  measure_text: 'templates:read',
  list_template_versions: 'templates:read',
  get_template_version: 'templates:read',
  create_template: 'templates:write',
  update_template: 'templates:write',
  import_template: 'templates:write',
  copy_template: 'templates:write',
  promote_template_version: 'templates:write',
  // Opens an editor session that can change the template, whatever its annotation says.
  open_editor: 'templates:write',
  delete_template: 'templates:delete',
  delete_template_version: 'templates:delete',

  get_documents: 'documents:read',
  get_document: 'documents:read',
  get_async_job_status: 'documents:read',
  get_document_actions: 'documents:read',
  get_document_signatures: 'documents:read',
  get_document_versions: 'documents:read',
  generate_document: 'documents:write',
  generate_document_async: 'documents:write',
  generate_document_batch: 'documents:write',
  generate_document_batch_async: 'documents:write',
  store_document: 'documents:write',
  // Mints a link to view, and sign, a stored document.
  generate_viewer_url: 'documents:write',
  // Generates the template like generate_document, stamped as a preview and stored nowhere.
  preview_template: 'documents:write',
  delete_document: 'documents:delete',

  get_workspaces: 'workspaces:read',
  get_workspace: 'workspaces:read',
  create_workspace: 'workspaces:write',
  delete_workspace: 'workspaces:delete',

  get_forms: 'forms:read',
  get_form: 'forms:read',
  create_form: 'forms:write',
  update_form: 'forms:write',
  import_form: 'forms:write',
  delete_form: 'forms:delete',
  open_form_builder: 'forms:write',
  open_form_builder_for_existing_form: 'forms:write',
  // Mints a public link anyone can open: a different grant from editing a form.
  share_form: 'forms:share',

  add_watermark: 'pdf:write',
  encrypt_document: 'pdf:write',
  decrypt_document: 'pdf:write',
  optimize_document: 'pdf:write',
  make_accessible: 'pdf:write',
  sign_document: 'pdf:write',
  // Changes nothing, but posts a caller-supplied file or URL to the PDF services and spends a credit.
  validate_pdf_signatures: 'pdf:write',
  fill_form_fields: 'pdf:write',
  // Posts a caller-supplied file or URL to the PDF services and spends credits.
  extract_form_fields: 'pdf:write',
  convert_html_to_pdf: 'pdf:write',
  convert_url_to_pdf: 'pdf:write',
  generate_qr_code: 'pdf:write',
  convert_pdf_to_image: 'pdf:write',
  show_pdf_pages: 'pdf:write',

  create_einvoice: 'einvoice:write',
  create_xrechnung_einvoice: 'einvoice:write',
  create_facturx_einvoice: 'einvoice:write',

  // The template builder. Running a builder tool that changes the template needs
  // templates:write on top; see requiredScopeForCall.
  get_builder_guide: 'templates:read',
  list_builder_tools: 'templates:read',
  run_builder_tool: 'templates:read',
};

/** Every scope a tool needs, which is what clients are told to request. */
export const SUPPORTED_SCOPES: string[] = [
  ...new Set(Object.values(TOOL_SCOPES).filter((scope): scope is string => scope !== null)),
].sort();

export function loadScopeEnforcement(env: NodeJS.ProcessEnv = process.env): ScopeEnforcement {
  const mode = env.MCP_SCOPE_ENFORCEMENT;

  return mode === 'off' || mode === 'enforce' || mode === 'warn' ? mode : 'warn';
}

export function requiredScope(toolName: string): string | null {
  return TOOL_SCOPES[toolName] ?? null;
}

/** The levels of a call that changes or deletes something stored. */
const CHANGING_LEVELS: ReadonlySet<string> = new Set(['update', 'delete']);

/**
 * The scope one call needs: an operation's own scope, except that a call which changes something
 * stored, of an operation whose arguments decide whether it does, needs the write scope of its
 * family. Running a builder tool that changes the template needs templates:write. A call that only
 * lays something out, such as validate_template with data, changes nothing and keeps the
 * operation's own scope, though it runs with call_operation.
 */
export function requiredScopeForCall(toolName: string, args: Record<string, unknown> = {}): string | null {
  const scope = requiredScope(toolName);
  const perCall = catalogue.get(toolName)?.perCall;

  if (scope === null || !perCall || !CHANGING_LEVELS.has(perCall.level(args))) {
    return scope;
  }

  const [family, action] = scope.split(':');

  return action === 'read' ? `${family}:write` : scope;
}

/**
 * Every scope a grant covers, the granted ones plus the narrower ones they imply.
 */
export function grantedScopes(scopes: string[]): Set<string> {
  const granted = new Set<string>();

  for (const scope of scopes) {
    granted.add(scope);
    const [family, action] = scope.split(':');

    for (const implied of IMPLIED_ACTIONS[action] ?? []) {
      granted.add(`${family}:${implied}`);
    }
  }

  return granted;
}

/**
 * Whether a grant covers a tool. scopes is null without an OAuth grant (stdio, which runs with
 * the configured API key) and keeps full privilege. A grant names what it allows, every scope
 * for a full consent, so an empty list grants only the tools that need no scope.
 */
export function mayCallTool(
  toolName: string,
  scopes: string[] | null,
  args?: Record<string, unknown>,
): { allowed: boolean; required: string | null } {
  const required = args === undefined ? requiredScope(toolName) : requiredScopeForCall(toolName, args);

  if (required === null || scopes === null) {
    return { allowed: true, required };
  }

  return { allowed: grantedScopes(scopes).has(required), required };
}

/**
 * The operations a grant may run, so a search never offers one it cannot use. null is no
 * OAuth grant, as in mayCallTool.
 */
export function visibleTools(scopes: string[] | null): string[] {
  return [...catalogue.keys()].filter(toolName => mayCallTool(toolName, scopes).allowed);
}

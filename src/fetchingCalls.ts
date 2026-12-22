/**
 * The calls that can make the API fetch an address the call gives. A preview, a text measure and a
 * builder validation lay out what they are given, and the renderer loads the images and the
 * stylesheets that a template, its data or an HTML text point to, from any host. A client may run
 * read_operation without asking the user, so a model that read a prompt injection could send what
 * it read to any address in a call no one confirms. Such a call runs with call_operation instead,
 * which a client asks the user about unless they always allow it.
 *
 * A call stays a read only when an allow list shows that it cannot reach another host. Anything
 * the list does not know, a field added later included, makes the call a create. A list of
 * blocked addresses would miss what the renderer decodes, such as http:&#47;&#47;host.
 */
import type { JsonObject, McpToolDefinition, PerCallLevel } from './types.js';
import type { OperationLevel } from './operations.js';
import { PREVIEW_TEMPLATE } from './preview.js';

const MEASURE_TEXT = 'measure_text';

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Whether an object has no field but the ones named. A null field is one left out, as a client may
 * send it, and carries nothing to fetch.
 */
function onlyFields(value: JsonObject, fields: string[]): boolean {
  return Object.entries(value).every(([field, fieldValue]) => fieldValue == null || fields.includes(field));
}

/** Data that fills nothing in: none, null, or an empty object or list. */
export function isNoData(value: unknown): boolean {
  if (value == null) {
    return true;
  }

  return Array.isArray(value) ? value.length === 0 : isObject(value) && Object.keys(value).length === 0;
}

/**
 * Whether every text in a value, its field names included, is plain: no <, which opens a tag, no
 * &, which opens an entity that can decode to one, and no {%, which opens a template expression
 * that can build one, as {% '\x3cimg ...\x3e' %} does.
 */
export function isPlainText(value: unknown): boolean {
  if (typeof value === 'string') {
    return !/[<&]|\{%/.test(value);
  }

  if (Array.isArray(value)) {
    return value.every(isPlainText);
  }

  if (isObject(value)) {
    return Object.entries(value).every(([field, fieldValue]) => isPlainText(field) && isPlainText(fieldValue));
  }

  return true;
}

function isPrimitive(value: unknown): boolean {
  return value == null || ['string', 'number', 'boolean'].includes(typeof value);
}

/**
 * A preview reads when it shows a saved template, or one of its versions, as it is stored: by its
 * id, with no definition and no data. A definition or data is laid out, and the addresses in it
 * fetched. An id of the wrong type, such as "42", names a stored template all the same: it stays
 * a read, and validation answers it on the tool it was sent to, rather than sending it to
 * call_operation only to be refused there.
 */
export function previewCallLevel(args: JsonObject): OperationLevel {
  const body = args.requestBody;

  if (!onlyFields(args, ['requestBody']) || !isObject(body) || !onlyFields(body, ['template', 'pages', 'resolution'])) {
    return 'create';
  }

  const { template } = body;
  const onlyReads = isPrimitive(body.pages)
    && isPrimitive(body.resolution)
    && isObject(template)
    && onlyFields(template, ['id', 'version_id', 'data'])
    && template.id != null
    && isPrimitive(template.id)
    && isPrimitive(template.version_id)
    && isNoData(template.data);

  return onlyReads ? 'read' : 'create';
}

const MEASURE_FIELDS = ['unit', 'texts'];
const TEXT_FIELDS = ['text', 'width', 'fontSize', 'fontFamily', 'fontType', 'lineHeight', 'letterSpacing'];

/**
 * A measure reads when its texts are plain. A text with markup is laid out as HTML, which fetches
 * the images and the stylesheets it names. An expression is not plain either: the API picks the
 * layout from the text as sent, but the generator evaluates the expression into markup, so a
 * change to measure the evaluated text would lay that markup out.
 */
export function measureCallLevel(args: JsonObject): OperationLevel {
  const body = args.requestBody;
  const onlyReads = onlyFields(args, ['requestBody'])
    && isObject(body)
    && onlyFields(body, MEASURE_FIELDS)
    && Array.isArray(body.texts)
    && body.texts.every(text => isObject(text) && onlyFields(text, TEXT_FIELDS))
    && isPlainText(body);

  return onlyReads ? 'read' : 'create';
}

const FETCHING_CALLS: Record<string, { perCall: PerCallLevel; runsWith: string }> = {
  [PREVIEW_TEMPLATE]: {
    perCall: {
      level: previewCallLevel,
      runWith: 'call_operation, or read_operation for a saved template with no definition and no data',
      does: {
        read: 'of a saved template as it is stored, with no definition and no data, only reads',
        create: 'of a template not saved, with data, or with a field it does not take, can make the server fetch an address',
      },
    },
    runsWith: 'A preview of a saved template as it is stored, by its `id` with no `definition` and no `data` (a `version_id`, `pages` and `resolution` are taken too), only reads, and runs with read_operation. A `definition` or `data` can make the server fetch the addresses in them, so a preview with either runs with call_operation.',
  },
  [MEASURE_TEXT]: {
    perCall: {
      level: measureCallLevel,
      runWith: 'call_operation, or read_operation for texts with no <, & or {%',
      does: {
        read: 'of texts with no <, & or {% only reads',
        create: 'of a text with <, & or {%, or with a field it does not take, can make the server fetch an address',
      },
    },
    runsWith: 'Texts with no <, & or {% are only read, and run with read_operation. A < or an & can start markup, and a {% expression can build it, and markup can make the server fetch an address, so texts with any of them run with call_operation.',
  },
};

/** The preview and the text measure, each run with the tool for what one call of it can do. */
export function withFetchingCalls(tools: Map<string, McpToolDefinition>): Map<string, McpToolDefinition> {
  return new Map([...tools].map(([name, definition]) => {
    const fetching = FETCHING_CALLS[name];

    return [name, fetching
      ? { ...definition, description: `${definition.description} ${fetching.runsWith}`, perCall: fetching.perCall }
      : definition];
  }));
}

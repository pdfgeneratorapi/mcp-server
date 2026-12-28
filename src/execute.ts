import { z, ZodError } from 'zod';
import { jsonSchemaToZod, parseString, type ParserOverride } from 'json-schema-to-zod';
import axios, { type AxiosRequestConfig, type AxiosError } from 'axios';
import type { CallToolResult, ImageContent } from '@modelcontextprotocol/server';
import type { McpToolDefinition, JsonObject } from './types.js';
import { API_BASE_URL } from './config.js';
import { log } from './logger.js';
import { readZip, ZipError } from './zip.js';

/**
 * How a tool call obtains the credential for the API. It is asked only once the
 * arguments are valid, and told when the API rejected the credential.
 */
export interface UpstreamAuth {
    getToken(): Promise<string>;
    invalidate(): void;
}

const HTTP_UNAUTHORIZED = 401;

/** The argument a call sets to get the API's response whole from a tool that summarizes it. */
export const FULL_RESPONSE_ARGUMENT = 'full_response';

/** Thrown by a tool's prepareRequestBody to refuse arguments its input schema cannot express. */
export class InvalidArgumentsError extends Error {}

// Headers a tool argument must never set: tools.ts is generated from the OpenAPI
// document, so a header parameter could otherwise override credentials or routing.
const FORBIDDEN_HEADERS = new Set([
    'authorization',
    'proxy-authorization',
    'cookie',
    'host',
    'content-length',
    'transfer-encoding',
    'connection',
    'forwarded',
]);
const FORBIDDEN_HEADER_PREFIXES = ['x-forwarded-'];

function isForbiddenHeader(name: string): boolean {
    const header = name.toLowerCase();
    return FORBIDDEN_HEADERS.has(header) || FORBIDDEN_HEADER_PREFIXES.some(prefix => header.startsWith(prefix));
}

/**
 * Executes an API tool with the provided arguments
 *
 * @param toolName Name of the tool to execute
 * @param definition Tool definition
 * @param toolArgs Arguments provided by the user
 * @param upstreamAuth Credentials for the API; without it the request is unauthenticated
 * @param onUpstreamStatus Told the HTTP status of the API's answer, when there is one
 * @returns Call tool result
 */
export async function executeApiTool(
    toolName: string,
    definition: McpToolDefinition,
    toolArgs: JsonObject,
    upstreamAuth?: UpstreamAuth,
    onUpstreamStatus?: (status: number) => void
): Promise<CallToolResult> {
  try {
    // Validate arguments against the input schema
    let validatedArgs: JsonObject;
    try {
        const zodSchema = getZodSchemaFromJsonSchema(definition.inputSchema, toolName);
        const argsToParse = (typeof toolArgs === 'object' && toolArgs !== null) ? toolArgs : {};
        validatedArgs = zodSchema.parse(argsToParse, { errorMap: limitIssues() });
    } catch (error: unknown) {
        if (error instanceof ZodError || error instanceof InvalidArgumentsError) {
            const reason = error instanceof ZodError ? describeIssues(error.issues).join(', ') : error.message;
            return { content: [{ type: 'text', text: `Invalid arguments for tool '${toolName}': ${reason}` }], isError: true };
        } else {
             const errorMessage = error instanceof Error ? error.message : String(error);
             return { content: [{ type: 'text', text: `Internal error during validation setup: ${errorMessage}` }], isError: true };
        }
    }

    // Prepare URL, query parameters, headers, and request body
    let urlPath = definition.pathTemplate;
    const queryParams: Record<string, any> = {};
    const headers: Record<string, string> = { 'Accept': 'application/json' };
    let requestBodyData: any = undefined;

    // Apply parameters to the URL path, query, or headers
    definition.executionParameters.forEach((param) => {
        const value = validatedArgs[param.name];
        if (typeof value !== 'undefined' && value !== null) {
            if (param.in === 'path') {
                urlPath = urlPath.replace(`{${param.name}}`, encodeURIComponent(String(value)));
            }
            else if (param.in === 'query') {
                queryParams[param.name] = value;
            }
            else if (param.in === 'header') {
                if (isForbiddenHeader(param.name)) {
                    log.warn(`Ignoring tool argument for protected header '${param.name}' in tool '${toolName}'`);
                } else {
                    headers[param.name.toLowerCase()] = String(value);
                }
            }
        }
    });

    // Ensure all path parameters are resolved
    if (urlPath.includes('{')) {
        throw new Error(`Failed to resolve path parameters: ${urlPath}`);
    }
    
    // Construct the full URL
    const baseUrl = definition.baseUrl ?? API_BASE_URL;
    const requestUrl = baseUrl ? `${baseUrl}${urlPath}` : urlPath;

    // Handle request body if needed
    if (definition.requestBodyContentType && typeof validatedArgs['requestBody'] !== 'undefined') {
        try {
            requestBodyData = definition.prepareRequestBody
                ? definition.prepareRequestBody(validatedArgs['requestBody'])
                : validatedArgs['requestBody'];
        } catch (error: unknown) {
            if (error instanceof InvalidArgumentsError) {
                return { content: [{ type: 'text', text: `Invalid arguments for tool '${toolName}': ${error.message}` }], isError: true };
            }
            throw error;
        }
        headers['content-type'] = definition.requestBodyContentType;
    }


    // Prepare the axios request configuration
    const config: AxiosRequestConfig = {
      method: definition.method.toUpperCase(),
      url: requestUrl,
      params: queryParams,
      headers: headers,
      timeout: 30000,
      // Raw bytes: decoding a PDF or image as text would corrupt it beyond recovery
      responseType: 'arraybuffer',
      ...(requestBodyData !== undefined && { data: requestBodyData }),
    };

    log.debug(`Executing tool "${toolName}": ${config.method} ${config.url}`);
    
    // Execute the request, renewing a rejected credential exactly once
    let response;
    try {
        response = await axios(await authenticated(config, upstreamAuth));
    } catch (error: unknown) {
        if (!upstreamAuth || !axios.isAxiosError(error) || error.response?.status !== HTTP_UNAUTHORIZED) {
            throw error;
        }

        upstreamAuth.invalidate();
        response = await axios(await authenticated(config, upstreamAuth));
    }

    onUpstreamStatus?.(response.status);

    const summarize = validatedArgs[FULL_RESPONSE_ARGUMENT] === true ? undefined : definition.summarizeResponse;

    return formatResponse(
        response.status,
        response.headers as Record<string, unknown>,
        response.data,
        summarize,
        definition.imageResponse,
        asksForBase64(validatedArgs),
    );

  } catch (error: unknown) {
    // Handle errors during execution
    let errorMessage: string;
    let loggedMessage: string | undefined;

    // Format Axios errors specially
    if (axios.isAxiosError(error)) {
        if (error.response) {
            onUpstreamStatus?.(error.response.status);
        }
        errorMessage = formatApiError(error, MAX_ERROR_BODY_LENGTH);
        loggedMessage = formatApiError(error, LOGGED_ERROR_BODY_LENGTH);
    }
    // Handle standard errors
    else if (error instanceof Error) { 
        errorMessage = error.message; 
    }
    // Handle unexpected error types
    else { 
        errorMessage = 'Unexpected error: ' + String(error); 
    }
    
    log.error(`Error during execution of tool '${toolName}':`, loggedMessage ?? errorMessage);
    
    // Return error message to client
    return { content: [{ type: "text", text: errorMessage }], isError: true };
  }
}




const TEXT_CONTENT_TYPES = [/^text\//, /json/, /xml/, /javascript/, /x-www-form-urlencoded/];

/**
 * Turns an API response into tool content: JSON compacted, and summarized when the tool
 * summarizes it, text decoded, images shown as images when the tool answers with them, and any
 * other body (PDFs, images) returned byte for byte as an embedded resource, whether the API sent
 * the file itself or, for output base64 left to its default, inside JSON. A call that asked for
 * output base64 itself gets that JSON, to pass the document on.
 */
function formatResponse(
    status: number,
    headers: Record<string, unknown>,
    data: unknown,
    summarize?: (body: JsonObject) => JsonObject,
    images?: boolean,
    keepBase64?: boolean
): CallToolResult {
    const contentType = String(headers['content-type'] ?? '').toLowerCase();
    const body = toBuffer(data);

    if (body === null) {
        const text = data === undefined || data === null || data === ''
            ? `(Status: ${status} - No body content)`
            : typeof data === 'string' ? data : safeStringify(data);
        return { content: [{ type: 'text', text: `API Response (Status: ${status}):\n${text}` }] };
    }

    if (body.length === 0) {
        return { content: [{ type: 'text', text: `API Response (Status: ${status}):\n(Status: ${status} - No body content)` }] };
    }

    const json = summarize && contentType.includes('json') ? parseJson(body) : undefined;

    if (summarize && json && typeof json === 'object') {
        const summary = JSON.stringify(summarize(json));
        return { content: [{ type: 'text', text: `API Response (Status: ${status}), summarized; set ${FULL_RESPONSE_ARGUMENT} to true for all of it:\n${summary}` }] };
    }

    const document = contentType.includes('json') && !keepBase64 ? encodedDocument(body) : undefined;

    if (document) {
        return documentResult(status, document, images);
    }

    if (isTextType(contentType)) {
        return { content: [{ type: 'text', text: `API Response (Status: ${status}):\n${decodeText(body, contentType)}` }] };
    }

    return fileResult(status, contentType.split(';')[0].trim(), filenameOf(headers['content-disposition']) ?? 'document', body, images);
}

function isTextType(contentType: string): boolean {
    return contentType === '' || TEXT_CONTENT_TYPES.some(pattern => pattern.test(contentType));
}

/**
 * A file as tool content: images as images when the tool answers with them, anything else as an
 * embedded resource, its line naming it and, given a position, where it is among the files.
 */
function fileResult(status: number, mimeType: string, filename: string, body: Buffer, images?: boolean, position?: string): CallToolResult {
    if (images && (mimeType.startsWith('image/') || mimeType === ZIP_CONTENT_TYPE)) {
        return imageResult(status, mimeType, body);
    }

    return {
        content: [
            { type: 'text', text: `API Response (Status: ${status}): ${mimeType} file "${filename}"${position ? ` (${position})` : ''}, ${body.length} bytes` },
            { type: 'resource', resource: { uri: `file:///${encodeURIComponent(filename)}`, mimeType, blob: body.toString('base64') } },
        ],
    };
}

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** The meta fields an encoded document's own name, type and size already say. */
const DESCRIBED_META = new Set(['name', 'display_name', 'encoding', 'content-type']);

const EXTENSIONS: Record<string, string> = {
    'application/pdf': 'pdf',
    'application/zip': 'zip',
    'image/png': 'png',
    'image/jpeg': 'jpg',
};

interface EncodedDocument {
    mimeType: string;
    files: { bytes: Buffer; filename: string }[];
    /** What the answer says besides the files, such as optimize_document's stats. */
    rest: JsonObject;
}

/**
 * The files in a JSON answer to output base64, { response: <base64, or a list of them, one a
 * page>, meta: { name, encoding: "base64", content-type } }, unless they are text, such as an XML
 * e-invoice, which the client reads.
 */
function encodedDocument(body: Buffer): EncodedDocument | undefined {
    if (!body.includes('base64')) {
        return undefined;
    }

    const json = parseJson(body);

    if (!isObject(json) || !isObject(json.meta)) {
        return undefined;
    }

    const { response, meta, ...others } = json;

    if (meta.encoding !== 'base64' || typeof meta['content-type'] !== 'string') {
        return undefined;
    }

    const mimeType = meta['content-type'].split(';')[0].trim().toLowerCase();
    const encoded = typeof response === 'string' ? [response] : response;

    if (isTextType(mimeType) || !Array.isArray(encoded) || encoded.length === 0 || !encoded.every(isBase64)) {
        return undefined;
    }

    const filename = typeof meta.name === 'string' && meta.name !== ''
        ? meta.name
        : EXTENSIONS[mimeType] ? `document.${EXTENSIONS[mimeType]}` : 'document';
    const metaRest = Object.fromEntries(Object.entries(meta).filter(([key]) => !DESCRIBED_META.has(key)));

    return {
        mimeType,
        files: encoded.map((value: string, index: number) => ({
            bytes: Buffer.from(value, 'base64'),
            filename: encoded.length === 1 ? filename : numbered(filename, index + 1),
        })),
        rest: Object.keys(metaRest).length > 0 ? { ...others, meta: metaRest } : others,
    };
}

function isObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Whether a call asked for output base64 itself, rather than leaving the output to its default.
 * Every operation that takes an output takes it in its request body, and validation fills in no
 * default, so an output there is one the client sent.
 */
function asksForBase64(args: JsonObject): boolean {
    return isObject(args.requestBody) && args.requestBody.output === 'base64';
}

function isBase64(value: unknown): value is string {
    return typeof value === 'string' && value.length > 0 && value.length % 4 === 0 && BASE64.test(value);
}

/** A file name with a number before its extension: page-1.png for page.png. */
function numbered(filename: string, number: number): string {
    const dot = filename.lastIndexOf('.');

    return dot > 0 ? `${filename.slice(0, dot)}-${number}${filename.slice(dot)}` : `${filename}-${number}`;
}

/**
 * The files of an encoded document, each as output file returns it, and after the first line what
 * the answer says besides them.
 */
function documentResult(status: number, document: EncodedDocument, images?: boolean): CallToolResult {
    const count = document.files.length;
    const content = document.files.flatMap((file, index) => fileResult(
        status,
        document.mimeType,
        file.filename,
        file.bytes,
        images,
        count > 1 ? `${index + 1} of ${count}, in page order` : undefined,
    ).content);
    const [first] = content;

    if (Object.keys(document.rest).length > 0 && first?.type === 'text') {
        content[0] = { ...first, text: `${first.text}\n${JSON.stringify(document.rest)}` };
    }

    return { content };
}

const ZIP_CONTENT_TYPE = 'application/zip';

const IMAGE_TYPES_BY_EXTENSION: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
};

/**
 * An image, or a zip of images, as image blocks the client can show: one per image, in the
 * order the zip lists them. Anything in the zip that is not an image is left out.
 */
function imageResult(status: number, mimeType: string, body: Buffer): CallToolResult {
    let images: ImageContent[];

    if (mimeType === ZIP_CONTENT_TYPE) {
        try {
            images = readZip(body).flatMap(entry => {
                const type = IMAGE_TYPES_BY_EXTENSION[entry.name.split('.').pop()?.toLowerCase() ?? ''];

                return type ? [{ type: 'image' as const, data: entry.data.toString('base64'), mimeType: type }] : [];
            });
        } catch (error: unknown) {
            if (error instanceof ZipError) {
                throw new Error(`The API answered with a zip that could not be read: ${error.message}`);
            }
            throw error;
        }
    } else {
        images = [{ type: 'image', data: body.toString('base64'), mimeType }];
    }

    const count = images.length === 1 ? '1 image' : `${images.length} images`;

    return { content: [{ type: 'text', text: `API Response (Status: ${status}): ${count}` }, ...images] };
}

function toBuffer(data: unknown): Buffer | null {
    if (Buffer.isBuffer(data)) {
        return data;
    }
    if (data instanceof ArrayBuffer) {
        return Buffer.from(data);
    }
    if (ArrayBuffer.isView(data)) {
        return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    }
    return null;
}

function decodeText(body: Buffer, contentType: string): string {
    const text = body.toString('utf8');

    if (contentType.includes('json')) {
        try {
            return JSON.stringify(JSON.parse(text));
        } catch {
            return text;
        }
    }

    return text;
}

function parseJson(body: Buffer): unknown {
    try {
        return JSON.parse(body.toString('utf8'));
    } catch {
        return undefined;
    }
}

function safeStringify(value: unknown): string {
    try {
        return JSON.stringify(value);
    } catch {
        return '[Stringify Error]';
    }
}

/**
 * The file name a Content-Disposition gives: the RFC 5987 filename*=charset'language'name form,
 * percent-decoded in the two charsets RFC 5987 names, UTF-8 and ISO-8859-1, and taken as it is in
 * any other; and a plain filename= as it is, since a % in a document's name is the name's own.
 */
function filenameOf(contentDisposition: unknown): string | null {
    const header = String(contentDisposition ?? '');
    const encoded = /filename\*=([^']*)'[^']*'([^";]+)/i.exec(header);

    if (encoded) {
        const [, charset, name] = encoded;

        if (charset.toLowerCase() === 'iso-8859-1') {
            return name.replace(/%([0-9A-Fa-f]{2})/g, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16)));
        }

        if (charset.toLowerCase() !== 'utf-8') {
            return name;
        }

        try {
            return decodeURIComponent(name);
        } catch {
            return name;
        }
    }

    const plain = /filename="?([^";]+)"?/i.exec(header);

    return plain ? plain[1] : null;
}

/**
 * Returns the request with the API credential, fetched at the last moment.
 */
async function authenticated(config: AxiosRequestConfig, upstreamAuth?: UpstreamAuth): Promise<AxiosRequestConfig> {
    if (!upstreamAuth) {
        return config;
    }

    return { ...config, headers: { ...config.headers, authorization: `Bearer ${await upstreamAuth.getToken()}` } };
}

/**
 * The most of an API error body a client gets: enough for a validation error that lists several
 * fields, which the client needs to fix its call.
 */
const MAX_ERROR_BODY_LENGTH = 2000;

/**
 * The most of an API error body the server's own log keeps: the logs never hold tool results,
 * which can carry customer data.
 */
const LOGGED_ERROR_BODY_LENGTH = 200;

/**
 * Formats API errors for better readability
 *
 * @param error Axios error
 * @param maxBodyLength The most characters of the response body to keep
 * @returns Formatted error message
 */
function formatApiError(error: AxiosError, maxBodyLength: number): string {
    let message = 'API request failed.';
    if (error.response) {
        message = `API Error: Status ${error.response.status} (${error.response.statusText || 'Status text not available'}). `;
        const rawData = error.response.data;
        const bytes = toBuffer(rawData);
        const responseData = bytes === null ? rawData : bytes.toString('utf8');
        if (typeof responseData === 'string') {
            message += `Response: ${responseData.substring(0, maxBodyLength)}${responseData.length > maxBodyLength ? '...' : ''}`;
        }
        else if (responseData) {
            try {
                const jsonString = JSON.stringify(responseData);
                message += `Response: ${jsonString.substring(0, maxBodyLength)}${jsonString.length > maxBodyLength ? '...' : ''}`;
            } catch { 
                message += 'Response: [Could not serialize data]'; 
            } 
        }
        else { 
            message += 'No response body received.'; 
        }
    } else if (error.request) {
        message = 'API Network Error: No response received from server.';
        if (error.code) message += ` (Code: ${error.code})`;
    } else { 
        message += `API Request Setup Error: ${error.message}`; 
    }
    return message;
}

/**
 * json-schema-to-zod writes uniqueItems as `.unique()`, a method zod 3 arrays do not have, so the
 * schema failed to build and the tool accepted anything. Arrays get that method here: a list whose
 * items are not all different is refused, as the API refuses it.
 */
if (typeof (z.ZodArray.prototype as any).unique !== 'function') {
    (z.ZodArray.prototype as any).unique = function (this: z.ZodArray<z.ZodTypeAny>, message?: string) {
        return this.refine(
            (items) => new Set(items.map((item) => JSON.stringify(item))).size === items.length,
            { message: message ?? 'Items must be unique' },
        );
    };
}

/**
 * The keywords a length-limited string may carry for lengthInCharacters to check it; a string with
 * any other is left to the library, which knows what the keyword wraps or transforms.
 */
const PLAIN_STRING_KEYWORDS = new Set(['type', 'description', 'title', 'minLength', 'maxLength', 'format', 'pattern', 'example', 'examples', 'default', 'deprecated', 'nullable']);

/** A string's length as the API counts it, in code points. */
export function lengthOf(value: string): number {
    return [...value].length;
}

/**
 * json-schema-to-zod writes minLength and maxLength as zod's `.min()` and `.max()`, which count
 * UTF-16 code units, so a name of emoji was refused at half its limit. The API counts code points,
 * and so does this check, through lengthOf, with zod's own issue codes. It gives no message, so zod
 * writes it and limitIssues counts it. It counts the value as sent, as the format and pattern checks
 * see it: the API trims a string first, so a value padded with whitespace past its limit is refused
 * here. A plain string only: one with another keyword or a length that is not a whole number is left
 * to the library, and a nullable one comes back here without its nullable.
 */
const lengthInCharacters: ParserOverride = (schema) => {
    const { minLength, maxLength, ...rest } = schema;

    if (schema.type !== 'string' || (minLength === undefined && maxLength === undefined)
        || [minLength, maxLength].some((length) => length !== undefined && !Number.isInteger(length))
        || schema.nullable === true || Object.keys(schema).some((keyword) => !PLAIN_STRING_KEYWORDS.has(keyword))) {
        return undefined;
    }

    const checks = [
        minLength === undefined ? '' : `if (length < ${minLength}) context.addIssue({ code: 'too_small', minimum: ${minLength}, type: 'string', inclusive: true, exact: false });`,
        maxLength === undefined ? '' : `if (length > ${maxLength}) context.addIssue({ code: 'too_big', maximum: ${maxLength}, type: 'string', inclusive: true, exact: false });`,
    ].join(' ');

    return `${parseString({ ...rest, type: 'string' })}.superRefine((value, context) => { const length = lengthOf(value); ${checks} })`;
};

/**
 * Converts a JSON Schema to a Zod schema for runtime validation
 * 
 * @param jsonSchema JSON Schema
 * @param toolName Tool name for error reporting
 * @returns Zod schema
 */
function getZodSchemaFromJsonSchema(jsonSchema: any, toolName: string): z.ZodTypeAny {
    if (typeof jsonSchema !== 'object' || jsonSchema === null) { 
        return z.object({}).passthrough(); 
    }
    try {
        const zodSchemaString = jsonSchemaToZod(withoutDefaults(allowUnnamedProperties(oneOfAsAnyOf(jsonSchema))), { parserOverride: lengthInCharacters });
        // Function rather than eval(), so the code sees no local scope: z and lengthOf are passed in.
        // It still runs in global scope, so the schema text must come from the catalogue, never a caller.
        const zodSchema = new Function('z', 'lengthOf', `"use strict"; return (${zodSchemaString});`)(z, lengthOf);
        if (typeof zodSchema?.parse !== 'function') {
            throw new Error('Function did not produce a valid Zod schema.');
        }
        return zodSchema as z.ZodTypeAny;
    } catch (err: any) {
        log.warn(`Failed to generate/evaluate Zod schema for '${toolName}':`, err);
        return z.object({}).passthrough();
    }
}

/**
 * json-schema-to-zod turns a schema default into `.default()`, so parsing filled in every field the
 * client left out, and the request sent values nobody chose: update_template overwrote a stored
 * fontSubsetting true with false, and document metadata got the author "Organization name". The
 * defaults describe what the API does with a missing field; validation only checks the arguments, and
 * the request carries what the client sent. No required field has a default. A property named
 * default is left alone.
 */
function withoutDefaults(schema: any, isPropertyMap = false): any {
    if (Array.isArray(schema)) {
        return schema.map((item) => withoutDefaults(item));
    }

    if (!schema || typeof schema !== 'object') {
        return schema;
    }

    return Object.fromEntries(
        Object.entries(schema)
            .filter(([key]) => isPropertyMap || key !== 'default')
            .map(([key, value]) => [key, withoutDefaults(value, !isPropertyMap && key === 'properties')]),
    );
}

/** Far more than a valid call makes: a union makes an issue for each option it tries and discards. */
const MAX_ISSUES = 50_000;

/**
 * Ends the check of a call past the limit. zod asks for the message of each issue as it finds it:
 * this gives back the message zod chose, and counts. zod does not ask when the check brings its own
 * message, so one that runs for each item must not.
 */
function limitIssues(): z.ZodErrorMap {
    let issues = 0;

    return (_issue, context) => {
        issues++;
        if (issues > MAX_ISSUES) {
            throw new InvalidArgumentsError(`more than ${MAX_ISSUES} values are not what the tool takes`);
        }

        return { message: context.defaultError };
    };
}

/**
 * Each issue as its path, its code and its message. A union's own issue says only "Invalid input";
 * when exactly one of its options takes the value's type, that option's issues say what is wrong,
 * such as the values an enum allows, so those are given instead. An option for another type adds
 * nothing but the type mismatch; when every option is one, the types the union takes are named, or
 * that a value is required when none was given.
 */
function describeIssues(issues: z.ZodIssue[]): string[] {
    return issues.flatMap((issue) => {
        if (issue.code === 'invalid_union') {
            const where = issue.path.join('.');
            const options = issue.unionErrors.filter((option) =>
                !option.issues.every((inner) => inner.code === 'invalid_type' && inner.path.join('.') === where));
            if (options.length === 1) {
                return describeIssues(options[0].issues);
            }
            if (options.length === 0) {
                const mismatches = issue.unionErrors.flatMap((option) => option.issues.flatMap((inner) =>
                    inner.code === 'invalid_type' ? [{ expected: inner.expected, received: inner.received }] : []));
                if (mismatches.every((mismatch) => mismatch.received === 'undefined')) {
                    return [`${where} (invalid_type): Required`];
                }
                const expected = [...new Set(mismatches.map((mismatch) => mismatch.expected))].join(' or ');

                return [`${where} (invalid_type): Expected ${expected}, received ${mismatches[0]?.received}`];
            }
        }

        return [`${issue.path.join('.')} (${issue.code}): ${issue.message}`];
    });
}

/**
 * json-schema-to-zod writes TypeScript for oneOf (`schemas.reduce<z.ZodError[]>(…)`), which cannot
 * be evaluated, so the tool fell back to accepting anything. anyOf builds: a value matching two
 * options passes, and every named key is still checked. A property named oneOf is left alone.
 */
function oneOfAsAnyOf(schema: any, isPropertyMap = false): any {
    if (Array.isArray(schema)) {
        return schema.map((item) => oneOfAsAnyOf(item));
    }

    if (!schema || typeof schema !== 'object') {
        return schema;
    }

    const converted: any = Object.fromEntries(
        Object.entries(schema).map(([key, value]) => [key, oneOfAsAnyOf(value, !isPropertyMap && key === 'properties')]),
    );

    if (isPropertyMap || converted.oneOf === undefined) {
        return converted;
    }

    const { oneOf, anyOf, ...rest } = converted;

    return anyOf === undefined
        ? { ...rest, anyOf: oneOf }
        : { ...rest, allOf: [...(rest.allOf ?? []), { anyOf: oneOf }, { anyOf }] };
}

/**
 * Zod drops the keys an object schema does not name, and a union of objects keeps the first
 * option that matches: a form action { send_document: ... } matched { store_document } and reached
 * the API empty. Leaving every object open keeps validation of the named keys and drops nothing.
 */
function allowUnnamedProperties(schema: any): any {
    if (Array.isArray(schema)) {
        return schema.map(allowUnnamedProperties);
    }

    if (!schema || typeof schema !== 'object') {
        return schema;
    }

    const opened: any = Object.fromEntries(
        Object.entries(schema).map(([key, value]) => [key, allowUnnamedProperties(value)]),
    );

    if ((opened.type === 'object' || opened.properties) && opened.additionalProperties === undefined) {
        opened.additionalProperties = true;
    }

    return opened;
}

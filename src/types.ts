import type { OperationLevel } from './operations.js';

/**
 * Type definition for JSON objects
 */
export type JsonObject = Record<string, any>;

/**
 * Interface for MCP Tool Definition
 */
export interface McpToolDefinition {
    name: string;
    description: string;
    inputSchema: any;
    method: string;
    pathTemplate: string;
    executionParameters: { name: string, in: string }[];
    requestBodyContentType?: string;
    /** Where pathTemplate is resolved; API_BASE_URL when absent. */
    baseUrl?: string;
    /** Shortens the JSON response, unless the call asks for the full response. */
    summarizeResponse?: (body: JsonObject) => JsonObject;
    /** Shows an image, or each image of a zip, as an image block instead of an embedded file. */
    imageResponse?: boolean;
    /**
     * Completes the validated request body before it is sent, or refuses the call by throwing
     * InvalidArgumentsError.
     */
    prepareRequestBody?: (body: JsonObject) => JsonObject;
    /** For an operation whose arguments decide what one call of it does, how to tell. */
    perCall?: PerCallLevel;
}

/**
 * What one call of an operation does, for an operation whose arguments decide it: a builder tool
 * that only reads, or one that changes the template; a preview of a saved template, or one that
 * can make the server fetch an address the call gives.
 */
export interface PerCallLevel {
    /**
     * The level of one call, from its arguments as the client sent them, before they are
     * validated: they can have any shape, and a shape it does not know gets the level that asks
     * the most of the client.
     */
    level: (args: JsonObject) => OperationLevel;
    /** Which run tool takes which calls, as search_operations and describe_operation name it. */
    runWith: string;
    /** What a call of a level does, where the level's own words would not say why it runs with its tool. */
    does?: Partial<Record<OperationLevel, string>>;
}

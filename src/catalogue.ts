/**
 * Every tool the server exposes: the API operations generated from the spec, with the template
 * writes answering in short and the lists read at most 50 records a page, and the template builder
 * and the page previews, which are not part of the spec. A preview or a text measure that can make
 * the server fetch an address the call gives does not run as a read.
 */
import type { McpToolDefinition } from './types.js';
import { toolDefinitionMap } from './tools.js';
import { builderToolDefinitionMap } from './builder.js';
import { previewToolDefinitionMap } from './preview.js';
import { withTemplateSummaries } from './templateSummary.js';
import { withListPaging } from './paging.js';
import { withFetchingCalls } from './fetchingCalls.js';

export const catalogue: Map<string, McpToolDefinition> = withFetchingCalls(new Map([
  ...withListPaging(withTemplateSummaries(toolDefinitionMap)),
  ...builderToolDefinitionMap,
  ...previewToolDefinitionMap,
]));

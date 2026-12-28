/**
 * The answers of cancelled requests. A server sends no answer to a request its client cancelled,
 * while the transport ends the stream of a POST once every request in it is answered.
 */
import {
  isJSONRPCErrorResponse,
  isJSONRPCRequest,
  isJSONRPCResultResponse,
  isSpecType,
  type RequestId,
  type WebStandardStreamableHTTPServerTransport,
} from '@modelcontextprotocol/server';

/**
 * Ends the stream of a POST once each of its requests is answered or cancelled. Call it after a
 * server is connected to the transport.
 */
export function endCancelledAnswers(transport: WebStandardStreamableHTTPServerTransport): void {
  /** The requests of each POST that are neither answered nor cancelled yet, under each of their ids. */
  const unsettled = new Map<RequestId, Set<RequestId>>();
  const byPost = new WeakMap<object, Set<RequestId>>();
  const receive = transport.onmessage;
  const send = transport.send.bind(transport);

  const settle = (id: RequestId) => {
    const ofPost = unsettled.get(id);

    if (!ofPost) {
      return;
    }

    unsettled.delete(id);
    ofPost.delete(id);

    if (ofPost.size === 0) {
      transport.closeSSEStream(id);
    }
  };

  transport.onmessage = (message, extra) => {
    if (isJSONRPCRequest(message)) {
      const post = extra?.request ?? {};
      const ofPost = byPost.get(post) ?? new Set();
      byPost.set(post, ofPost.add(message.id));
      unsettled.set(message.id, ofPost);
    }

    receive?.(message, extra);

    // The server ignores a malformed one, and still answers the request
    if (isSpecType.CancelledNotification(message)) {
      const id = message.params.requestId;

      // The requests after it in the same batch are only received once this has returned
      if (id !== undefined) {
        queueMicrotask(() => settle(id));
      }
    }
  };

  transport.send = async (message, options) => {
    try {
      await send(message, options);
    } finally {
      if ((isJSONRPCResultResponse(message) || isJSONRPCErrorResponse(message)) && message.id !== undefined) {
        settle(message.id);
      }
    }
  };
}

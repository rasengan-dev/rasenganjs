// Decoding of the data protocol and of the hydration data (RFC-0018, section 7,
// Decision 0027). Adapted from React Router 8.5.5
// (packages/react-router/lib/dom/ssr/single-fetch.tsx, decodeViaTurboStream),
// published under the MIT license; the notice is in THIRD_PARTY_NOTICES.md.

import { RouteErrorResponse } from '../model/route-error-response.js';
import { decode as decodeTurboStream } from './vendor/turbo-stream.js';
import { SUPPORTED_ERROR_TYPES, type DecodePlugin } from './vendor/utils.js';
import { PLUGIN } from './plugins.js';

export interface DecodeResult<T = unknown> {
  /**
   * The decoded value. Its promises are live: each settles when its line
   * arrives in the stream.
   */
  value: T;
  /**
   * Settles when the stream ends. Rejects when the stream is malformed after
   * its first line; the pending promises of the value then reject too.
   */
  done: Promise<void>;
}

/**
 * Decodes a turbo-stream. Resolves as soon as the first line is read; the
 * promises of the value settle as the rest of the stream arrives.
 */
export async function decode<T = unknown>(
  stream: ReadableStream<Uint8Array>
): Promise<DecodeResult<T>> {
  const { value, done } = await decodeTurboStream(stream, {
    plugins: [decodePlugins],
  });
  return { value: value as T, done };
}

const decodePlugins: DecodePlugin = (type, ...rest) => {
  switch (type) {
    case PLUGIN.error: {
      const [name, message, stack] = rest as [
        string,
        string,
        string | undefined,
      ];
      const error = new (errorConstructor(name))(message);
      error.stack = stack;
      return { value: error };
    }
    case PLUGIN.routeErrorResponse: {
      const [data, status, statusText] = rest as [unknown, number, string];
      return { value: new RouteErrorResponse(status, statusText, data) };
    }
    case PLUGIN.classInstance:
      return { value: rest[0] };
    case PLUGIN.unsupported:
      return { value: undefined };
  }
};

// Only the constructors of the allow list are rebuilt: a name read from the
// stream never reaches an arbitrary global.
function errorConstructor(name: string): ErrorConstructor {
  const global = globalThis as unknown as Record<string, unknown>;
  if (
    SUPPORTED_ERROR_TYPES.includes(name) &&
    typeof global[name] === 'function'
  ) {
    return global[name] as ErrorConstructor;
  }
  return Error;
}

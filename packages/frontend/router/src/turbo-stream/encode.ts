// Encoding of the data protocol and of the hydration data (RFC-0018, section 7,
// Decision 0027): the vendored turbo-stream with our plugins and a time limit on
// pending promises. Adapted from React Router 8.5.5
// (packages/react-router/lib/server-runtime/single-fetch.ts, encodeViaTurboStream),
// published under the MIT license; the notice is in THIRD_PARTY_NOTICES.md.

import { RouteErrorResponse } from '../model/route-error-response.js';
import { encode as encodeTurboStream } from './vendor/turbo-stream.js';
import type { EncodePlugin } from './vendor/utils.js';
import { PLUGIN } from './plugins.js';

/**
 * How long, in milliseconds, pending promises may take before they are
 * rejected. 50 milliseconds under five seconds, so that the rejections can
 * still be flushed through React's streaming render before it is aborted.
 */
export const DEFAULT_STREAM_TIMEOUT = 4950;

/** The message that replaces every error when errors are sanitized. */
export const SANITIZED_ERROR_MESSAGE = 'Unexpected Server Error';

export interface EncodeOptions {
  /** Rejects every pending promise when it aborts, with its reason. */
  signal?: AbortSignal;
  /**
   * Rejects every pending promise after this many milliseconds.
   * Defaults to {@link DEFAULT_STREAM_TIMEOUT}.
   */
  timeout?: number;
  /**
   * Replaces every error, including the errors of promises that reject after
   * the stream started, by "Unexpected Server Error" without a stack. Turned
   * on in production.
   */
  sanitizeErrors?: boolean;
}

/**
 * Encodes a value with turbo-stream. The first line holds the value; each
 * promise is written later on its own line, when it settles.
 */
export function encode(
  value: unknown,
  options: EncodeOptions = {}
): ReadableStream<Uint8Array> {
  const {
    signal,
    timeout = DEFAULT_STREAM_TIMEOUT,
    sanitizeErrors = false,
  } = options;

  const controller = new AbortController();

  const cleanup = () => {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', abortOnSignal);
  };
  const abortOnSignal = () => {
    controller.abort(signal?.reason);
    cleanup();
  };
  const timeoutId = setTimeout(() => {
    controller.abort(new Error('Server Timeout'));
    cleanup();
  }, timeout);

  if (signal?.aborted) abortOnSignal();
  else signal?.addEventListener('abort', abortOnSignal);

  return encodeTurboStream(value, {
    signal: controller.signal,
    onComplete: cleanup,
    plugins: [encodeRouteErrors(sanitizeErrors)],
    postPlugins: [encodeClassInstances, encodeUnsupported],
  });
}

// Route error responses keep their status, status text and data. Errors keep
// their name, message and stack, unless they are sanitized.
function encodeRouteErrors(sanitizeErrors: boolean): EncodePlugin {
  return (value) => {
    if (value instanceof RouteErrorResponse) {
      return [
        PLUGIN.routeErrorResponse,
        value.data,
        value.status,
        value.statusText,
      ];
    }
    if (value instanceof Error) {
      if (sanitizeErrors) {
        return [PLUGIN.error, 'Error', SANITIZED_ERROR_MESSAGE, undefined];
      }
      return [PLUGIN.error, value.name, value.message, value.stack];
    }
  };
}

// Post plugins only see what turbo-stream cannot encode. A class instance
// becomes a plain object of its own enumerable properties.
const encodeClassInstances: EncodePlugin = (value) => {
  if (!value || typeof value !== 'object') return;
  return [PLUGIN.classInstance, Object.fromEntries(Object.entries(value))];
};

// Anything else (functions, symbols not made with Symbol.for()) becomes undefined.
const encodeUnsupported: EncodePlugin = () => [PLUGIN.unsupported];

/*
 * Vendored from React Router 8.5.5 (packages/react-router/vendor/turbo-stream-v2/utils.ts),
 * https://github.com/remix-run/react-router, itself a copy of turbo-stream version 2
 * by Jacob Ebey, https://github.com/jacob-ebey/turbo-stream
 *
 * Copyright (c) Jacob Ebey
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notices are in THIRD_PARTY_NOTICES.md,
 * at the root of this package. Changes from React Router's copy are marked "Rasengan:".
 */
export const HOLE = -1;
export const NAN = -2;
export const NEGATIVE_INFINITY = -3;
export const NEGATIVE_ZERO = -4;
export const NULL = -5;
export const POSITIVE_INFINITY = -6;
export const UNDEFINED = -7;

export const TYPE_BIGINT = "B";
export const TYPE_DATE = "D";
export const TYPE_ERROR = "E";
export const TYPE_MAP = "M";
export const TYPE_NULL_OBJECT = "N";
export const TYPE_PROMISE = "P";
export const TYPE_REGEXP = "R";
export const TYPE_SET = "S";
export const TYPE_SYMBOL = "Y";
export const TYPE_URL = "U";
export const TYPE_PREVIOUS_RESOLVED = "Z";

// Rasengan: copied from React Router's lib/router/utils.ts. The only error
// constructors that decoding rebuilds; any other name gives a plain Error.
export const SUPPORTED_ERROR_TYPES = [
  "EvalError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "TypeError",
  "URIError",
];

export type DecodePlugin = (
  type: string,
  ...data: unknown[]
) => { value: unknown } | false | null | undefined;

export type EncodePlugin = (
  value: unknown,
) => [string, ...unknown[]] | false | null | undefined;

export interface ThisDecode {
  values: unknown[];
  hydrated: unknown[];
  deferred: Record<number, Deferred<unknown>>;
  plugins?: DecodePlugin[];
}

export interface ThisEncode {
  index: number;
  indices: Map<unknown, number>;
  stringified: string[];
  deferred: Record<number, Promise<unknown>>;
  plugins?: EncodePlugin[];
  postPlugins?: EncodePlugin[];
  signal?: AbortSignal;
}

export class Deferred<T = unknown> {
  promise: Promise<T>;
  resolve!: (value: T) => void;
  reject!: (reason: unknown) => void;

  constructor() {
    this.promise = new Promise<T>((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
  }
}

export function createLineSplittingTransform() {
  const decoder = new TextDecoder();
  let leftover = "";

  return new TransformStream({
    transform(chunk, controller) {
      const str = decoder.decode(chunk, { stream: true });
      const parts = (leftover + str).split("\n");

      // The last part might be a partial line, so keep it for the next chunk.
      leftover = parts.pop() || "";

      for (const part of parts) {
        controller.enqueue(part);
      }
    },

    flush(controller) {
      // If there's any leftover data, enqueue it before closing.
      if (leftover) {
        controller.enqueue(leftover);
      }
    },
  });
}

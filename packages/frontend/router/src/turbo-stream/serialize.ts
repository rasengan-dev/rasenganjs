// The type of a value once it went through turbo-stream (RFC-0018, sections 7
// and 10). Adapted from React Router 8.5.5
// (packages/react-router/lib/types/route-data.ts, Serialize, and
// lib/server-runtime/single-fetch.ts, Serializable), published under the MIT
// license; the notice is in THIRD_PARTY_NOTICES.md.

/** What turbo-stream carries as it is. */
export type Serializable =
  | undefined
  | null
  | boolean
  | string
  | symbol
  | number
  | Array<Serializable>
  | { [key: PropertyKey]: Serializable }
  | bigint
  | Date
  | URL
  | RegExp
  | Error
  | Map<Serializable, Serializable>
  | Set<Serializable>
  | Promise<Serializable>;

/**
 * The type of `T` as it arrives in the browser: `Date`, `Map`, `Set`,
 * `BigInt`, `URL`, `RegExp`, `Error` and `Promise` keep their type, functions
 * become `undefined`, and class instances keep their properties only.
 */
// prettier-ignore
export type Serialize<T> =
  // Already serializable: kept as it is.
  T extends Serializable ? T :

  // Functions are not sent.
  T extends (...args: any[]) => unknown ? undefined :

  // Containers that turbo-stream knows, with their content serialized.
  T extends Promise<infer U> ? Promise<Serialize<U>> :
  T extends Map<infer K, infer V> ? Map<Serialize<K>, Serialize<V>> :
  T extends ReadonlyMap<infer K, infer V> ? ReadonlyMap<Serialize<K>, Serialize<V>> :
  T extends Set<infer U> ? Set<Serialize<U>> :
  T extends ReadonlySet<infer U> ? ReadonlySet<Serialize<U>> :
  T extends [] ? [] :
  T extends readonly [infer F, ...infer R] ? [Serialize<F>, ...Serialize<R>] :
  T extends Array<infer U> ? Array<Serialize<U>> :
  T extends readonly unknown[] ? readonly Serialize<T[number]>[] :
  T extends Record<any, any> ? { [K in keyof T]: Serialize<T[K]> } :

  undefined;

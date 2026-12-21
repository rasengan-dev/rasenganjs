// The contract between the hydration scripts the server writes and the browser
// that reads them (RFC-0018, section 7). Part of the page format: changing a
// name breaks pages already rendered by an older server.

/** The global the hydration scripts write to. */
export const HYDRATION_GLOBAL = '__rasenganHydration';

/** What the hydration data holds: the outcome of the loaders of the page. */
export interface HydrationData {
  /** The data of each route whose loader ran without throwing, by route identifier. */
  loaderData: Record<string, unknown>;
  /** The error each error boundary renders, by route identifier; `null` when nothing failed. */
  errors: Record<string, unknown> | null;
}

/** What the first hydration script sets on `window`. */
export interface HydrationGlobal {
  /** The turbo-stream of the hydration data, as the scripts write it. */
  stream: ReadableStream<Uint8Array>;
  /** Receives each chunk of the stream, then is closed by the last script. */
  controller: ReadableStreamDefaultController<string>;
  /** Set on pages generated at build time: the site may have no server. */
  static?: boolean;
}

const escapes: Record<string, string> = {
  '&': '\\u0026',
  '>': '\\u003e',
  '<': '\\u003c',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/**
 * Escapes JSON for an inline script: `<`, `>`, `&`, U+2028 and U+2029, so that
 * the text can neither close the script nor break the line it sits on.
 */
export function escapeScript(json: string): string {
  return json.replace(/[&><\u2028\u2029]/g, (char) => escapes[char]);
}

// Reading a stack: its frames, which of them are the code of the application,
// and the lines of source around one of them. Moved from `stack-utils.ts` of
// `rasengan` with the overlay (RFC-0019, ticket 07).

/** One line of a stack that names a place in a file. */
export interface StackFrame {
  /** The line as the stack wrote it, trimmed. */
  readonly raw: string;
  /** The function, when the stack names it. */
  readonly name?: string;
  /**
   * `url`: a module the browser loaded from the development server, `path` is
   * then the path of the URL. `file`: a file of the server, `path` is then
   * its absolute path on disk.
   */
  readonly kind: 'url' | 'file';
  /** Without the search (`?t=…`, `?v=…`). */
  readonly path: string;
  readonly line: number;
  readonly column: number;
}

/**
 * A place in a file: `http://host:port/path`, `file:///path`, `/path`, or a
 * path from the root of the project (`src/app/page.tsx`, in the messages of
 * Vite), followed by `:line:column`. The search of a URL is left out.
 */
const LOCATION =
  /(https?:\/\/[^/\s]+|file:\/\/)?(\/[^\s?#():]+|[\w.@-]+\/[^\s?#():]+)(?:[?#][^\s():]*)?:(\d+):(\d+)/;

/** The function before the place: `at name (` in V8, `name@` in Firefox and Safari. */
const V8_NAME = /^at\s+(?:async\s+)?(.+?)\s+\(/;
const OTHER_NAME = /^([^@\s]*)@/;

/** One frame, or `undefined` for a line that names no place. */
export function parseFrame(line: string): StackFrame | undefined {
  const raw = line.trim();
  const match = LOCATION.exec(raw);
  if (!match) return undefined;
  const [, origin, path, lineNumber, column] = match as unknown as [
    string,
    string | undefined,
    string,
    string,
    string,
  ];

  const name = (V8_NAME.exec(raw) ?? OTHER_NAME.exec(raw))?.[1] || undefined;
  // A path from the root of the project is the path of its URL
  const relative = !path.startsWith('/');
  return {
    raw,
    name,
    kind: relative || (origin && origin !== 'file://') ? 'url' : 'file',
    path: relative ? `/${path}` : path,
    line: Number(lineNumber),
    column: Number(column),
  };
}

/** Every frame of a stack, in its order. Lines without a place are left out. */
export function parseStack(stack: string | undefined): StackFrame[] {
  if (!stack) return [];
  const frames: StackFrame[] = [];
  for (const line of stack.split('\n')) {
    const frame = parseFrame(line);
    if (frame) frames.push(frame);
  }
  return frames;
}

/**
 * Whether a frame is the code of the framework or of a library, not of the
 * application. In the browser, the development server serves a file outside
 * the project under `/@fs/`, and its own modules under `/@…`. On the server,
 * only paths tell: `node_modules`, a built `dist/`, or Node itself.
 */
export function isFrameworkFrame(frame: StackFrame): boolean {
  const { path, kind } = frame;
  if (path.includes('/node_modules/')) return true;
  if (kind === 'url') {
    return (
      path.startsWith('/@') ||
      path.startsWith('/.rasengan/') ||
      path.startsWith('/node_modules/')
    );
  }
  return path.includes('/dist/') || path.startsWith('/internal/');
}

/**
 * The first frame of the application in a stack, or in a message: a build
 * error of Vite gives its place in its message, and a stack of Vite itself.
 */
export function firstAppFrame(error: Error): StackFrame | undefined {
  return (
    parseStack(error.stack).find((frame) => !isFrameworkFrame(frame)) ??
    parseStack(error.message).find((frame) => !isFrameworkFrame(frame))
  );
}

/**
 * The file for `/__open-in-editor`: absolute, or relative to the root of the
 * project, where the development server runs.
 */
export function editorFile(frame: StackFrame): string {
  const { kind, path } = frame;
  let file = path;
  if (kind === 'url') {
    file = path.startsWith('/@fs/') ? path.slice('/@fs'.length) : path.slice(1);
  }
  return `${decodeURIComponent(file)}:${frame.line}:${frame.column}`;
}

/** Asks the development server to open a file (`file:line:column`) in the editor. */
export function openInEditor(file: string): void {
  fetch(`/__open-in-editor?file=${encodeURIComponent(file)}`).catch((error) => {
    console.error('[rasengan] The devtools could not open the file:', error);
  });
}

/** The URL that gives the source of a file as it is written, untransformed. */
export function rawSourceUrl(frame: StackFrame): string {
  const path = frame.kind === 'url' ? frame.path : `/@fs${frame.path}`;
  return `${path}?raw`;
}

const BASE64 =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** The numbers of one segment of a source map: base 64 VLQ. */
function decodeSegment(segment: string): number[] {
  const numbers: number[] = [];
  let value = 0;
  let shift = 0;
  for (const char of segment) {
    const digit = BASE64.indexOf(char);
    if (digit < 0) return [];
    value += (digit & 31) << shift;
    if (digit & 32) {
      shift += 5;
    } else {
      numbers.push(value & 1 ? -(value >>> 1) : value >>> 1);
      value = 0;
      shift = 0;
    }
  }
  return numbers;
}

/**
 * The place in the source that a place of the generated code comes from,
 * following `mappings` of a source map (version 3). Lines and columns from 1.
 * The last segment at or before the column wins.
 */
export function originalPosition(
  mappings: string,
  line: number,
  column: number
): { line: number; column: number } | undefined {
  // The source line and column are relative to the previous segment, over
  // the whole map: every line before has to be read
  let sourceLine = 0;
  let sourceColumn = 0;
  let found: { line: number; column: number } | undefined;

  const lines = mappings.split(';');
  for (let index = 0; index < lines.length && index < line; index++) {
    let generatedColumn = 0;
    for (const segment of lines[index]!.split(',')) {
      if (!segment) continue;
      const numbers = decodeSegment(segment);
      if (numbers.length === 0) continue;
      generatedColumn += numbers[0]!;
      if (numbers.length < 4) continue;
      sourceLine += numbers[2]!;
      sourceColumn += numbers[3]!;
      if (index === line - 1 && generatedColumn <= column - 1) {
        found = { line: sourceLine + 1, column: sourceColumn + 1 };
      }
    }
  }
  return found;
}

/** The source map written inside a module, as Vite does in development. */
function inlineSourceMap(code: string): { mappings?: unknown } | undefined {
  const match =
    /\/\/# sourceMappingURL=data:application\/json;(?:charset=utf-8;)?base64,([A-Za-z0-9+/=]+)\s*$/.exec(
      code.trimEnd()
    );
  if (!match) return undefined;
  try {
    const json = new TextDecoder().decode(
      Uint8Array.from(atob(match[1]!), (char) => char.charCodeAt(0))
    );
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/**
 * The frame at its place in the source as written. A stack of the browser
 * gives the place in the module Vite served, after its transforms: the
 * source map of the module leads back. A frame of the server is already
 * there, and a frame without a map stays as it is.
 */
export function resolveFrame(frame: StackFrame): Promise<StackFrame> {
  if (frame.kind !== 'url') return Promise.resolve(frame);
  // The popup, the list of the panel and the stack ask for the same frames:
  // one request each. A module that changes gets a new `?t=` in its URL
  let resolved = resolvedFrames.get(frame.raw);
  if (!resolved) {
    if (resolvedFrames.size >= MAX_RESOLVED_FRAMES) resolvedFrames.clear();
    resolved = mapFrame(frame);
    resolvedFrames.set(frame.raw, resolved);
  }
  return resolved;
}

/** How many resolved frames are kept before the cache starts again. */
const MAX_RESOLVED_FRAMES = 500;
const resolvedFrames = new Map<string, Promise<StackFrame>>();

async function mapFrame(frame: StackFrame): Promise<StackFrame> {
  try {
    const response = await fetch(frame.path);
    if (!response.ok) return frame;
    const map = inlineSourceMap(await response.text());
    if (typeof map?.mappings !== 'string') return frame;
    const position = originalPosition(map.mappings, frame.line, frame.column);
    return position ? { ...frame, ...position } : frame;
  } catch {
    return frame;
  }
}

/**
 * Vite plugin transforms may wrap a file's original source in
 * `export default "..."` with escape sequences. Detect and unwrap.
 */
function unwrapExportDefaultString(source: string): string {
  const match = source.match(/^export default\s+"((?:[^"\\]|\\.)*)"/s);
  if (!match) return source;
  try {
    return JSON.parse('"' + match[1] + '"');
  } catch {
    return source;
  }
}

/** Lines of a file around one of them. */
export interface CodeFrame {
  /** The number of the first line, from 1. */
  readonly start: number;
  readonly lines: readonly string[];
  /** The line of the error, from 1. */
  readonly line: number;
  readonly column: number;
}

/**
 * The lines around a frame, read from the development server, or `null` when
 * the server does not give the file.
 */
export async function fetchCodeFrame(
  frame: StackFrame,
  context = 3
): Promise<CodeFrame | null> {
  try {
    const response = await fetch(rawSourceUrl(frame));
    if (!response.ok) return null;
    const lines = unwrapExportDefaultString(await response.text()).split('\n');
    if (frame.line > lines.length) return null;

    const start = Math.max(1, frame.line - context);
    const end = Math.min(lines.length, frame.line + context);
    return {
      start,
      lines: lines.slice(start - 1, end),
      line: frame.line,
      column: frame.column,
    };
  } catch {
    return null;
  }
}

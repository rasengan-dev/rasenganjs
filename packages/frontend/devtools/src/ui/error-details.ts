// What the popup tells about an error besides its message: its kind, its
// route, the response a loader threw, and the text "Copy for an agent" gives.
import type { CompiledRoute } from '@rasenganjs/router';
import type { DevtoolsBridge, DevtoolsError, ErrorSource } from '../bridge.js';
import { isFrameworkFrame, parseStack, type CodeFrame } from './stack.js';

/** The title of each kind of error. */
export const ERROR_TITLES: Record<ErrorSource, string> = {
  build: 'Build error',
  startup: 'The application did not start',
  render: 'Render error',
  loader: 'Loader error',
  server: 'Server error',
  runtime: 'Runtime error',
  hydration: 'Hydration error',
};

/**
 * The message, split as the popup shows it: its first line as a title, the
 * rest under it. A build error of Vite starts with "Transform failed" and
 * names the error itself on a line such as `[PARSE_ERROR] Unexpected token`:
 * that line is the title.
 */
export function splitMessage(error: Error): { title: string; rest: string } {
  const message = error.message.trim() || 'Unknown error';
  const coded = /^\[[A-Z_]+\]\s*(.+)$/m.exec(message);
  if (coded && /^Transform failed/.test(message)) {
    return { title: coded[1]!.trim(), rest: message };
  }
  const [title = '', ...rest] = message.split('\n');
  return { title: title.trim(), rest: rest.join('\n').trim() };
}

/**
 * One sentence under the message: where the error happened, and what the
 * person sees meanwhile.
 */
export function errorContext({
  entry,
  started,
  onServer,
  path,
}: {
  entry: DevtoolsError;
  /** The application has started (`bridge.app`). */
  started: boolean;
  /** The first frame of the application is a file of the server. */
  onServer: boolean;
  /** The path of the page, when it is known. */
  path?: string;
}): string {
  const at = path ? `, at ${path}` : '';
  const route = entry.routeId;
  switch (entry.source) {
    case 'build':
      return started
        ? 'The page still shows the last version that worked.'
        : 'The application could not start.';
    case 'startup':
      return 'The application could not start.';
    case 'loader':
      return `Thrown${onServer ? ' on the server' : ''}${
        route ? ` by the loader of ${route}` : ' by a loader'
      }${at}.`;
    case 'render':
      return `Thrown while rendering${route ? ` ${route}` : ''}${at}.`;
    case 'server':
      return `The server could not render this page${at}.`;
    case 'runtime':
      return 'Thrown outside rendering: an event handler, a timer or a promise.';
    case 'hydration':
      return 'The markup of the server differs from the one of the browser.';
  }
}

/**
 * A path to show: from `src/` of the project when the path has one, the
 * path of a file of the server being absolute.
 */
export function shortPath(path: string): string {
  const at = path.lastIndexOf('/src/');
  return at > 0 ? path.slice(at + 1) : path.replace(/^\//, '');
}

/** A `Response` a loader threw, as the router keeps it. */
export interface ThrownResponse {
  readonly status: number;
  readonly statusText: string;
  readonly data: unknown;
}

/**
 * The `Response` behind a loader error. The router turns it into an `Error`
 * for the devtools, whose stack is then the router's own, and keeps the
 * response itself in `state.errors`, under the route of the error boundary.
 */
export function thrownResponse(
  bridge: DevtoolsBridge,
  entry: DevtoolsError
): ThrownResponse | undefined {
  if (entry.source !== 'loader' || entry.routeId === undefined) return;
  const value = bridge.app?.router.state.errors?.[entry.routeId];
  if (!value || typeof value !== 'object' || value instanceof Error) return;
  const { status, statusText, data } = value as Record<string, unknown>;
  if (typeof status !== 'number') return;
  return {
    status,
    statusText: typeof statusText === 'string' ? statusText : '',
    data,
  };
}

/** The file of a route, in file-based routing. */
export function routeSource(
  bridge: DevtoolsBridge,
  routeId: string | undefined
): string | undefined {
  if (routeId === undefined) return;
  const find = (
    routes: readonly CompiledRoute[] | undefined
  ): CompiledRoute | undefined => {
    for (const route of routes ?? []) {
      if (route.id === routeId) return route;
      const found = find(route.children);
      if (found) return found;
    }
  };
  return find(bridge.app?.routes)?.source;
}

/**
 * The routes to load again for "Try again": the route of the error boundary
 * and the routes below it, one of which has the loader that threw.
 */
export function routesToRetry(
  bridge: DevtoolsBridge,
  routeId: string
): string[] {
  const matches = bridge.app?.router.state.matches ?? [];
  const from = matches.findIndex((match) => match.route.id === routeId);
  return from < 0 ? [routeId] : matches.slice(from).map((m) => m.route.id);
}

/** Data as text, never as HTML. A value `JSON.stringify` refuses gives `String()`. */
export function dataAsText(data: unknown): string {
  if (typeof data === 'string') return data;
  try {
    return JSON.stringify(data, null, 2) ?? String(data);
  } catch {
    return String(data);
  }
}

/** The lines of a code frame, with their numbers and the line of the error marked. */
export function codeFrameText(frame: CodeFrame): string {
  const width = String(frame.start + frame.lines.length - 1).length;
  return frame.lines
    .map((text, index) => {
      const number = frame.start + index;
      const mark = number === frame.line ? '>' : ' ';
      return `${mark} ${String(number).padStart(width)} | ${text}`;
    })
    .join('\n');
}

/**
 * What "Copy for an agent" copies: enough for an assistant to find the cause
 * without seeing the page. The frames of the framework are left out.
 */
export function agentText({
  entry,
  file,
  codeFrame,
  response,
  route,
}: {
  entry: DevtoolsError;
  file?: string;
  codeFrame?: CodeFrame | null;
  response?: ThrownResponse;
  route?: { id: string; source?: string };
}): string {
  const parts = [
    `${ERROR_TITLES[entry.source]} in a Rasengan.js application (development).`,
    '',
    `Message: ${entry.error.message}`,
  ];
  if (route) {
    parts.push(`Route: ${route.id}${route.source ? ` (${route.source})` : ''}`);
  }
  if (response) {
    parts.push(
      `The loader threw a Response: ${response.status} ${response.statusText}`.trimEnd()
    );
    if (response.data !== undefined) {
      parts.push('Data:', dataAsText(response.data));
    }
  }
  if (file) parts.push(`File: ${file}`);
  if (codeFrame) parts.push('', 'Code:', codeFrameText(codeFrame));

  const frames = parseStack(entry.error.stack).filter(
    (frame) => !isFrameworkFrame(frame)
  );
  if (frames.length > 0 && !response) {
    parts.push('', 'Stack (application frames):');
    parts.push(...frames.map((frame) => `  ${frame.raw}`));
  }
  if (entry.componentStack) {
    parts.push('', 'Component stack:', entry.componentStack.trim());
  }
  return parts.join('\n');
}

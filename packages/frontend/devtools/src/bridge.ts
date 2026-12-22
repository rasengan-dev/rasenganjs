// The bridge between `rasengan`, which records, and the devtools, which show
// (RFC-0019, section 3). `rasengan` implements it: this file is the contract.
import type { CompiledRoute } from '@rasenganjs/router';
import type { Router } from '@rasenganjs/router/client';
import type { ReactRoute } from '@rasenganjs/router/react';

/**
 * Where the bridge is on `globalThis`. `Symbol.for`: the application and the
 * devtools may each hold their own copy of a module.
 */
export const BRIDGE_KEY = Symbol.for('rasengan.devtools');

/** The version of the contract, raised when its shape changes. */
export const BRIDGE_VERSION = 1;

/** Where an error comes from (RFC-0019, section 7). */
export type ErrorSource =
  /** Vite cannot transform a module. */
  | 'build'
  /** A module of the application fails to load. */
  | 'startup'
  /** A component throws while rendering. */
  | 'render'
  /** A loader throws, on the server or in the browser. */
  | 'loader'
  /** The server cannot render the page. */
  | 'server'
  /** An event handler or a timer throws, or a promise is rejected. */
  | 'runtime'
  /** The markup of the server differs from the browser's. */
  | 'hydration';

/** An error, counted once however many times it happens. */
export interface DevtoolsError {
  readonly id: number;
  readonly source: ErrorSource;
  /** It leaves the person without the page: it opens the popup ([Decision 0032]). */
  readonly blocking: boolean;
  readonly error: Error;
  /** How many times it happened. */
  readonly count: number;
  /** When it last happened, in milliseconds since 1970. */
  readonly time: number;
  /** The route whose loader or component failed, when it is known. */
  readonly routeId?: string;
  /** Given by React for an error thrown while rendering. */
  readonly componentStack?: string;
}

export interface ErrorLog {
  /** From the oldest to the latest. A new array on each change. */
  readonly entries: readonly DevtoolsError[];
  /** Removes an error the person dismissed. */
  remove(id: number): void;
}

/** A navigation or a revalidation that ended. */
export interface NavigationEvent {
  readonly type: 'navigation';
  /** When it started, in milliseconds since 1970. */
  readonly time: number;
  /** In milliseconds. */
  readonly duration: number;
  /** The path it left, with its search and hash. */
  readonly from: string;
  /** The path it went to, with its search and hash. */
  readonly to: string;
  readonly trigger: 'link' | 'history' | 'revalidate';
  readonly outcome: 'committed' | 'interrupted' | 'redirected';
}

/** What the loader of one route did in a navigation. */
export interface LoaderEvent {
  readonly type: 'loader';
  readonly time: number;
  readonly routeId: string;
  readonly runsOn: 'server' | 'browser';
  /**
   * In milliseconds, for a loader that ran in the browser. The time on the
   * server comes from the `Server-Timing` header ([Decision 0033]).
   */
  readonly duration?: number;
  /** `kept`: the loader did not run, its data comes from the previous page. */
  readonly outcome: 'data' | 'error' | 'redirect' | 'kept';
}

/** A `notFound()`: not an error ([Decision 0032]). */
export interface NotFoundEvent {
  readonly type: 'not-found';
  readonly time: number;
  /** The path, with its search and hash. */
  readonly path: string;
  readonly routeId?: string;
}

export type DevtoolsEvent = NavigationEvent | LoaderEvent | NotFoundEvent;

export interface EventLog {
  /** The last events, from the oldest to the latest. A new array on each change. */
  readonly entries: readonly DevtoolsEvent[];
  clear(): void;
}

/** The application, once its router has started. */
export interface DevtoolsApp {
  /** The browser engine: its state holds the location, the matches and the data. */
  readonly router: Router<ReactRoute>;
  /** The route tree, with what the engine does not keep: types, paths and files. */
  readonly routes: readonly CompiledRoute[];
  /** The rendering mode of the application. */
  readonly mode: 'server' | 'static' | 'single-page';
  /** The version of `rasengan`. */
  readonly version: string;
}

/** What `rasengan` records in development. */
export interface DevtoolsBridge {
  readonly version: typeof BRIDGE_VERSION;
  readonly errors: ErrorLog;
  readonly events: EventLog;
  /** Absent while the application has not started, or when it failed to. */
  readonly app?: DevtoolsApp;
  /** Calls `listener` on each change. Returns the function that unsubscribes. */
  subscribe(listener: () => void): () => void;
}

/**
 * The bridge `rasengan` installed. `undefined` when there is none, and when it
 * has a version these devtools do not know, which the console then says.
 */
export function getBridge(): DevtoolsBridge | undefined {
  const bridge = (globalThis as { [BRIDGE_KEY]?: { version?: unknown } })[
    BRIDGE_KEY
  ];
  if (!bridge) return undefined;

  if (bridge.version !== BRIDGE_VERSION) {
    console.error(
      `[rasengan] The devtools cannot start: they read version ${BRIDGE_VERSION} of the bridge, ` +
        `and "rasengan" gives version ${String(bridge.version)}. ` +
        `Update "rasengan" and "@rasenganjs/devtools" together.`
    );
    return undefined;
  }
  return bridge as DevtoolsBridge;
}

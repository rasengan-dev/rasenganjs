/*
 * The history of the browser engine (RFC-0018, section 8; ticket 11).
 * Adapted from React Router 8.5.5 (packages/react-router/lib/router/history.ts:
 * createMemoryHistory, createBrowserHistory, getUrlBasedHistory, createLocation,
 * createPath, createURLImpl), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Left out ([Decision 0028]): hash history and masked locations.
 */

import { parsePath, warning, type Path, type To } from '../matcher/paths.js';

/**
 * How the current location changed: `PUSH` added an entry, `REPLACE` replaced
 * the current one, `POP` moved to another entry of the stack (back, forward,
 * or the first location).
 */
export type HistoryAction = 'POP' | 'PUSH' | 'REPLACE';

/** An entry of the history: a path, the state given with it and a key. */
export interface Location<State = unknown> extends Path {
  /** The state given to `push()` or `replace()`; `null` when none was given. */
  state: State;
  /**
   * A string unique to this entry, to store data about it (a scroll position).
   * The first location of a browser history has the key `"default"`.
   */
  key: string;
}

/** A change of location that the history did not make itself: back or forward. */
export interface HistoryUpdate {
  action: HistoryAction;
  location: Location;
  /**
   * How many entries the history moved, negative for back; `null` when the
   * entry was not written by this history (its index is unknown).
   */
  delta: number | null;
}

export type HistoryListener = (update: HistoryUpdate) => void;

/** The navigation stack, as the browser engine reads and writes it. */
export interface History {
  /** The last change of location: `POP` when the history is created. */
  readonly action: HistoryAction;
  /** The current location. */
  readonly location: Location;
  /** The `href` of a destination, as an `<a>` element takes it. */
  createHref(to: To): string;
  /** The full URL of a destination, on the origin of the page. */
  createURL(to: To): URL;
  /**
   * Encodes a destination as the browser would on a back navigation, so that
   * a pathname read after `push()` and one read after `go()` are the same.
   */
  encodeLocation(to: To): Path;
  /** Adds an entry after the current one; the entries after it are lost. */
  push(to: To, state?: unknown): void;
  /** Replaces the current entry. */
  replace(to: To, state?: unknown): void;
  /** Moves `delta` entries in the stack, negative for back. */
  go(delta: number): void;
  /**
   * Calls `listener` on each change the history did not make itself (`POP`).
   * Returns the function that stops listening.
   */
  listen(listener: HistoryListener): () => void;
}

/** What a browser history writes in `history.state`. */
interface HistoryState {
  /** The state given by the application. */
  usr: unknown;
  key?: string;
  /** The index of the entry, to know how far a back or forward navigation went. */
  idx: number;
}

function isLocation(value: unknown): value is Location {
  return (
    typeof value === 'object' &&
    value != null &&
    'pathname' in value &&
    'search' in value &&
    'hash' in value &&
    'state' in value &&
    'key' in value
  );
}

function createKey(): string {
  return Math.random().toString(36).substring(2, 10);
}

/** Writes a path as a string: pathname, then search and hash. */
export function createPath({
  pathname = '/',
  search = '',
  hash = '',
}: Partial<Path>): string {
  if (search && search !== '?') {
    pathname += search.charAt(0) === '?' ? search : '?' + search;
  }
  if (hash && hash !== '#') {
    pathname += hash.charAt(0) === '#' ? hash : '#' + hash;
  }
  return pathname;
}

/**
 * Builds a location from a destination. Without a pathname, the destination
 * keeps `current`'s; a key given with the destination is kept.
 */
export function createLocation(
  current: string | Location,
  to: To,
  state: unknown = null,
  key?: string
): Readonly<Location> {
  return {
    pathname: typeof current === 'string' ? current : current.pathname,
    search: '',
    hash: '',
    ...(typeof to === 'string' ? parsePath(to) : to),
    state,
    key: (to && (to as Location).key) || key || createKey(),
  };
}

const PROTOCOL_RELATIVE_URL_REGEX = /^[\\/]{2}/;

/**
 * Builds the URL of a destination on the origin of `window`, or on
 * `http://localhost` without one.
 */
export function createURL(to: To, window?: Window): URL {
  let base = 'http://localhost';
  if (window) {
    // Firefox reports the origin "null" (the string) in some cases, notably
    // for a page opened from a file: the full address is the base then.
    // https://bugzilla.mozilla.org/show_bug.cgi?id=878297
    base =
      window.location.origin !== 'null'
        ? window.location.origin
        : window.location.href;
  }

  let href = typeof to === 'string' ? to : createPath(to);

  // `new URL()` drops a trailing space, which may belong to a catch-all
  // parameter: encode it first
  href = href.replace(/ $/, '%20');

  // A leading double slash is part of the pathname, not the start of a host:
  // `new URL('//x', base)` would read it as another site
  if (PROTOCOL_RELATIVE_URL_REGEX.test(href)) {
    href = base + href;
  }

  return new URL(href, base);
}

/** An entry given to `createMemoryHistory()`. */
export type InitialEntry = string | Partial<Location>;

export interface MemoryHistoryOptions {
  /** The entries of the stack: `["/"]` by default. */
  initialEntries?: InitialEntry[];
  /** The index of the current entry: the last one by default. */
  initialIndex?: number;
}

/** A history kept in memory, for tests and environments without a browser. */
export interface MemoryHistory extends History {
  /** The index of the current entry. */
  readonly index: number;
}

/**
 * Creates a history kept in memory. Unlike the browser, `go()` calls the
 * listener synchronously.
 */
export function createMemoryHistory(
  options: MemoryHistoryOptions = {}
): MemoryHistory {
  const { initialEntries = ['/'], initialIndex } = options;
  let entries: Location[] | undefined;

  function getCurrentLocation(): Location {
    return entries![index]!;
  }

  function createMemoryLocation(
    to: To,
    state: unknown = null,
    key?: string
  ): Location {
    const location = createLocation(
      entries ? getCurrentLocation().pathname : '/',
      to,
      state,
      key
    );
    warning(
      location.pathname.charAt(0) === '/',
      `relative pathnames are not supported in memory history: ${JSON.stringify(
        to
      )}`
    );
    return location;
  }

  let index = 0;
  entries = initialEntries.map((entry, entryIndex) =>
    createMemoryLocation(
      entry,
      typeof entry === 'string' ? null : entry.state,
      entryIndex === 0 ? 'default' : undefined
    )
  );
  index = clampIndex(initialIndex == null ? entries.length - 1 : initialIndex);
  let action: HistoryAction = 'POP';
  let listener: HistoryListener | null = null;

  function clampIndex(n: number): number {
    return Math.min(Math.max(n, 0), entries!.length - 1);
  }

  return {
    get index() {
      return index;
    },
    get action() {
      return action;
    },
    get location() {
      return getCurrentLocation();
    },
    createHref(to) {
      return typeof to === 'string' ? to : createPath(to);
    },
    createURL(to) {
      return createURL(to);
    },
    encodeLocation(to) {
      const path = typeof to === 'string' ? parsePath(to) : to;
      return {
        pathname: path.pathname || '',
        search: path.search || '',
        hash: path.hash || '',
      };
    },
    push(to, state) {
      action = 'PUSH';
      const nextLocation = isLocation(to)
        ? to
        : createMemoryLocation(to, state);
      index += 1;
      entries!.splice(index, entries!.length, nextLocation);
    },
    replace(to, state) {
      action = 'REPLACE';
      const nextLocation = isLocation(to)
        ? to
        : createMemoryLocation(to, state);
      entries![index] = nextLocation;
    },
    go(delta) {
      action = 'POP';
      const nextIndex = clampIndex(index + delta);
      const nextLocation = entries![nextIndex]!;
      const actualDelta = nextIndex - index;
      index = nextIndex;
      listener?.({ action, location: nextLocation, delta: actualDelta });
    },
    listen(fn) {
      listener = fn;
      return () => {
        listener = null;
      };
    },
  };
}

export interface BrowserHistoryOptions {
  /** The window whose history is used: the global one by default. */
  window?: Window;
}

/**
 * Creates the history of the browser: each entry is a URL, and its index is
 * written in `history.state`. Accepts one listener at a time.
 */
export function createBrowserHistory(
  options: BrowserHistoryOptions = {}
): History {
  const { window = document.defaultView! } = options;
  const globalHistory = window.history;
  let action: HistoryAction = 'POP';
  let listener: HistoryListener | null = null;

  function getIndex(): number | null {
    const state = (globalHistory.state as HistoryState | null) || { idx: null };
    return state.idx ?? null;
  }

  // The index is missing only on the first entry, or after the application
  // called `history.pushState()` itself, which the router cannot follow
  let index = getIndex();
  if (index == null) {
    index = 0;
    globalHistory.replaceState({ ...globalHistory.state, idx: index }, '');
  }

  function getLocation(): Location {
    const { pathname, search, hash } = window.location;
    const state = globalHistory.state as HistoryState | null;
    return createLocation(
      '',
      { pathname, search, hash },
      // `null` when none was given, as `window.history.state`
      state?.usr ?? null,
      state?.key || 'default'
    );
  }

  function getHistoryState(location: Location, idx: number): HistoryState {
    return { usr: location.state, key: location.key, idx };
  }

  function handlePop() {
    action = 'POP';
    const nextIndex = getIndex();
    const delta = nextIndex == null || index == null ? null : nextIndex - index;
    index = nextIndex;
    listener?.({ action, location: history.location, delta });
  }

  const history: History = {
    get action() {
      return action;
    },
    get location() {
      return getLocation();
    },
    createHref(to) {
      return typeof to === 'string' ? to : createPath(to);
    },
    createURL(to) {
      return createURL(to, window);
    },
    encodeLocation(to) {
      // Encode as `window.location` would
      const url = createURL(to, window);
      return { pathname: url.pathname, search: url.search, hash: url.hash };
    },
    push(to, state) {
      action = 'PUSH';
      const location = isLocation(to)
        ? to
        : createLocation(history.location, to, state);

      index = (getIndex() ?? 0) + 1;
      const historyState = getHistoryState(location, index);
      const url = history.createHref(location);

      // iOS limits pages to 100 `pushState()` calls
      try {
        globalHistory.pushState(historyState, '', url);
      } catch (error) {
        // A state that cannot be cloned is the application's mistake: throw
        // it, as `replaceState()` would. Read by name: the `DOMException`
        // class of another window (a frame, a test DOM) is another class
        if ((error as { name?: unknown } | null)?.name === 'DataCloneError') {
          throw error;
        }
        // The state is lost, but the page reloads at the right address
        window.location.assign(url);
      }
    },
    replace(to, state) {
      action = 'REPLACE';
      const location = isLocation(to)
        ? to
        : createLocation(history.location, to, state);

      index = getIndex() ?? 0;
      const historyState = getHistoryState(location, index);
      globalHistory.replaceState(
        historyState,
        '',
        history.createHref(location)
      );
    },
    go(delta) {
      globalHistory.go(delta);
    },
    listen(fn) {
      if (listener) {
        throw new Error('A history only accepts one active listener');
      }
      window.addEventListener('popstate', handlePop);
      listener = fn;

      return () => {
        window.removeEventListener('popstate', handlePop);
        listener = null;
      };
    },
  };

  return history;
}

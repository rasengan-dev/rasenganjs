// The bridge of the devtools (RFC-0019, section 3): `rasengan` records errors
// and events in it, `@rasenganjs/devtools` shows them ([Decision 0030]).
//
// This file runs before the application, from the virtual module
// `virtual:rasengan/devtools`, and is served to the browser as it is: it
// imports nothing at run time, and does not use React ([Decision 0031]).
import type {
  DevtoolsApp,
  DevtoolsBridge,
  DevtoolsError,
  DevtoolsEvent,
  ErrorSource,
} from '@rasenganjs/devtools';

/**
 * Where the bridge is on `globalThis`, the same key as `BRIDGE_KEY` of
 * `@rasenganjs/devtools`, written again so that this file imports nothing.
 */
export const BRIDGE_KEY = Symbol.for('rasengan.devtools');

/** The version of the contract this file implements. */
export const BRIDGE_VERSION = 1;

/** How many events the event log keeps. */
export const MAX_EVENTS = 200;

/** What is known about an error besides its source. */
export interface ErrorDetails {
  routeId?: string;
  componentStack?: string;
}

/** The bridge, with what only `rasengan` calls: recording. */
export interface RecordingBridge extends DevtoolsBridge {
  /** Records an error, or counts it once more when the same one is there. */
  report(error: unknown, source: ErrorSource, details?: ErrorDetails): void;
  /** Records an event, and forgets the oldest beyond `MAX_EVENTS`. */
  record(event: DevtoolsEvent): void;
  /** Called by the browser entry once the router has started. */
  setApp(app: Omit<DevtoolsApp, 'version'>): void;
  /** Removes every error. */
  clearErrors(): void;
}

/**
 * Whether an error leaves the person without the page they asked for
 * (RFC-0019, section 7). Only these open the popup.
 */
export function isBlocking(source: ErrorSource): boolean {
  return source !== 'runtime' && source !== 'hydration';
}

/** Anything thrown, as an `Error`. */
export function toErrorObject(value: unknown): Error {
  if (value instanceof Error) return value;
  if (
    value &&
    typeof value === 'object' &&
    typeof (value as { message?: unknown }).message === 'string'
  ) {
    const { message, name, stack } = value as {
      message: string;
      name?: unknown;
      stack?: unknown;
    };
    const error = new Error(message);
    if (typeof name === 'string') error.name = name;
    error.stack = typeof stack === 'string' ? stack : undefined;
    return error;
  }
  return new Error(String(value));
}

/** The first frame of a stack, in the format of V8 or of Firefox and Safari. */
export function firstStackFrame(stack: string | undefined): string {
  if (!stack) return '';
  for (const line of stack.split('\n')) {
    const frame = line.trim();
    if (frame.startsWith('at ') || /@.*:\d+(:\d+)?$/.test(frame)) {
      return frame;
    }
  }
  return '';
}

/** Two errors are the same when this key is (RFC-0019, section 7). */
function sameErrorKey(source: ErrorSource, error: Error): string {
  return `${source}\n${error.message}\n${firstStackFrame(error.stack)}`;
}

/** A new bridge, empty. */
export function createBridge(
  options: { version?: string } = {}
): RecordingBridge {
  const listeners = new Set<() => void>();
  let errors: readonly DevtoolsError[] = [];
  let events: readonly DevtoolsEvent[] = [];
  let app: DevtoolsApp | undefined;
  let nextId = 1;

  const notify = () => {
    for (const listener of [...listeners]) {
      // A listener of the devtools never stops the recording
      try {
        listener();
      } catch (error) {
        console.error('[rasengan] A listener of the devtools failed:', error);
      }
    }
  };

  const bridge: RecordingBridge = {
    version: BRIDGE_VERSION,

    errors: {
      get entries() {
        return errors;
      },
      remove(id) {
        const next = errors.filter((entry) => entry.id !== id);
        if (next.length === errors.length) return;
        errors = next;
        notify();
      },
    },

    events: {
      get entries() {
        return events;
      },
      clear() {
        if (events.length === 0) return;
        events = [];
        notify();
      },
    },

    get app() {
      return app;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    report(value, source, details = {}) {
      const error = toErrorObject(value);
      const key = sameErrorKey(source, error);
      const index = errors.findIndex(
        (entry) => sameErrorKey(entry.source, entry.error) === key
      );
      const time = Date.now();

      if (index >= 0) {
        errors = errors.map((entry, at) =>
          at === index ? { ...entry, count: entry.count + 1, time } : entry
        );
      } else {
        errors = [
          ...errors,
          {
            id: nextId++,
            source,
            blocking: isBlocking(source),
            error,
            count: 1,
            time,
            ...details,
          },
        ];
      }
      notify();
    },

    record(event) {
      events = [...events, event].slice(-MAX_EVENTS);
      notify();
    },

    setApp(started) {
      app = { ...started, version: options.version ?? '' };
      notify();
    },

    clearErrors() {
      if (errors.length === 0) return;
      errors = [];
      notify();
    },
  };

  return bridge;
}

/**
 * The bridge installed in this page, or `undefined`: in production, on the
 * server, and when another version of `rasengan` installed it.
 */
export function readBridge(): RecordingBridge | undefined {
  const bridge = (globalThis as { [BRIDGE_KEY]?: RecordingBridge })[BRIDGE_KEY];
  return bridge?.version === BRIDGE_VERSION ? bridge : undefined;
}

/**
 * Calls `action` with the bridge, when there is one. A failure of the bridge is
 * written to the console and stops there: it never reaches the application
 * ([Decision 0031]).
 */
export function withBridge(action: (bridge: RecordingBridge) => void): void {
  try {
    const bridge = readBridge();
    if (bridge) action(bridge);
  } catch (error) {
    console.error('[rasengan] The devtools failed:', error);
  }
}

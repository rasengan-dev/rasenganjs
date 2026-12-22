// What the error overlay shows: a view of the error log of the bridge
// (RFC-0019, ticket 03). The bridge records, this store only adds whether the
// overlay is minimized. Without a bridge (production, the server), it is empty.
import type { ErrorSource } from '@rasenganjs/devtools';
import { readBridge, withBridge } from '../devtools/bridge.js';

type ErrorEntry = {
  id: number;
  error: Error;
  source: ErrorSource;
  /** How many times it happened. */
  count: number;
  timestamp: number;
  componentStack?: string;
};

type Listener = () => void;

const NO_ERRORS: ErrorEntry[] = [];

class ErrorStore {
  private listeners: Set<Listener> = new Set();
  private minimized = false;
  /** The last entries of the bridge, and the view made from them. */
  private seen: { entries: readonly unknown[]; view: ErrorEntry[] } = {
    entries: [],
    view: NO_ERRORS,
  };

  addError(
    error: Error,
    source: ErrorSource = 'runtime',
    componentStack?: string
  ): void {
    withBridge((bridge) => bridge.report(error, source, { componentStack }));
  }

  clearAll(): void {
    this.minimized = false;
    // The bridge tells the listeners when it had errors to remove
    let notified = false;
    withBridge((bridge) => {
      notified = bridge.errors.entries.length > 0;
      bridge.clearErrors();
    });
    if (!notified) this.notify();
  }

  toggleMinimize(): void {
    this.minimized = !this.minimized;
    this.notify();
  }

  /** The same array as long as the errors do not change. */
  getErrors(): ErrorEntry[] {
    const entries = readBridge()?.errors.entries;
    if (!entries) return NO_ERRORS;

    if (entries !== this.seen.entries) {
      this.seen = {
        entries,
        view: entries.map(
          ({ id, error, source, count, time, componentStack }) => ({
            id,
            error,
            source,
            count,
            timestamp: time,
            componentStack,
          })
        ),
      };
    }
    return this.seen.view;
  }

  isMinimized(): boolean {
    return this.minimized;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    let unsubscribe: (() => void) | undefined;
    withBridge((bridge) => (unsubscribe = bridge.subscribe(listener)));

    return () => {
      this.listeners.delete(listener);
      unsubscribe?.();
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }
}

export const errorStore = new ErrorStore();
export type { ErrorEntry, ErrorSource };

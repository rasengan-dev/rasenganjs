// When the popup opens and what it shows ([Decision 0032]):
//
// - a new blocking error opens it, on that error;
// - closing it keeps the errors, and the blocking errors on screen then no
//   longer open it, however many times they happen again;
// - it closes by itself when the last error it shows leaves.
//
// "Show over the page", in the Errors tab of the panel, opens it again on the
// error chosen, blocking or not: it then pages through every error.
import { useEffect, useState } from 'react';
import type { DevtoolsError } from '../bridge.js';

export interface PopupState {
  readonly open: boolean;
  /** The errors it pages through. */
  readonly entries: readonly DevtoolsError[];
  readonly selectedId: number | undefined;
  select(id: number): void;
  /** "Show over the page": opens it on this error. */
  show(id: number): void;
  close(): void;
}

export function usePopupState(errors: readonly DevtoolsError[]): PopupState {
  // The blocking errors the person already closed the popup on
  const [dismissed, setDismissed] = useState<ReadonlySet<number>>(
    () => new Set()
  );
  // Opened from the panel: it also shows errors that are not blocking
  const [shown, setShown] = useState(false);
  const [selectedId, setSelectedId] = useState<number | undefined>();

  const blocking = errors.filter((entry) => entry.blocking);
  const fresh = blocking.filter((entry) => !dismissed.has(entry.id));
  const entries = shown ? errors : blocking;
  const open = entries.length > 0 && (fresh.length > 0 || shown);

  // A new blocking error is the one to see
  const newest = fresh[fresh.length - 1]?.id;
  useEffect(() => {
    if (newest !== undefined) setSelectedId(newest);
  }, [newest]);

  // Once nothing is left to show, the next click starts again
  useEffect(() => {
    if (entries.length === 0 && shown) setShown(false);
  }, [entries.length, shown]);

  const selected = entries.some((entry) => entry.id === selectedId)
    ? selectedId
    : entries[entries.length - 1]?.id;

  return {
    open,
    entries,
    selectedId: selected,
    select: setSelectedId,
    show(id) {
      if (!errors.some((entry) => entry.id === id)) return;
      setSelectedId(id);
      setShown(true);
    },
    close() {
      setShown(false);
      setDismissed((current) => {
        const next = new Set(current);
        for (const entry of blocking) next.add(entry.id);
        return next;
      });
    },
  };
}

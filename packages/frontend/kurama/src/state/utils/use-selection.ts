import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { Store } from '../type.js';
import { shallowEqual } from './shallow-equal.js';

/**
 * Read a selection of the store and subscribe the component to it.
 *
 * `useSyncExternalStore` compares the snapshots by reference and reads them several times per render: a selector that
 * returns a new object at each call would never settle. The selection is therefore computed once per state, and a new
 * selection that holds the same values as the previous one is replaced by the previous one, which also avoids
 * rendering the component again.
 * @param store - The store to read
 * @param selector - The function that picks a value from the state. It can change between two renders
 * @returns The selection
 */
export function useSelection<T, U>(
  store: Store<T>,
  selector: (state: T) => U
): U {
  // The selection of the last committed render, shared by the successive selectors of the component
  const committed = useRef<{ selection: U } | null>(null);

  // An inline selector is a new function at each render: it gets a new cache, because it can read other props
  const select = useMemo(() => {
    let cache: { state: T; selection: U } | null = null;

    return (state: T): U => {
      if (cache && Object.is(cache.state, state)) return cache.selection;

      const previous = cache ?? committed.current;
      let selection = selector(state);

      // The state itself already has a stable reference: every update of the store must reach the component
      if (
        previous &&
        !Object.is(selection, state) &&
        shallowEqual(previous.selection, selection)
      ) {
        selection = previous.selection;
      }

      cache = { state, selection };
      return selection;
    };
  }, [store, selector]);

  const selection = useSyncExternalStore(
    store.subscribe,
    () => select(store.getState()),
    () => select(store.initialState)
  );

  useEffect(() => {
    committed.current = { selection };
  }, [selection]);

  return selection;
}

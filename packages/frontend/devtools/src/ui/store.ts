// What the interface reads from the bridge and from the router, as React
// hooks. Both stores give a new value only when something changed, which
// `useSyncExternalStore` needs.
import { useCallback, useSyncExternalStore } from 'react';
import type { DevtoolsBridge, DevtoolsError } from '../bridge.js';

/** The errors of the bridge, from the oldest to the latest. */
export function useErrors(bridge: DevtoolsBridge): readonly DevtoolsError[] {
  const subscribe = useCallback(
    (listener: () => void) => bridge.subscribe(listener),
    [bridge]
  );
  return useSyncExternalStore(
    subscribe,
    () => bridge.errors.entries,
    () => bridge.errors.entries
  );
}

/**
 * Whether the application is busy: a navigation, or a revalidation such as
 * the one the bridge starts when a file of the server changes. `false` while
 * the application has not started.
 */
export function useBusy(bridge: DevtoolsBridge): boolean {
  // The router appears once the application has started, after the
  // interface mounted: follow the bridge, then the router it gives
  const subscribe = useCallback(
    (listener: () => void) => {
      let stopRouter: (() => void) | undefined;
      let router: NonNullable<DevtoolsBridge['app']>['router'] | undefined;

      const follow = () => {
        const next = bridge.app?.router;
        if (next !== router) {
          stopRouter?.();
          router = next;
          stopRouter = router?.subscribe(listener);
        }
        listener();
      };

      const stopBridge = bridge.subscribe(follow);
      follow();
      return () => {
        stopBridge();
        stopRouter?.();
      };
    },
    [bridge]
  );

  const read = () => {
    const state = bridge.app?.router.state;
    if (!state) return false;
    return state.navigation.state !== 'idle' || state.revalidation !== 'idle';
  };

  return useSyncExternalStore(subscribe, read, () => false);
}

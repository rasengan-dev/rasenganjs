// What the interface reads from the bridge and from the router, as React
// hooks. Both stores give a new value only when something changed, which
// `useSyncExternalStore` needs.
import { useCallback, useSyncExternalStore } from 'react';
import type {
  DevtoolsApp,
  DevtoolsBridge,
  DevtoolsError,
  DevtoolsEvent,
} from '../bridge.js';
import {
  getDataRequests,
  subscribeDataRequests,
  type DataRequest,
} from './timings.js';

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
 * Where the application is going while it is busy: the path of a navigation,
 * or of the page for a revalidation such as the one the bridge starts when a
 * file of the server changes. `null` while idle, and while the application
 * has not started.
 */
export function useBusy(bridge: DevtoolsBridge): string | null {
  const subscribe = useRouterSubscribe(bridge);

  // A string: `useSyncExternalStore` compares snapshots with `Object.is`
  const read = () => {
    const state = bridge.app?.router.state;
    if (!state) return null;
    const { navigation } = state;
    if (navigation.state !== 'idle') {
      return navigation.location.pathname + navigation.location.search;
    }
    if (state.revalidation !== 'idle') {
      return state.location.pathname + state.location.search;
    }
    return null;
  };

  return useSyncExternalStore(subscribe, read, () => null);
}

/**
 * Subscribes to the bridge and to the router it gives. The router appears
 * once the application has started, after the interface mounted: follow the
 * bridge, then its router.
 */
function useRouterSubscribe(bridge: DevtoolsBridge) {
  return useCallback(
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
}

/** The application, once it has started: the bridge says when it does. */
export function useApp(bridge: DevtoolsBridge): DevtoolsApp | undefined {
  const subscribe = useCallback(
    (listener: () => void) => bridge.subscribe(listener),
    [bridge]
  );
  return useSyncExternalStore(
    subscribe,
    () => bridge.app,
    () => bridge.app
  );
}

/** The state of the router, once the application has started. */
export function useRouterState(
  bridge: DevtoolsBridge
): DevtoolsApp['router']['state'] | null {
  const subscribe = useRouterSubscribe(bridge);
  const read = () => bridge.app?.router.state ?? null;
  return useSyncExternalStore(subscribe, read, () => null);
}

/** The events of the bridge, from the oldest to the latest. */
export function useEvents(bridge: DevtoolsBridge): readonly DevtoolsEvent[] {
  const subscribe = useCallback(
    (listener: () => void) => bridge.subscribe(listener),
    [bridge]
  );
  return useSyncExternalStore(
    subscribe,
    () => bridge.events.entries,
    () => bridge.events.entries
  );
}

/** The data requests the browser made, with their `Server-Timing`. */
export function useDataRequests(): readonly DataRequest[] {
  return useSyncExternalStore(
    subscribeDataRequests,
    getDataRequests,
    getDataRequests
  );
}

/*
 * Test helpers for the browser engine tests adapted from React Router 8.5.5
 * (packages/react-router/__tests__/router/utils/), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import {
  createMemoryHistory,
  type MemoryHistory,
} from '../../client/history.js';
import {
  createRouter,
  type ClientRoute,
  type RouterInit,
  type ShouldRevalidateFunction,
} from '../../client/router.js';
import type { Params } from '../../matcher/index.js';

/**
 * React Router's route objects, as the adapted tests write them: identifiers
 * optional, and `loader: true` for a loader the test answers.
 */
export interface TestRoute {
  id?: string;
  path?: string;
  index?: boolean;
  caseSensitive?: boolean;
  children?: TestRoute[];
  loader?: true | ClientRoute['loader'];
  /** With `loader: true`: the loader also runs on hydration. */
  hydrate?: boolean;
  hasErrorBoundary?: boolean;
  shouldRevalidate?: ShouldRevalidateFunction;
  lazy?: ClientRoute['lazy'];
}

/** One call of a loader the test answers. */
export interface LoaderCall {
  request: Request;
  params: Params;
  signal: AbortSignal;
  resolve(value: unknown): Promise<void>;
  reject(error: unknown): Promise<void>;
}

export type IdentifiedRoute = ClientRoute;

/**
 * Gives each route without an identifier the one React Router would: its
 * position in the tree (`0`, `0-1`). The routes given are not changed.
 * `loader: true` is left out: `createTestRouter()` replaces it.
 */
export function withIds(
  routes: TestRoute[],
  parent: string[] = []
): ClientRoute[] {
  return routes.map((route, index) => {
    const treePath = [...parent, String(index)];
    const { loader, hydrate: _hydrate, ...rest } = route;
    return {
      ...rest,
      loader: typeof loader === 'function' ? loader : undefined,
      id: route.id ?? treePath.join('-'),
      children: route.children ? withIds(route.children, treePath) : undefined,
    };
  });
}

export async function tick() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

export function createDeferred<T = unknown>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * A router whose `loader: true` routes wait for the test: each call is kept in
 * `calls[routeId]`, and settles when the test resolves or rejects it.
 */
export function createTestRouter(
  options: Omit<RouterInit, 'routes' | 'history'> & {
    routes: TestRoute[];
    history?: MemoryHistory;
    initialEntries?: string[];
  }
) {
  const calls: Record<string, LoaderCall[]> = {};

  function attachLoaders(
    testRoutes: TestRoute[],
    routes: ClientRoute[]
  ): ClientRoute[] {
    return routes.map((route, index) => {
      const testRoute = testRoutes[index]!;
      const next: ClientRoute = {
        ...route,
        children:
          route.children && testRoute.children
            ? attachLoaders(testRoute.children, route.children)
            : route.children,
      };
      if (testRoute.loader === true) {
        const loader: ClientRoute['loader'] = ({ request, params }) => {
          const deferred = createDeferred();
          (calls[route.id] ??= []).push({
            request,
            params,
            signal: request.signal,
            async resolve(value) {
              deferred.resolve(value);
              await tick();
            },
            async reject(error) {
              deferred.reject(error);
              await tick();
            },
          });
          return deferred.promise;
        };
        if (testRoute.hydrate) loader.hydrate = true;
        next.loader = loader;
      }
      return next;
    });
  }

  const {
    routes: testRoutes,
    initialEntries,
    history: givenHistory,
    ...rest
  } = options;
  const history = givenHistory ?? createMemoryHistory({ initialEntries });
  const router = createRouter({
    ...rest,
    routes: attachLoaders(testRoutes, withIds(testRoutes)),
    history,
  });

  /** The last call of a route's loader. */
  function last(routeId: string): LoaderCall {
    const routeCalls = calls[routeId];
    if (!routeCalls?.length) {
      throw new Error(`The loader of "${routeId}" was not called`);
    }
    return routeCalls[routeCalls.length - 1]!;
  }

  /** How many times a route's loader was called. */
  function count(routeId: string): number {
    return calls[routeId]?.length ?? 0;
  }

  return { router, history, calls, last, count };
}

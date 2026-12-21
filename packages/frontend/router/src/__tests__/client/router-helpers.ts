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
import type { RouteTreeNode } from '../../matcher/index.js';
import {
  createRouterWithLoader,
  type LoadedNavigation,
  type LoadNavigationArgs,
  type RouterInit,
} from '../../client/router.js';

/** React Router's route objects, as the adapted tests write them: identifiers optional. */
export interface TestRoute {
  id?: string;
  path?: string;
  index?: boolean;
  caseSensitive?: boolean;
  children?: TestRoute[];
}

export type IdentifiedRoute = Omit<TestRoute, 'children'> &
  RouteTreeNode & { children?: IdentifiedRoute[] };

/**
 * Gives each route without an identifier the one React Router would: its
 * position in the tree (`0`, `0-1`). The routes given are not changed.
 */
export function withIds(
  routes: TestRoute[],
  parent: string[] = []
): IdentifiedRoute[] {
  return routes.map((route, index) => {
    const treePath = [...parent, String(index)];
    return {
      ...route,
      id: route.id ?? treePath.join('-'),
      children: route.children ? withIds(route.children, treePath) : undefined,
    };
  });
}

export async function tick() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

export function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** A navigation whose data the test gives, as React Router's tests do with loaders. */
export interface PendingLoad {
  args: LoadNavigationArgs<IdentifiedRoute>;
  resolve(loaded: LoadedNavigation): void;
  reject(error: unknown): void;
}

/**
 * A router whose navigations wait for the test: each navigation to a path
 * listed in `slowPaths` stays `loading` until its `PendingLoad` resolves; the
 * others commit at once, as with the engine of ticket 11.
 */
export function createTestRouter(
  init: Omit<RouterInit<IdentifiedRoute>, 'routes'> & { routes: TestRoute[] },
  slowPaths: string[] = []
) {
  const loads: PendingLoad[] = [];
  const router = createRouterWithLoader(
    { ...init, routes: withIds(init.routes) },
    (args) => {
      if (!slowPaths.includes(args.location.pathname)) return null;
      const deferred = createDeferred<LoadedNavigation>();
      loads.push({ args, resolve: deferred.resolve, reject: deferred.reject });
      return deferred.promise;
    }
  );
  return { router, loads };
}

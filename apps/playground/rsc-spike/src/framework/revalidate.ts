import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * What a running server action asked to re-render.
 * - `null`: nothing (the default): the response carries the result only.
 * - `'all'`: every route of the current page, React Router's own default.
 * - a set of route ids: only those routes; their parents are not rendered.
 */
export type RevalidationScope = { routes: null | 'all' | Set<string> };

const storage = new AsyncLocalStorage<RevalidationScope>();

/** Runs a server action with an empty revalidation scope. */
export function runInActionScope<T>(scope: RevalidationScope, fn: () => T): T {
  return storage.run(scope, fn);
}

/**
 * Called from a server action to re-render part of the current page.
 * `revalidate()` re-renders every route; `revalidate('home')` only the
 * route with that id. Calls add up; `'all'` wins.
 */
export function revalidate(...routeIds: string[]): void {
  const scope = storage.getStore();
  if (!scope)
    throw new Error('revalidate() can only be called inside a server action');

  if (routeIds.length === 0) {
    scope.routes = 'all';
    return;
  }
  if (scope.routes === 'all') return;

  scope.routes ??= new Set();
  for (const id of routeIds) scope.routes.add(id);
}

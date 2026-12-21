import {
  createMatcher,
  type Matcher,
  type RouteTreeNode,
} from '../matcher/matcher.js';

/**
 * A route whose `lazy()` gives the rest of its properties, once loaded. The
 * React Router routes that `rasengan` builds have this shape.
 */
export interface LazyRoute {
  id?: string;
  path?: string;
  index?: boolean;
  caseSensitive?: boolean;
  lazy?: unknown;
  children?: LazyRoute[];
}

// One matcher per tree, compiled on the first call
const matchers = new WeakMap<object, Matcher<RouteTreeNode & LazyRoute>>();

/**
 * Loads the lazy routes of the branch that answers a location, before the
 * first render: each matched route gets the properties its `lazy()` gives, and
 * loses `lazy`, so that rendering never waits for it.
 *
 * @param location A pathname, or a location object (`window.location`).
 * @param routes The route tree, matched with the router's matcher.
 */
export async function preloadMatches(
  location: string | { pathname?: string },
  routes: LazyRoute[]
): Promise<void> {
  let matcher = matchers.get(routes);
  if (!matcher) {
    // The matcher reads neither `id` nor `lazy`
    matcher = createMatcher(routes as (RouteTreeNode & LazyRoute)[]);
    matchers.set(routes, matcher);
  }

  const pathname =
    typeof location === 'string' ? location : (location.pathname ?? '/');
  const matches = matcher.match(pathname);
  if (!matches) return;

  await Promise.all(
    matches.map(async ({ route }) => {
      if (typeof route.lazy === 'function') {
        const resolved = await (route.lazy as () => Promise<object>)();

        Object.assign(route, resolved);

        // Without lazy, rendering never suspends on this route again
        delete route.lazy;
      }
    })
  );
}

/*
 * Test helpers for the tests adapted from React Router 8.5.5,
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import {
  matchRoutes as matchRouteTree,
  type RouteMatch,
  type RouteTreeNode,
} from '../../matcher/index.js';

/** React Router's route objects, as the adapted tests write them: without identifiers. */
export type RouteObject = {
  id?: string;
  path?: string;
  index?: boolean;
  caseSensitive?: boolean;
  element?: unknown;
  children?: RouteObject[];
};

type IdentifiedRoute = RouteObject & RouteTreeNode;

/**
 * React Router's `matchRoutes()`, answered by our matcher. The type of the
 * route tree requires an identifier on every route, but the matcher never reads
 * it, so the routes of React Router's tests are passed as they are.
 */
export function matchRoutes(
  routes: RouteObject[],
  location: string | { pathname: string },
  basename?: string
): RouteMatch<IdentifiedRoute>[] | null {
  const pathname = typeof location === 'string' ? location : location.pathname;
  return matchRouteTree(routes as IdentifiedRoute[], pathname, basename);
}

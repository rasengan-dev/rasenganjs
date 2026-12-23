/*
 * Adapted from React Router 8.5.5 (packages/react-router/lib/router/utils.ts:
 * flattenRoutes, explodeOptionalSegments, rankRouteBranches, computeScore,
 * matchRouteBranch, getPathContributingMatches, getResolveToMatches),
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
  assertOptionalSegmentLimit,
  compilePath,
  countOptionalSegments,
  decodePath,
  invariant,
  joinPaths,
  matchCompiledPath,
  normalizePathname,
  parsePath,
  stripBasename,
  type CompiledPathParam,
  type Params,
} from './paths.js';

/**
 * A route of the route tree, as the matcher reads it (RFC-0018, section 4).
 *
 * - `path` is relative to the parent route, or absolute when it starts with the
 *   full path of its parents. Without a path, the route is a layout that adds
 *   nothing to the URL.
 * - An index route (`index: true`) answers its parent's path, and has no children.
 */
export interface RouteTreeNode {
  /** The stable identifier of the route ([Decision 0026]). */
  id: string;
  path?: string;
  index?: boolean;
  /** Match static segments with their case. Off by default. */
  caseSensitive?: boolean;
  children?: RouteTreeNode[];
}

/** One route of a matched branch. */
export interface RouteMatch<Route extends RouteTreeNode = RouteTreeNode> {
  route: Route;
  /** The parameters of this route and of every route above it. */
  params: Params;
  /** The part of the pathname this route matched, from the root. */
  pathname: string;
  /** The part of the pathname that children resolve against (without the catch-all). */
  pathnameBase: string;
}

/** The compiled route tree. */
export interface Matcher<Route extends RouteTreeNode = RouteTreeNode> {
  /**
   * Returns the branch that answers a pathname, from the root to the leaf, or
   * `null` when no route does. The pathname may carry a search and a hash,
   * which are ignored. With a base path, a pathname outside it matches nothing.
   */
  match(pathname: string, basename?: string): RouteMatch<Route>[] | null;
}

interface RouteMeta<Route extends RouteTreeNode> {
  relativePath: string;
  caseSensitive: boolean;
  childrenIndex: number;
  route: Route;
  matcher?: RegExp;
  compiledParams?: CompiledPathParam[];
}

interface RouteBranch<Route extends RouteTreeNode> {
  path: string;
  score: number;
  routesMeta: RouteMeta<Route>[];
}

// An absolute child path starts with its parent path at a segment boundary, so
// "/users" is not a child of "/user". "/files*" is the old form of "/files/*".
function isAbsoluteChildPath(path: string, parentPath: string) {
  const rest = path.slice(parentPath.length);
  return (
    path.startsWith(parentPath) &&
    (parentPath.endsWith('/') ||
      rest === '' ||
      rest === '*' ||
      rest.startsWith('/'))
  );
}

/**
 * Expands the optional segments of a path into every path they allow, the
 * longest first. `/one/:two?/three` gives `/one/:two/three` and `/one/three`.
 */
export function explodeOptionalSegments(path: string): string[] {
  const segments = path.split('/');
  if (segments.length === 0) return [];

  const [first = '', ...rest] = segments;

  // An optional segment ends with "?"
  const isOptional = first.endsWith('?');
  const required = first.replace(/\?$/, '');

  if (rest.length === 0) {
    // An empty string stands for the optional segment left out
    return isOptional ? [required, ''] : [required];
  }

  const restExploded = explodeOptionalSegments(rest.join('/'));

  const result: string[] = [];

  // Every child path with this segment first, then without it, so that a
  // parent's optional segment is preferred present before deeper ones are
  result.push(
    ...restExploded.map((subpath) =>
      subpath === '' ? required : [required, subpath].join('/')
    )
  );

  if (isOptional) {
    result.push(...restExploded);
  }

  // An absolute path gives "/", not an empty segment
  return result.map((exploded) =>
    path.startsWith('/') && exploded === '' ? '/' : exploded
  );
}

function flattenRoutes<Route extends RouteTreeNode>(
  routes: Route[],
  branches: RouteBranch<Route>[] = [],
  parentsMeta: RouteMeta<Route>[] = [],
  parentPath = '',
  parentHasOptionalSegments = false
): RouteBranch<Route>[] {
  const flattenRoute = (
    route: Route,
    index: number,
    hasParentOptionalSegments = parentHasOptionalSegments,
    relativePath?: string
  ) => {
    const meta: RouteMeta<Route> = {
      relativePath:
        relativePath === undefined ? route.path || '' : relativePath,
      caseSensitive: route.caseSensitive === true,
      childrenIndex: index,
      route,
    };

    if (meta.relativePath.startsWith('/')) {
      const isValid = isAbsoluteChildPath(meta.relativePath, parentPath);
      if (!isValid && hasParentOptionalSegments) {
        // Under a parent with optional segments, some expanded variants cannot
        // match by design: drop them instead of failing
        return;
      }
      invariant(
        isValid,
        `Absolute route path "${meta.relativePath}" nested under path ` +
          `"${parentPath}" is not valid. An absolute child route path ` +
          `must start with the combined path of all its parent routes.`
      );

      meta.relativePath = meta.relativePath.slice(parentPath.length);
    }

    const path = joinPaths([parentPath, meta.relativePath]);
    const routesMeta = parentsMeta.concat(meta);

    // Children first, so that they come before their parent in the flat list
    if (route.children && route.children.length > 0) {
      invariant(
        route.index !== true,
        `Index routes must not have child routes. Please remove ` +
          `all child routes from route path "${path}".`
      );
      flattenRoutes(
        route.children as Route[],
        branches,
        routesMeta,
        path,
        hasParentOptionalSegments
      );
    }

    // A route without a path only matches through its children, unless it is
    // an index route
    if (route.path == null && !route.index) {
      return;
    }

    branches.push({
      path,
      score: computeScore(path, route.index),
      routesMeta: routesMeta.map((meta, i) => {
        const [matcher, compiledParams] = compilePath(
          meta.relativePath,
          meta.caseSensitive,
          i === routesMeta.length - 1
        );
        return { ...meta, matcher, compiledParams };
      }),
    });
  };

  routes.forEach((route, index) => {
    let optionalSegments = countOptionalSegments(route.path);
    for (const meta of parentsMeta) {
      optionalSegments += countOptionalSegments(meta.route.path);
    }
    assertOptionalSegmentLimit(optionalSegments, route.path ?? '');

    if (route.path === '' || !route.path?.includes('?')) {
      flattenRoute(route, index);
    } else {
      const paths = explodeOptionalSegments(route.path);
      // Absolute variants that do not fit the parent path are dropped. When the
      // parents have no optional segment and no variant fits, the first one
      // throws instead.
      const discardInvalid =
        parentHasOptionalSegments ||
        !route.path.startsWith('/') ||
        paths.some((path) => isAbsoluteChildPath(path, parentPath));
      for (const exploded of paths) {
        flattenRoute(route, index, discardInvalid, exploded);
      }
    }
  });

  return branches;
}

const paramRe = /^:[\w-]+$/;
const partialParamRe = /^:[\w-]+/;
const partialDynamicSegmentValue = 3.5;
const dynamicSegmentValue = 3;
const indexRouteValue = 2;
const emptySegmentValue = 1;
const staticSegmentValue = 10;
const splatPenalty = -2;
const isSplat = (s: string) => s === '*';

/**
 * The score of a branch: the number of its segments, plus 10 per static
 * segment, 3 per dynamic segment (3.5 with a suffix), 1 per empty segment, 2
 * for an index route, and minus 2 for a catch-all.
 */
export function computeScore(path: string, index: boolean | undefined): number {
  const segments = path.split('/');
  let initialScore = segments.length;
  if (segments.some(isSplat)) {
    initialScore += splatPenalty;
  }

  if (index) {
    initialScore += indexRouteValue;
  }

  return segments
    .filter((s) => !isSplat(s))
    .reduce(
      (score, segment) =>
        score +
        (paramRe.test(segment)
          ? dynamicSegmentValue
          : partialParamRe.test(segment)
            ? partialDynamicSegmentValue
            : segment === ''
              ? emptySegmentValue
              : staticSegmentValue),
      initialScore
    );
}

function compareIndexes(a: number[], b: number[]): number {
  const siblings =
    a.length === b.length && a.slice(0, -1).every((n, i) => n === b[i]);

  // Siblings with the same score keep their definition order; other routes
  // with the same score are not ordered by position
  return siblings ? a[a.length - 1]! - b[b.length - 1]! : 0;
}

function rankRouteBranches<Route extends RouteTreeNode>(
  branches: RouteBranch<Route>[]
): void {
  branches.sort((a, b) =>
    a.score !== b.score
      ? b.score - a.score
      : compareIndexes(
          a.routesMeta.map((meta) => meta.childrenIndex),
          b.routesMeta.map((meta) => meta.childrenIndex)
        )
  );
}

function matchRouteBranch<Route extends RouteTreeNode>(
  branch: RouteBranch<Route>,
  pathname: string
): RouteMatch<Route>[] | null {
  const { routesMeta } = branch;

  const matchedParams: Params = {};
  let matchedPathname = '/';
  const matches: RouteMatch<Route>[] = [];
  for (let i = 0; i < routesMeta.length; ++i) {
    const meta = routesMeta[i]!;
    const end = i === routesMeta.length - 1;
    const remainingPathname =
      matchedPathname === '/'
        ? pathname
        : pathname.slice(matchedPathname.length) || '/';
    const match = matchCompiledPath(
      { path: meta.relativePath, caseSensitive: meta.caseSensitive, end },
      remainingPathname,
      meta.matcher!,
      meta.compiledParams!
    );

    if (!match) {
      return null;
    }

    Object.assign(matchedParams, match.params);

    matches.push({
      // Every match of a branch shares the same parameters object
      params: matchedParams,
      pathname: joinPaths([matchedPathname, match.pathname]),
      pathnameBase: normalizePathname(
        joinPaths([matchedPathname, match.pathnameBase])
      ),
      route: meta.route,
    });

    if (match.pathnameBase !== '/') {
      matchedPathname = joinPaths([matchedPathname, match.pathnameBase]);
    }
  }

  return matches;
}

/**
 * Compiles a route tree into a matcher, once. Throws on an invalid tree: an
 * index route with children, an absolute path outside its parent's path, more
 * than 12 optional segments on one branch.
 */
export function createMatcher<Route extends RouteTreeNode>(
  routes: Route[]
): Matcher<Route> {
  const branches = flattenRoutes(routes);
  rankRouteBranches(branches);

  return {
    match(location: string, basename = '/') {
      const pathname = stripBasename(
        parsePath(location).pathname || '/',
        basename
      );

      if (pathname == null) {
        return null;
      }

      const decoded = decodePath(pathname);
      for (const branch of branches) {
        const matches = matchRouteBranch(branch, decoded);
        if (matches) return matches;
      }

      return null;
    },
  };
}

/**
 * Matches a pathname against a route tree without keeping the compiled tree.
 * Prefer `createMatcher()` when the same tree answers several pathnames.
 */
export function matchRoutes<Route extends RouteTreeNode>(
  routes: Route[],
  pathname: string,
  basename = '/'
): RouteMatch<Route>[] | null {
  return createMatcher(routes).match(pathname, basename);
}

/**
 * The matches that add to the path. Index routes and layouts without a path do
 * not, so that moving a page into one does not change where its relative
 * links point.
 */
export function getPathContributingMatches<T extends RouteMatch>(
  matches: T[]
): T[] {
  return matches.filter(
    (match, index) =>
      index === 0 || (match.route.path && match.route.path.length > 0)
  );
}

/**
 * The base paths to give `resolveTo()` for a branch. The leaf keeps its full
 * pathname, catch-all included, so that a link to "." stays on the current path.
 */
export function getResolveToMatches<T extends RouteMatch>(
  matches: T[]
): string[] {
  const pathMatches = getPathContributingMatches(matches);

  return pathMatches.map((match, idx) =>
    idx === pathMatches.length - 1 ? match.pathname : match.pathnameBase
  );
}

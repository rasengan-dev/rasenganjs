/*
 * Adapted from React Router 8.5.5 (packages/react-router/lib/router/utils.ts,
 * history.ts, navigation.ts and url.ts), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */

/** Parameters of a matched path: one entry per dynamic segment, `*` for the catch-all. */
export type Params = Record<string, string | undefined>;

/** A location without its origin. */
export interface Path {
  pathname: string;
  search: string;
  hash: string;
}

/** A link destination: a string, or the parts of a path. */
export type To = string | Partial<Path>;

/** A pattern to match a pathname against. */
export interface PathPattern {
  /** The pattern: static segments, `:name`, `:name?`, `segment?`, and a final `*`. */
  path: string;
  /** Match static segments with their case. Off by default. */
  caseSensitive?: boolean;
  /** Match the whole pathname (`true`, the default) or only its start. */
  end?: boolean;
}

/** How a pattern matched a pathname. */
export interface PathMatch {
  /** The values of the dynamic segments. */
  params: Params;
  /** The part of the pathname that matched. */
  pathname: string;
  /** The part of the pathname that matched before the catch-all: children resolve against it. */
  pathnameBase: string;
  /** The pattern that matched. */
  pattern: PathPattern;
}

export interface CompiledPathParam {
  paramName: string;
  isOptional?: boolean;
}

/** Each optional segment doubles the branches of a route, so their number is limited. */
export const MAX_OPTIONAL_PATH_SEGMENTS = 12;

const ABSOLUTE_URL_REGEX = /^(?:[a-z][a-z0-9+.-]*:|[\\/]{2})/i;

export function invariant(value: unknown, message: string): asserts value {
  if (value === false || value === null || typeof value === 'undefined') {
    throw new Error(message);
  }
}

/** Writes a warning to the console when `cond` is false. */
export function warning(cond: unknown, message: string): void {
  if (!cond && typeof console !== 'undefined') console.warn(message);
}

function splatWarning(path: string): string {
  return (
    `Route path "${path}" will be treated as if it were ` +
    `"${path.replace(/\*$/, '/*')}" because the \`*\` character must ` +
    `always follow a \`/\` in the pattern. To get rid of this warning, ` +
    `please change the route path to "${path.replace(/\*$/, '/*')}".`
  );
}

/** Splits a path into its pathname, search and hash. */
export function parsePath(path: string): Partial<Path> {
  const parsedPath: Partial<Path> = {};

  if (path) {
    const hashIndex = path.indexOf('#');
    if (hashIndex >= 0) {
      parsedPath.hash = path.substring(hashIndex);
      path = path.substring(0, hashIndex);
    }

    const searchIndex = path.indexOf('?');
    if (searchIndex >= 0) {
      parsedPath.search = path.substring(searchIndex);
      path = path.substring(0, searchIndex);
    }

    if (path) {
      parsedPath.pathname = path;
    }
  }

  return parsedPath;
}

export const removeDoubleSlashes = (path: string): string =>
  path.replace(/[\\/]{2,}/g, '/');

export const joinPaths = (paths: string[]): string =>
  removeDoubleSlashes(paths.join('/'));

/** Removes the trailing slashes of a path, keeping at least `minLength` characters. */
export function removeTrailingSlash(path: string, minLength = 0): string {
  let end = path.length;
  while (end > minLength && path.charCodeAt(end - 1) === 47) {
    end--;
  }
  return end === path.length ? path : path.slice(0, end);
}

export const normalizePathname = (pathname: string): string =>
  removeTrailingSlash(pathname).replace(/^\/*/, '/');

export const normalizeSearch = (search: string): string =>
  !search || search === '?'
    ? ''
    : search.startsWith('?')
      ? search
      : '?' + search;

export const normalizeHash = (hash: string): string =>
  !hash || hash === '#' ? '' : hash.startsWith('#') ? hash : '#' + hash;

/**
 * Decodes each segment of a pathname on its own. An encoded `/` (`%2F`) stays
 * encoded, so it never splits a segment in two. A malformed pathname is
 * returned as it is.
 */
export function decodePath(value: string): string {
  try {
    return value
      .split('/')
      .map((segment) => decodeURIComponent(segment).replace(/\//g, '%2F'))
      .join('/');
  } catch (error) {
    warning(
      false,
      `The URL path "${value}" could not be decoded because it is a ` +
        `malformed URL segment. This is probably due to a bad percent ` +
        `encoding (${error}).`
    );

    return value;
  }
}

/**
 * Removes the base path from a pathname, ignoring case. Returns `null` when the
 * pathname is not under the base path.
 */
export function stripBasename(
  pathname: string,
  basename: string
): string | null {
  if (basename === '/') return pathname;

  if (!pathname.toLowerCase().startsWith(basename.toLowerCase())) {
    return null;
  }

  // A base path with a trailing slash keeps it: the trailing slash stays in
  // the application's control.
  const startIndex = basename.endsWith('/')
    ? basename.length - 1
    : basename.length;
  const nextChar = pathname.charAt(startIndex);
  if (nextChar && nextChar !== '/') {
    return null;
  }

  return pathname.slice(startIndex) || '/';
}

function countOptionalSegments(path: string | undefined): number {
  return path ? path.split('?').length - 1 : 0;
}

export function assertOptionalSegmentLimit(count: number, path: string): void {
  invariant(
    count <= MAX_OPTIONAL_PATH_SEGMENTS,
    `Route path ${JSON.stringify(path)} exceeds the limit of ` +
      `${MAX_OPTIONAL_PATH_SEGMENTS} optional segments, counting its parent routes.`
  );
}

export { countOptionalSegments };

/**
 * Compiles a pattern into a regular expression and the list of its parameters.
 * A trailing `*` that does not follow a `/` is read as `/*`.
 */
export function compilePath(
  path: string,
  caseSensitive = false,
  end = true
): [RegExp, CompiledPathParam[]] {
  warning(
    path === '*' || !path.endsWith('*') || path.endsWith('/*'),
    splatWarning(path)
  );

  const params: CompiledPathParam[] = [];
  let regexpSource =
    '^' +
    path
      .replace(/\/*\*?$/, '') // The trailing / and /* are handled below
      .replace(/^\/*/, '/') // Always one leading /
      .replace(/[\\.*+^${}|()[\]]/g, '\\$&') // Escape the special characters
      .replace(
        /\/:([\w-]+)(\?)?/g,
        (
          match: string,
          paramName: string,
          isOptional: string | undefined,
          index: number,
          str: string
        ) => {
          params.push({ paramName, isOptional: isOptional != null });

          if (isOptional) {
            const nextChar = str.charAt(index + match.length);
            if (nextChar && nextChar !== '/') {
              return '/([^\\/]*)';
            }

            return '(?:/([^\\/]*))?';
          }

          return '/([^\\/]+)';
        }
      ) // Dynamic segment
      .replace(/\/((?:[^/?()[\]*^\\]|\\.)+)\?(?=\/|$|\()/g, '(?:/$1)?'); // Optional static segment

  if (path.endsWith('*')) {
    params.push({ paramName: '*' });
    regexpSource +=
      path === '*' || path === '/*'
        ? '(.*)$' // The first / is already matched: match the rest
        : '(?:\\/(.+)|\\/*)$'; // The / is not part of params["*"]
  } else if (end) {
    // Matching to the end ignores trailing slashes
    regexpSource += '\\/*$';
  } else if (path !== '' && path !== '/') {
    // A partial match must stop at the end of a segment: a word boundary would
    // also stop inside "/user-preferences", since "-" is a boundary.
    regexpSource += '(?:(?=\\/|$))';
  }

  const matcher = new RegExp(regexpSource, caseSensitive ? undefined : 'i');

  return [matcher, params];
}

export function matchCompiledPath(
  pattern: PathPattern,
  pathname: string,
  matcher: RegExp,
  compiledParams: CompiledPathParam[]
): PathMatch | null {
  const match = pathname.match(matcher);
  if (!match) return null;

  const matchedPathname = match[0];
  let pathnameBase = removeTrailingSlash(matchedPathname, 1);
  const captureGroups = match.slice(1);
  const params: Params = {};

  compiledParams.forEach(({ paramName, isOptional }, index) => {
    // The base path is computed from the raw catch-all value, before decoding
    if (paramName === '*') {
      const splatValue = captureGroups[index] || '';
      pathnameBase = removeTrailingSlash(
        matchedPathname.slice(0, matchedPathname.length - splatValue.length),
        1
      );
    }

    const value = captureGroups[index];
    if (isOptional && !value) {
      params[paramName] = undefined;
    } else {
      params[paramName] = (value || '').replace(/%2F/g, '/');
    }
  });

  return {
    params,
    pathname: matchedPathname,
    pathnameBase,
    pattern,
  };
}

/**
 * Matches a pathname against one pattern. A string pattern matches the whole
 * pathname, without case.
 *
 * Throws when the pattern has more than 12 optional segments.
 */
export function matchPath(
  pattern: PathPattern | string,
  pathname: string
): PathMatch | null {
  if (typeof pattern === 'string') {
    pattern = { path: pattern, caseSensitive: false, end: true };
  }

  const { path } = pattern;
  if (countOptionalSegments(path) > MAX_OPTIONAL_PATH_SEGMENTS) {
    throw new Error(
      `Path pattern ${JSON.stringify(path)} exceeds the limit of ${MAX_OPTIONAL_PATH_SEGMENTS} optional segments.`
    );
  }

  const [matcher, compiledParams] = compilePath(
    path,
    pattern.caseSensitive,
    pattern.end
  );

  return matchCompiledPath(pattern, pathname, matcher, compiledParams);
}

const PATH_PARAM_OVERESCAPED: Record<string, string> = {
  '%24': '$',
  '%26': '&',
  '%2B': '+',
  '%2C': ',',
  '%3A': ':',
  '%3B': ';',
  '%3D': '=',
  '%40': '@',
};

/**
 * Encodes a parameter for one path segment. Characters that would change the
 * structure of the URL (`/ ? # %`, spaces, non-ASCII) are escaped; the
 * characters that a path segment allows as they are (`$ & + , ; = : @`) are
 * kept (RFC 3986, section 3.3).
 */
export function encodePathParam(value: string): string {
  return encodeURIComponent(value).replace(
    /%(?:24|26|2B|2C|3A|3B|3D|40)/g,
    (match) => PATH_PARAM_OVERESCAPED[match]!
  );
}

const DEFAULT_NAVIGATION_URL = new URL('http://localhost');

// Exactly two slashes followed by a host. More slashes, or a backslash after
// the first two, are read as external by browsers but never written on purpose.
const EXPLICIT_SLASHES_REGEX = /^\/\/[^\\/]/;

function hasExplicitSlashes(value: string): boolean {
  return EXPLICIT_SLASHES_REGEX.test(value.replace(/[\t\n\r]/g, ''));
}

function isExplicitUrl(destination: string, target: URL): boolean {
  if (destination.startsWith('//')) {
    return hasExplicitSlashes(destination);
  }

  const protocol = target.protocol.toLowerCase();
  if (!destination.toLowerCase().startsWith(protocol)) {
    return false;
  }

  const rest = destination.slice(protocol.length);
  return (
    target.host === '' || (rest.startsWith('//') && hasExplicitSlashes(rest))
  );
}

/**
 * Throws when a path that is meant to stay on the site would be read by the
 * browser as another site (`//host`, `\\host`, a scheme).
 */
export function validateDocumentNavigationTarget(destination: string): void {
  let normalized = destination.replace(/[\t\n\r]/g, '');
  let start = 0;
  while (normalized.charCodeAt(start) <= 32) start++;
  normalized = normalized.slice(start);

  if (!ABSOLUTE_URL_REGEX.test(normalized)) return;

  let target: URL;
  try {
    target = new URL(destination, DEFAULT_NAVIGATION_URL);
  } catch {
    // An invalid URL cannot navigate to another site
    return;
  }
  if (!isExplicitUrl(destination, target)) {
    throw new Error('External navigation is not allowed');
  }
}

function isSameOrigin(a: URL, b: URL): boolean {
  return (
    a.origin === b.origin &&
    (a.origin !== 'null' || (a.protocol === b.protocol && a.host === b.host))
  );
}

/**
 * Throws when a navigation of the router would leave the site, read against
 * `currentUrl`.
 *
 * - `reject` (a navigation): the destination as written (`original`) or as
 *   resolved is on another origin. The router navigates inside the
 *   application only; an external address goes through the document.
 * - `allow-explicit` (a redirect): a resolved destination on another origin is
 *   accepted only when it was written as a URL with its host, on that origin.
 *
 * Adapted from React Router 8.5.5 (lib/router/navigation.ts,
 * validateNavigationTarget).
 */
export function validateNavigationTarget(
  original: string | null,
  resolved: string,
  currentUrl: URL,
  policy: 'reject' | 'allow-explicit' = 'reject'
): void {
  let originalUrl: URL | null = null;
  try {
    originalUrl = original == null ? null : new URL(original, currentUrl);
  } catch {
    // An invalid destination cannot leave the site
  }
  const resolvedUrl = new URL(resolved, currentUrl);
  const resolvedIsExternal = !isSameOrigin(resolvedUrl, currentUrl);

  if (policy === 'reject') {
    if (
      (originalUrl != null && !isSameOrigin(originalUrl, currentUrl)) ||
      resolvedIsExternal
    ) {
      throw new Error('External navigation is not allowed');
    }
  } else if (
    resolvedIsExternal &&
    (originalUrl == null ||
      !isExplicitUrl(original!, originalUrl) ||
      !isSameOrigin(originalUrl, resolvedUrl))
  ) {
    throw new Error('External navigation is not allowed');
  }
}

/** Values to put in a pattern: `null` and `undefined` leave an optional segment out. */
export type GeneratePathParams = Record<
  string,
  string | number | boolean | null | undefined
>;

/**
 * Builds a path from a pattern and its parameters.
 *
 * Each named parameter is encoded for one path segment; the catch-all value is
 * written as it is. A missing required parameter throws. The result is always a
 * path on the site: leading separators never produce `//host`, and a scheme
 * brought by a parameter is escaped.
 */
export function generatePath(
  originalPath: string,
  params: GeneratePathParams = {}
): string {
  let path = originalPath;
  if (path.endsWith('*') && path !== '*' && !path.endsWith('/*')) {
    warning(false, splatWarning(path));
    path = path.replace(/\*$/, '/*');
  }

  // An absolute pattern gives an absolute path
  const prefix = path.startsWith('/') ? '/' : '';

  const stringify = (p: unknown) =>
    p == null ? '' : typeof p === 'string' ? p : String(p);

  const segments = path
    .split(/\/+/)
    .map((segment, index, array) => {
      const isLastSegment = index === array.length - 1;

      // The catch-all is only read as the last segment
      if (isLastSegment && segment === '*') {
        return stringify(params['*']);
      }

      const keyMatch = segment.match(/^:([\w-]+)(\??)(.*)/);
      if (keyMatch) {
        const [, key, optional, suffix] = keyMatch;
        const param = params[key!];
        invariant(optional === '?' || param != null, `Missing ":${key}" param`);
        return encodePathParam(stringify(param)) + suffix;
      }

      // An optional static segment is written without its marker
      return segment.replace(/\?$/g, '');
    })
    .filter((segment) => !!segment);

  // Leading separators must not produce a protocol-relative URL
  let result = (prefix + segments.join('/')).replace(/^[\\/]{2,}/, '/');
  if (!prefix && (path.startsWith(':') || path === '*')) {
    // Escape a scheme brought by the parameters of a relative pattern
    result = result.replace(/^([a-z][a-z0-9+.-]*):/i, '$1%3A');
  }
  validateDocumentNavigationTarget(result);
  return result;
}

function resolvePathname(relativePath: string, fromPathname: string): string {
  const segments = removeTrailingSlash(fromPathname).split('/');
  const relativeSegments = relativePath.split('/');

  relativeSegments.forEach((segment) => {
    if (segment === '..') {
      // Keep the root "" segment, so the pathname starts at /
      if (segments.length > 1) segments.pop();
    } else if (segment !== '.') {
      segments.push(segment);
    }
  });

  return segments.length > 1 ? segments.join('/') : '/';
}

/**
 * Resolves a destination against a pathname, the way URLs resolve: `..` goes up
 * one segment. Double slashes are collapsed.
 */
export function resolvePath(to: To, fromPathname = '/'): Path {
  let {
    pathname: toPathname,
    search = '',
    hash = '',
  } = typeof to === 'string' ? parsePath(to) : to;

  let pathname: string;
  if (toPathname) {
    toPathname = removeDoubleSlashes(toPathname);
    if (toPathname.startsWith('/') || toPathname.startsWith('\\')) {
      pathname = resolvePathname(toPathname.substring(1), '/');
    } else {
      pathname = resolvePathname(toPathname, fromPathname);
    }
  } else {
    pathname = fromPathname;
  }

  return {
    pathname,
    search: normalizeSearch(search),
    hash: normalizeHash(hash),
  };
}

function getInvalidPathError(
  char: string,
  field: string,
  dest: string,
  path: Partial<Path>
) {
  return (
    `Cannot include a '${char}' character in a manually specified ` +
    `\`to.${field}\` field [${JSON.stringify(path)}].  Please separate it out to the ` +
    `\`to.${dest}\` field. Alternatively you may provide the full path as ` +
    `a string in <Link to="..."> and the router will parse it for you.`
  );
}

/**
 * Resolves a link destination from inside the route tree.
 *
 * `routePathnames` holds the base path of each matched route that adds to the
 * path, from the root to the leaf (see `getResolveToMatches()`). By default,
 * each leading `..` goes up one route, not one URL segment; with
 * `isPathRelative`, `..` goes up one URL segment from `locationPathname`. A
 * destination without a pathname (only a search or a hash) stays on the
 * current pathname.
 */
export function resolveTo(
  toArg: To,
  routePathnames: string[],
  locationPathname: string,
  isPathRelative = false
): Path {
  let to: Partial<Path>;
  if (typeof toArg === 'string') {
    to = parsePath(toArg);
  } else {
    to = { ...toArg };

    invariant(
      !to.pathname || !to.pathname.includes('?'),
      getInvalidPathError('?', 'pathname', 'search', to)
    );
    invariant(
      !to.pathname || !to.pathname.includes('#'),
      getInvalidPathError('#', 'pathname', 'hash', to)
    );
    invariant(
      !to.search || !to.search.includes('#'),
      getInvalidPathError('#', 'search', 'hash', to)
    );
  }

  const isEmptyPath = toArg === '' || to.pathname === '';
  const toPathname = isEmptyPath ? '/' : to.pathname;

  let from: string;

  if (toPathname == null) {
    // Only a search or a hash: stay on the current pathname, not the route's
    from = locationPathname;
  } else {
    let routePathnameIndex = routePathnames.length - 1;

    // Relative to the route (the default): each leading ".." goes up one route
    if (!isPathRelative && toPathname.startsWith('..')) {
      const toSegments = toPathname.split('/');

      while (toSegments[0] === '..') {
        toSegments.shift();
        routePathnameIndex -= 1;
      }

      to.pathname = toSegments.join('/');
    }

    from = routePathnameIndex >= 0 ? routePathnames[routePathnameIndex]! : '/';
  }

  const path = resolvePath(to, from);

  // Keep the trailing slash of the destination, or of the current pathname
  // when the link points to the current path
  const hasExplicitTrailingSlash =
    toPathname && toPathname !== '/' && toPathname.endsWith('/');
  const hasCurrentTrailingSlash =
    (isEmptyPath || toPathname === '.') && locationPathname.endsWith('/');
  if (
    !path.pathname.endsWith('/') &&
    (hasExplicitTrailingSlash || hasCurrentTrailingSlash)
  ) {
    path.pathname += '/';
  }

  return path;
}

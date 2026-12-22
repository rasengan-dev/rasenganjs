// The types that depend on the application (RFC-0018, section 10; ticket 14):
// its paths, and the data of its routes. They are read from `Register`, which
// a generated file, or the application itself, fills by module augmentation.

import type { Params, Path } from '../matcher/paths.js';
import type { Serialize } from '../turbo-stream/serialize.js';

/**
 * What the application registers:
 *
 * ```ts
 * declare module 'rasengan' {
 *   interface Register {
 *     pages: { '/users/:id': { params: { id: string } } };
 *     routeModules: { 'users/[id]': typeof import('./users/[id].page') };
 *   }
 * }
 * ```
 *
 * `pages` holds the full pattern of each page, `routeModules` the module of
 * each route by route identifier. While a key is missing, the types that read
 * it accept anything.
 */
export interface Register {}

type AnyPages = Record<string, { params: Params }>;
type AnyRouteModules = Record<string, Record<string, unknown>>;

type Pages = Register extends { pages: infer P } ? P : AnyPages;
type RouteModules = Register extends { routeModules: infer M }
  ? M
  : AnyRouteModules;

/** The pattern of a page, such as `/users/:id`. */
export type PagePattern = keyof Pages & string;

/** The identifier of a route, such as `users/[id]`. */
export type RouteId = keyof RouteModules & string;

/** The params of a page, by its pattern. */
export type PageParams<Pattern extends PagePattern> = Pages[Pattern] extends {
  params: infer P;
}
  ? P
  : {};

// `:id` stands for any text, `:id.html` for any text followed by `.html`
type DynamicSegment<Name extends string> =
  Name extends `${string}.${infer Suffix}`
    ? `${string}.${Suffix}`
    : `${string}`;

// The forms of one segment, with its leading "/". An optional segment, and the
// catch-all, may be absent.
type SegmentPaths<Segment extends string> = Segment extends ''
  ? ''
  : Segment extends '*'
    ? '' | `/${string}`
    : Segment extends `:${infer Name}?`
      ? '' | `/${DynamicSegment<Name>}`
      : Segment extends `:${infer Name}`
        ? `/${DynamicSegment<Name>}`
        : Segment extends `${infer Name}?`
          ? '' | `/${Name}`
          : `/${Segment}`;

// Tail recursive, so that a long pattern stays within TypeScript's limits
type JoinSegments<
  Pattern extends string,
  Start extends string = '',
> = Pattern extends `${infer Segment}/${infer Rest}`
  ? JoinSegments<Rest, `${Start}${SegmentPaths<Segment>}`>
  : `${Start}${SegmentPaths<Pattern>}`;

/**
 * The paths a pattern matches, as a template literal type: `/users/:id` gives
 * `/users/${string}`. A dynamic segment accepts any text, "/" included.
 */
export type PathOf<Pattern extends string> = string extends Pattern
  ? string
  : Pattern extends string
    ? JoinSegments<Pattern> extends infer Joined extends string
      ? Joined extends ''
        ? '/'
        : Joined
      : never
    : never;

/** A path of the application; any string when no page is registered. */
export type PagePath = PathOf<PagePattern>;

type SearchOrHash = `?${string}` | `#${string}`;

type RelativePath = '.' | '..' | `./${string}` | `../${string}`;

/**
 * Where a navigation goes: a path of the application, with its search and its
 * hash, a relative path written with its dots (`./edit`, `..`), or a search or
 * a hash alone. Any string when no page is registered.
 */
export type NavigateTo =
  | PagePath
  | `${PagePath}${SearchOrHash}`
  | SearchOrHash
  | RelativePath
  | `${'.' | '..'}${SearchOrHash}`
  | (Omit<Partial<Path>, 'pathname'> & {
      pathname?: PagePath | RelativePath;
    });

/** Where a link goes: as a navigation, or an address outside the application. */
export type LinkTo =
  | NavigateTo
  | `${'http' | 'https'}://${string}`
  | `//${string}`
  | `${'mailto' | 'tel' | 'sms'}:${string}`;

// A param that takes any string also takes a number, written in the path
type ParamsInput<Params> = {
  [Name in keyof Params]: string extends NonNullable<Params[Name]>
    ? Params[Name] | number
    : Params[Name];
};

/** The params argument of `href()`: none, optional or required. */
export type HrefArgs<Pattern extends PagePattern> = [
  keyof PageParams<Pattern>,
] extends [never]
  ? []
  : {} extends PageParams<Pattern>
    ? [params?: ParamsInput<PageParams<Pattern>>]
    : [params: ParamsInput<PageParams<Pattern>>];

/**
 * The data of a route, from its loader (`typeof loader`): what the loader
 * returns, as it arrives in the browser. Any other type is given as it is.
 */
export type LoaderData<T> = T extends (...args: any[]) => infer R
  ? Serialize<Awaited<R>>
  : T;

/** The data of a registered route: `unknown` when its module has no loader. */
export type RouteLoaderData<Id extends RouteId> = RouteModules[Id] extends {
  loader: infer L extends (...args: any[]) => unknown;
}
  ? LoaderData<L>
  : unknown;

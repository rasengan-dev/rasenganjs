// Server loaders (RFC-0018, section 2, Decision 0029): `export const loader`
// in a page or layout module runs on the server, or at build time, and is
// removed from the client build by `removeServerExports()`.

import type { Context } from '@rasenganjs/futon';
import type { Metadata, MetadataWithoutTitleAndDescription } from './types.js';
import type { Serialize } from '../turbo-stream/serialize.js';

/** What a loader receives. */
export interface LoaderArgs {
  /** The params of the matched path. */
  params: Record<string, string | undefined>;
  /** The request of the page: for a data request, without `.data` and `_routes`. */
  request: Request;
  /**
   * The Futon context of the request: environment, runtime, workerd bindings,
   * what middleware stored. Absent at build time (static generation) and for
   * `Page.loader` in the browser.
   */
  context?: Context;
}

/** What a loader returns: the props of the component, and its metadata. */
export interface LoaderResult {
  props?: Record<string, unknown>;
  meta?: Metadata | MetadataWithoutTitleAndDescription;
  /** Kept for existing loaders: prefer `throw redirect(location)`. */
  redirect?: string;
}

/** A loader of a page or a layout. */
export type Loader<Result extends LoaderResult = LoaderResult> = (
  args: LoaderArgs
) => Result | Promise<Result>;

/**
 * Declares the server loader of a page or a layout, to export as `loader`:
 * `export const loader = defineLoader(async ({ params }) => ({ props }))`.
 * It runs on the server, or at build time, and never reaches the browser.
 * The function is returned as it is: `defineLoader()` only gives its types.
 */
export function defineLoader<Result extends LoaderResult>(
  loader: (args: LoaderArgs) => Result | Promise<Result>
): (args: LoaderArgs) => Promise<Result> {
  return loader as (args: LoaderArgs) => Promise<Result>;
}

type PropsOf<L> = L extends (...args: any[]) => infer R
  ? Awaited<R> extends { props?: infer P }
    ? undefined extends P
      ? NonNullable<P> | Record<string, never>
      : P
    : Record<string, never>
  : Record<string, never>;

/**
 * The props a page or a layout receives from its loader, as they arrive in the
 * browser (through turbo-stream: a `Date` stays a `Date`, a promise stays a
 * promise), with the params of the path:
 * `function User({ user }: PageProps<typeof loader>)`.
 */
export type PageProps<L extends (...args: any[]) => unknown = never> = ([
  L,
] extends [never]
  ? {}
  : Serialize<PropsOf<L>>) & {
  params: Record<string, string | undefined>;
};

// Client loaders (RFC-0020, section 2, Decision 0035): `export const
// clientLoader` in a page or layout module runs in the browser, in every
// rendering mode. It may call the route's server loader through
// `serverLoader()`.

/** Any server loader, for `ClientLoaderArgs<typeof loader>`. */
type AnyLoader = (args: LoaderArgs) => unknown;

/** What a server loader gives in the browser: its result, through turbo-stream. */
type ServerResultOf<L extends AnyLoader> = Serialize<Awaited<ReturnType<L>>>;

/** What a client loader may return: with `L`, the shape of the server loader. */
type ClientResultOf<L extends AnyLoader> = [L] extends [never]
  ? LoaderResult
  : ServerResultOf<L> & LoaderResult;

/**
 * What a client loader receives. With the type of the module's server loader,
 * `ClientLoaderArgs<typeof loader>`, it also receives `serverLoader()`.
 */
export type ClientLoaderArgs<L extends AnyLoader = never> = {
  /** The params of the matched path. */
  params: Record<string, string | undefined>;
  /** A request for the page URL, with the navigation's abort signal. */
  request: Request;
} & ([L] extends [never]
  ? {}
  : {
      /**
       * The data of the route's server loader: from the hydration data on the
       * first load, from the server otherwise.
       */
      serverLoader: () => Promise<ServerResultOf<L>>;
    });

/**
 * Any client loader, as the router reads it from a route module or a
 * component, before it knows its types.
 */
export type AnyClientLoader = ((args: never) => unknown) & {
  hydrate?: boolean;
};

/** A client loader of a page or a layout. */
export type ClientLoader<
  Result extends LoaderResult = LoaderResult,
  L extends AnyLoader = never,
> = ((args: ClientLoaderArgs<L>) => Promise<Result>) & {
  /** Run right after hydration, even when the server gave data for the route. */
  hydrate?: boolean;
};

/**
 * Declares the client loader of a page or a layout, to export as
 * `clientLoader`. It runs in the browser.
 *
 * Without a type argument, its result is inferred:
 * `export const clientLoader = defineClientLoader(async ({ params }) => ({ props }))`.
 *
 * With the type of the module's server loader, it receives `serverLoader()`,
 * and must return the shape the server loader returns, so that the page gets
 * the same props on the first load and afterwards:
 * `defineClientLoader<typeof loader>(async ({ serverLoader }) => serverLoader())`.
 *
 * The function is returned as it is: `defineClientLoader()` only gives its types.
 */
export function defineClientLoader<
  L extends AnyLoader = never,
  Result extends ClientResultOf<L> = ClientResultOf<L>,
>(
  loader: (args: ClientLoaderArgs<L>) => Result | Promise<Result>
): ClientLoader<Result, L> {
  return loader as ClientLoader<Result, L>;
}

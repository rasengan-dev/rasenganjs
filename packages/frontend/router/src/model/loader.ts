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

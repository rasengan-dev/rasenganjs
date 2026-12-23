import {
  resolveMetadata,
  type Metadata,
  type MetadataWithoutTitleAndDescription,
} from '@rasenganjs/router';

/**
 * The metadata of a branch, as the browser writes it after a navigation
 * (`resolveMetadata()`): for each tag, the value of the route closest to the
 * page, every layout of the branch included. It is all in `page`; `layout`
 * stays, empty, for the shape `HeadComponent` takes.
 *
 * @param routeIds The identifiers of the matched routes, from the root to the leaf.
 * @param loaderData The data of each route, by identifier.
 */
export function branchMetadata(
  routeIds: string[],
  loaderData: Record<string, unknown>
): { page: Metadata; layout: MetadataWithoutTitleAndDescription } {
  const { metadata } = resolveMetadata(
    routeIds.map((routeId) => ({
      routeId,
      meta: (loaderData[routeId] as { meta?: Metadata } | undefined)?.meta,
    }))
  );
  return { page: metadata, layout: {} };
}

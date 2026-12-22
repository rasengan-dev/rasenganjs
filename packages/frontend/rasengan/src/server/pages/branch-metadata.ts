import type {
  Metadata,
  MetadataWithoutTitleAndDescription,
} from '../../routing/types.js';

/**
 * The metadata of a branch: the leaf's (the page) and the root's (the layout
 * of its router), as their loaders gave it.
 *
 * @param routeIds The identifiers of the matched routes, from the root to the leaf.
 * @param loaderData The data of each route, by identifier.
 */
export function branchMetadata(
  routeIds: string[],
  loaderData: Record<string, unknown>
): { page: Metadata; layout: MetadataWithoutTitleAndDescription } {
  const metaOf = (id: string | undefined) =>
    ((id !== undefined &&
      (loaderData[id] as { meta?: Metadata } | undefined)?.meta) ||
      {}) as Metadata;

  return {
    page: metaOf(routeIds[routeIds.length - 1]),
    layout: metaOf(routeIds[0]),
  };
}

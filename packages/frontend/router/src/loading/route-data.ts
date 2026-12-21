// The data of one route: its loader's props and its metadata, merged with the
// metadata its component declares (RFC-0018, section 5). Moved from the React
// Router adapter of `rasengan` (`routing/utils/generate-routes.tsx`), so that
// `pages()` on the server and React Router's loaders in the browser give the
// same data, in the same shape.

import type {
  LoaderOptions,
  LoaderResponse,
  Metadata,
  MetadataWithoutTitleAndDescription,
  RouteLoaderFunction,
} from '../model/types.js';
import { redirect } from '../model/responses.js';

/** The metadata of a not-found route. */
export const notFoundMetadata: Metadata = {
  title: 'Not Found',
  description: 'Page not found',
};

/** What a route's data looks like once its loader ran. */
export type RouteData = Required<Pick<LoaderResponse, 'props'>> &
  Pick<LoaderResponse, 'meta' | 'source'>;

/**
 * Merges the metadata a loader returned with the metadata its component
 * declares, the loader's winning. A layout has no title nor description.
 */
export function mergeLoaderMetadata(
  responseMeta: Metadata | MetadataWithoutTitleAndDescription,
  meta: Metadata | MetadataWithoutTitleAndDescription,
  isLayout = false
): Metadata | MetadataWithoutTitleAndDescription {
  const mergedMetaData: Metadata | MetadataWithoutTitleAndDescription = {
    metaTags: [],
    links: [],
    openGraph: {
      url: '',
      image: '',
    },
    twitter: {
      card: 'summary_large_image',
      image: '',
      title: '',
    },
  };

  if (!isLayout) {
    // merge title and description
    (mergedMetaData as Metadata).title =
      (responseMeta as Metadata).title ?? (meta as Metadata).title;
    (mergedMetaData as Metadata).description =
      (responseMeta as Metadata).description ?? (meta as Metadata).description;
  }

  // merge openGraph datas
  mergedMetaData.openGraph = {
    ...meta.openGraph,
    ...responseMeta.openGraph,
  } as Metadata['openGraph'];

  // merge twitter data
  mergedMetaData.twitter = {
    ...meta.twitter,
    ...responseMeta.twitter,
  } as Metadata['twitter'];

  // merge elements of type <array> eg. metaTags and links
  const metaSet = new Set<string>();
  const linkSet = new Set<string>();

  if (meta.metaTags && Array.isArray(meta.metaTags)) {
    // Loop through the metaTags and add every key to the set
    for (const element of meta.metaTags) {
      metaSet.add((element.name ?? element.property) as string);
    }

    if (responseMeta.metaTags && Array.isArray(responseMeta.metaTags)) {
      // Loop through the responseMeta and check if the key is already in the set
      for (const element of responseMeta.metaTags) {
        if (metaSet.has((element.name ?? element.property) as string)) {
          // remove the element from the set
          metaSet.delete((element.name ?? element.property) as string);
        }

        mergedMetaData.metaTags!.push(element);
      }
    }

    // Loop through the remaining elements in the set
    for (const element of metaSet) {
      const metaElement = meta.metaTags.find((el) => el.name === element);

      if (metaElement) {
        mergedMetaData.metaTags!.push(metaElement);
      }
    }
  } else {
    mergedMetaData.metaTags = responseMeta.metaTags ?? [];
  }

  if (meta.links && Array.isArray(meta.links)) {
    // Loop through the links and add every key to the set
    for (const element of meta.links) {
      linkSet.add(element.rel);
    }

    if (responseMeta.links && Array.isArray(responseMeta.links)) {
      // Loop through the responseMeta and check if the key is already in the set
      for (const element of responseMeta.links) {
        if (linkSet.has(element.rel)) {
          // remove the element from the set
          linkSet.delete(element.rel);
        }

        mergedMetaData.links!.push(element);
      }
    }

    // Loop through the remaining elements in the set
    for (const element of linkSet) {
      const linkElement = meta.links.find((el) => el.rel === element);

      if (linkElement) {
        mergedMetaData.links!.push(linkElement);
      }
    }
  } else {
    mergedMetaData.links = responseMeta.links ?? [];
  }

  return mergedMetaData;
}

/** What `loadRouteData()` needs to know of a route. */
export interface RouteDataSource {
  loader?: RouteLoaderFunction;
  metadata?: Metadata | MetadataWithoutTitleAndDescription;
  isLayout?: boolean;
  source?: string;
}

/**
 * Runs a route's loader and gives its data: `{ props, meta, source }`, or a
 * redirect `Response` when the loader returns a `redirect` key. What the
 * loader throws (an error, `redirect()`, `notFound()`) is thrown again, for
 * the caller to answer.
 */
export async function loadRouteData(
  route: RouteDataSource,
  args: {
    params: Record<string, string | undefined>;
    request: Request;
    /** The Futon context of the request, when there is one. */
    context?: LoaderOptions['context'];
  }
): Promise<RouteData | Response> {
  const { loader, metadata, isLayout = false, source } = route;

  if (!loader) {
    return {
      props: {},
      meta: metadata,
      source,
    };
  }

  const response = await loader({
    params: args.params,
    request: args.request,
    context: args.context,
  });

  if (response.redirect) {
    return redirect(response.redirect);
  }

  return {
    props: response.props as RouteData['props'],
    meta: mergeLoaderMetadata(
      response.meta ?? {},
      (metadata ?? {}) as Metadata,
      isLayout
    ),
    source,
  };
}

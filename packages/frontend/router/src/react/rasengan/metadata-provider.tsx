// Moved from `rasengan` (routing/providers/metadata.tsx) by RFC-0018, ticket 13.
import { useEffect, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateMetadata } from '../../building/generate-metadata.js';
import { resolveMetadata } from '../../building/resolve-metadata.js';
import type { Metadata } from '../../model/types.js';
import { useLocation, useMatches } from '../hooks.js';

/** The marker of the tags the provider writes, removed on the next navigation. */
const MARKER = 'data-rg';

/**
 * Writes the metadata of the matched branch in the document's head after each
 * navigation, as the server writes it for the first page: one value by tag,
 * the one of the route closest to the page (`resolveMetadata()`). The tags of
 * the previous page, meta tags and links, are removed first.
 */
export function MetadataProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const matches = useMatches();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const { metadata } = resolveMetadata(
      matches.map((match) => ({
        routeId: match.id,
        meta: (match.loaderData as { meta?: Metadata } | undefined)?.meta,
      }))
    );

    document
      .querySelectorAll(`meta[${MARKER}="true"], link[${MARKER}="true"]`)
      .forEach((tag) => tag.remove());

    generateMetadata([metadata]).forEach((tag) => {
      document.head.insertAdjacentHTML('beforeend', renderToStaticMarkup(tag));
    });

    if (metadata.title !== undefined) document.title = metadata.title;
    if (metadata.description === undefined) return;

    const description = document.createElement('meta');
    description.setAttribute('name', 'description');
    description.setAttribute('content', metadata.description);
    description.setAttribute(MARKER, 'true');
    document.head.appendChild(description);
    // Once per location, as `rasengan` did
  }, [location]);

  return <>{children}</>;
}

export default MetadataProvider;

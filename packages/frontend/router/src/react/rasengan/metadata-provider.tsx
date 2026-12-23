// Moved from `rasengan` (routing/providers/metadata.tsx) by RFC-0018, ticket 13.
import { useEffect, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { generateMetadata } from '../../building/generate-metadata.js';
import type { Metadata } from '../../model/types.js';
import { useLocation, useMatches } from '../hooks.js';

/** The marker of the tags the provider writes, removed on the next navigation. */
const MARKER = 'data-rg';

/**
 * Writes the metadata of the matched branch in the document's head after each
 * navigation: the tags of every route, merged from the root to the leaf, then
 * the title and the description of the leaf. The server writes them for the
 * first page.
 */
export function MetadataProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const matches = useMatches();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const loadersData = matches
      .map((match) => match.loaderData as { meta?: Metadata } | undefined)
      .filter((data): data is { meta?: Metadata } => Boolean(data));

    const metadatas = generateMetadata(
      loadersData.map((data) => data.meta ?? ({} as Metadata))
    );

    document
      .querySelectorAll(`meta[${MARKER}="true"]`)
      .forEach((tag) => tag.remove());

    metadatas.forEach((tag) => {
      document.head.insertAdjacentHTML('beforeend', renderToStaticMarkup(tag));
    });

    const leafMetadata = loadersData.at(-1)?.meta;
    if (!leafMetadata) return;

    if (leafMetadata.title !== undefined) document.title = leafMetadata.title;
    if (leafMetadata.description === undefined) return;

    const description = document.createElement('meta');
    description.setAttribute('name', 'description');
    description.setAttribute('content', leafMetadata.description);
    description.setAttribute(MARKER, 'true');
    document.head.appendChild(description);
    // Once per location, as `rasengan` did
  }, [location]);

  return <>{children}</>;
}

export default MetadataProvider;

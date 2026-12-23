// The SEO tab (RFC-0019, section 10, ticket 14): the metadata of the page,
// each tag with the route that set it and those it hides, how the `<head>`
// holds it, what is missing, and previews of a search result and of a shared
// link. Its warnings are counted on the tab, never on the button.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { CompiledRoute, Metadata } from '@rasenganjs/router';
import type { DevtoolsBridge } from '../bridge.js';
import {
  describeSeo,
  readHead,
  searchAddress,
  type HeadTag,
  type SeoReport,
  type SeoRoute,
  type SeoRow,
} from './seo-state.js';
import { useApp, useRouterState } from './store.js';

/** The metadata the module of each route declares, read once by identifier. */
const staticMetadata = new Map<string, Metadata | null>();

/** Every route of the tree, by identifier. */
function indexRoutes(
  routes: readonly CompiledRoute[],
  index = new Map<string, CompiledRoute>()
): Map<string, CompiledRoute> {
  for (const route of routes) {
    index.set(route.id, route);
    if (route.children) indexRoutes(route.children, index);
  }
  return index;
}

/**
 * The metadata a route declares, without its loader: on the route when the
 * configuration gave it, else on the component its module exports. The
 * module is already loaded: the page shows it.
 */
async function readStaticMetadata(
  route: CompiledRoute
): Promise<Metadata | null> {
  if (route.metadata) return route.metadata as Metadata;
  if (route.component?.metadata) return route.component.metadata as Metadata;
  if (!route.module) return null;
  const module = (await route.module()) as {
    default?: { metadata?: Metadata };
  };
  return module.default?.metadata ?? null;
}

/** Calls `listener` when the `<head>` changes: a tag, an attribute, a text. */
function watchHead(listener: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(listener);
  observer.observe(document.head, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  });
  return () => observer.disconnect();
}

const watchNothing = () => () => {};

/** The tags of the `<head>`, read again when it changes, while `enabled`. */
function useHead(enabled: boolean): readonly HeadTag[] {
  // A text that changes when the head does: the snapshot stays stable
  const snapshot = useSyncExternalStore(
    enabled ? watchHead : watchNothing,
    () => (enabled ? document.head.innerHTML + '\u0000' + document.title : ''),
    () => ''
  );
  return useMemo(
    () => (snapshot ? readHead(document.head, document.title) : []),
    [snapshot]
  );
}

/**
 * The report of the current page, kept up to date with the router and the
 * head. Called by the devtools for the count of the tab, panel closed or not.
 */
export function useSeo(
  bridge: DevtoolsBridge,
  enabled: boolean
): SeoReport | null {
  const app = useApp(bridge);
  const state = useRouterState(bridge);
  const head = useHead(enabled);
  // Bumped when the metadata of a module was read
  const [, setRead] = useState(0);

  const routes = useMemo(() => indexRoutes(app?.routes ?? []), [app]);
  const matches = state?.matches ?? [];

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    for (const match of matches) {
      const id = match.route.id;
      const route = routes.get(id);
      if (staticMetadata.has(id) || !route) continue;
      void readStaticMetadata(route)
        .catch(() => null)
        .then((metadata) => {
          staticMetadata.set(id, metadata);
          if (!cancelled) setRead((count) => count + 1);
        });
    }
    return () => {
      cancelled = true;
    };
  });

  if (!enabled || !state) return null;
  const branch: SeoRoute[] = matches.map((match) => {
    const id = match.route.id;
    const read = staticMetadata.get(id);
    return {
      routeId: id,
      meta: (state.loaderData[id] as { meta?: Metadata } | undefined)?.meta,
      // `null`: the module declares nothing, every tag comes from the loader
      staticMeta: read === undefined ? undefined : (read ?? {}),
    };
  });
  return describeSeo(branch, head);
}

export function SeoTab({
  bridge,
  report,
}: {
  bridge: DevtoolsBridge;
  report: SeoReport | null;
}) {
  const state = useRouterState(bridge);
  if (!report || !state) {
    return (
      <p className="rdt-muted rdt-seo-empty">
        The application has not started yet.
      </p>
    );
  }

  const { location } = state;
  const path = location.pathname + location.search;
  const url = new URL(path, window.location.origin);

  return (
    <div className="rdt-seo">
      <section className="rdt-seo-main" aria-label={`Metadata of ${path}`}>
        <div className="rdt-tab-header">
          <h3 className="rdt-seo-title">Metadata of {path}</h3>
          <span className="rdt-spacer" />
          {report.warnings > 0 && (
            <span className="rdt-seo-warnings">
              {report.warnings} {report.warnings === 1 ? 'tag' : 'tags'} missing
            </span>
          )}
        </div>
        <table className="rdt-seo-table">
          <thead>
            <tr>
              <th scope="col">Tag</th>
              <th scope="col">Value</th>
              <th scope="col">Set by</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row) => (
              <SeoTableRow key={row.key} row={row} />
            ))}
          </tbody>
        </table>
        {report.extra.length > 0 && (
          <div className="rdt-seo-extra">
            <h4>Also in the head, not set by a route</h4>
            <ul>
              {report.extra.map((tag, index) => (
                <li key={`${tag.key}-${index}`}>
                  <code>{tagName(tag.key)}</code> {tag.value}
                  {tag.managed && (
                    <span className="rdt-seo-stale">
                      {' '}
                      (left by a previous page)
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <Previews report={report} url={url} />
    </div>
  );
}

/** The name of a tag as one writes it: `og:image`, `link rel="icon"`. */
function tagName(key: string): string {
  return key.startsWith('link:') ? `link rel="${key.slice(5)}"` : key;
}

function SeoTableRow({ row }: { row: SeoRow }) {
  const { tag, missing, head } = row;
  return (
    <tr
      data-missing={
        missing ? (missing.warning ? 'warning' : 'note') : undefined
      }
    >
      <th scope="row">{tagName(row.key)}</th>
      <td>
        {tag ? (
          <span className="rdt-seo-value">{tag.value}</span>
        ) : (
          <span className="rdt-seo-missing">{missing!.message}</span>
        )}
        {tag && head.kind === 'absent' && (
          <span className="rdt-seo-head">Not in the head</span>
        )}
        {tag && head.kind === 'differs' && (
          <span className="rdt-seo-head">
            The head has: {head.values.join(', ')}
          </span>
        )}
        {tag && head.kind === 'twice' && (
          <span className="rdt-seo-head">
            Written {head.values.length} times in the head:{' '}
            {head.values.join(', ')}
          </span>
        )}
        {tag?.hidden.map((hidden) => (
          <span key={hidden.routeId} className="rdt-seo-hidden">
            Hides {hidden.routeId}: {hidden.value}
          </span>
        ))}
      </td>
      <td className="rdt-seo-by">
        {tag &&
          (row.origin === 'default' ? (
            'default'
          ) : (
            <>
              <RouteId id={tag.routeId} />
              {row.origin && (
                <span className="rdt-seo-origin">{row.origin}</span>
              )}
            </>
          ))}
      </td>
    </tr>
  );
}

/** A route identifier that breaks only after a `/`, never inside a name. */
function RouteId({ id }: { id: string }) {
  const parts = id.split('/');
  return (
    <span className="rdt-seo-route">
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 && (
            <>
              /<wbr />
            </>
          )}
        </span>
      ))}
    </span>
  );
}

/** A search result and a shared link, as the metadata makes them. */
function Previews({ report, url }: { report: SeoReport; url: URL }) {
  const { title, description, image } = report.preview;
  const [broken, setBroken] = useState<string | null>(null);
  const imageUrl = image ? new URL(image, url).href : undefined;

  return (
    <aside className="rdt-seo-previews" aria-label="Previews">
      <h4>Search result</h4>
      <div className="rdt-seo-search">
        <div className="rdt-seo-search-address">{searchAddress(url)}</div>
        <div className="rdt-seo-search-title">{title ?? url.host}</div>
        <div className="rdt-seo-search-text">
          {description ?? 'No description: a sentence of the page shows.'}
        </div>
      </div>
      <h4>Shared link</h4>
      <div className="rdt-seo-card">
        {imageUrl && broken !== imageUrl ? (
          <img
            className="rdt-seo-card-image"
            src={imageUrl}
            alt=""
            onError={() => setBroken(imageUrl)}
          />
        ) : (
          <div className="rdt-seo-card-image" data-empty="">
            {imageUrl ? 'Image not found' : 'No image'}
          </div>
        )}
        <div className="rdt-seo-card-text">
          <div className="rdt-seo-card-title">{title ?? url.host}</div>
          {description && (
            <div className="rdt-seo-card-description">{description}</div>
          )}
          <div className="rdt-seo-card-host">{url.host}</div>
        </div>
      </div>
    </aside>
  );
}

// The Timeline tab (RFC-0019, section 10, ticket 13): what happened over
// time. At the left, the navigations, prefetches and the first page, the
// newest first; at the right, the bars of the one selected: its route
// modules, its data request with the loaders of the server inside it, the
// loaders of the browser and the render of its page. The data request opens
// on its response, as the router read it: the devtools never send it again.
import {
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import type { CompiledRoute } from '@rasenganjs/router';
import type { DevtoolsBridge, DevtoolsEvent } from '../bridge.js';
import { DataViewer } from './DataViewer.js';
import { ActionButton, Icon, ICONS } from './ErrorView.js';
import { IconButton } from './components.js';
import { formatDuration } from './route-state.js';
import { useApp, useDataRequests, useEvents } from './store.js';
import {
  buildTimeline,
  buildWaterfall,
  describeEntry,
  findMeasuredRequest,
  formatSize,
  moduleAddresses,
  type TimelineBar,
  type TimelineEntry,
} from './timeline-state.js';
import { documentTimings, type DataRequest } from './timings.js';

/** The part of the track the bars take: the rest is for their notes. */
const SCALE = 82;

/**
 * What the person chose, kept while the tab is closed and opened again: the
 * events frozen by a pause, the time of the last clear, the entry selected.
 */
const view: {
  paused: readonly DevtoolsEvent[] | null;
  clearedAt: number;
  selected: string | undefined;
} = { paused: null, clearedAt: 0, selected: undefined };

/** The file of each route, by identifier: the modules are named after it. */
function routeSources(
  routes: readonly CompiledRoute[],
  sources = new Map<string, string | undefined>()
): Map<string, string | undefined> {
  for (const route of routes) {
    sources.set(route.id, route.source);
    if (route.children) routeSources(route.children, sources);
  }
  return sources;
}

/** The first page: when the document started loading, and its path. */
function readFirstPage(): { time: number; path: string } | null {
  if (typeof performance === 'undefined') return null;
  const [entry] = performance.getEntriesByType(
    'navigation'
  ) as PerformanceNavigationTiming[];
  let path = '/';
  try {
    const url = new URL(entry?.name ?? location.href);
    path = url.pathname + url.search;
  } catch {
    // Keep `/`
  }
  return { time: performance.timeOrigin, path };
}

/** The document request of the first page, from the start of the page. */
function readDocumentRequest():
  { start: number; duration: number } | undefined {
  if (typeof performance === 'undefined') return undefined;
  const [entry] = performance.getEntriesByType(
    'navigation'
  ) as PerformanceNavigationTiming[];
  if (!entry || !entry.responseEnd) return undefined;
  return {
    start: entry.requestStart,
    duration: entry.responseEnd - entry.requestStart,
  };
}

export function TimelineTab({ bridge }: { bridge: DevtoolsBridge }) {
  const app = useApp(bridge);
  const live = useEvents(bridge);
  const requests = useDataRequests();
  const [paused, setPaused] = useState(view.paused);
  const [clearedAt, setClearedAt] = useState(view.clearedAt);
  const [selectedKey, setSelectedKey] = useState(view.selected);
  // Read once: the document does not change
  const [firstPage] = useState(readFirstPage);

  const events = paused ?? live;
  const entries = useMemo(
    () => buildTimeline(events, firstPage, clearedAt),
    [events, firstPage, clearedAt]
  );
  // The newest first
  const list = useMemo(() => [...entries].reverse(), [entries]);
  const selected = list.find((entry) => entry.key === selectedKey) ?? list[0];
  const waiting = paused ? live.length - paused.length : 0;

  const select = (key: string) => {
    view.selected = key;
    setSelectedKey(key);
  };
  const togglePause = () => {
    view.paused = paused ? null : live;
    setPaused(view.paused);
  };
  const clear = () => {
    view.clearedAt = Date.now();
    view.paused = null;
    setClearedAt(view.clearedAt);
    setPaused(null);
  };

  // Up and down move through the list, as in a list box
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (!selected) return;
    event.preventDefault();
    const index = list.indexOf(selected);
    const next =
      list[
        event.key === 'ArrowDown'
          ? Math.min(list.length - 1, index + 1)
          : Math.max(0, index - 1)
      ]!;
    select(next.key);
    event.currentTarget.querySelectorAll('button')[list.indexOf(next)]?.focus();
  };

  return (
    <div className="rdt-timeline">
      <div className="rdt-timeline-side">
        <div className="rdt-timeline-tools">
          <IconButton
            label={paused ? 'Resume recording' : 'Pause recording'}
            aria-pressed={paused !== null}
            onClick={togglePause}
          >
            <Icon path={paused ? ICONS.resume : ICONS.pause} />
          </IconButton>
          <IconButton label="Clear the timeline" onClick={clear}>
            <Icon path={ICONS.clear} />
          </IconButton>
          <span className="rdt-timeline-status" role="status">
            {paused
              ? `Paused${waiting > 0 ? `, ${waiting} new ${waiting === 1 ? 'event' : 'events'}` : ''}`
              : ''}
          </span>
        </div>
        {list.length === 0 ? (
          <p className="rdt-muted rdt-timeline-empty">
            Nothing yet. Follow a link to see its navigation.
          </p>
        ) : (
          <ul
            className="rdt-timeline-list"
            aria-label="Navigations"
            onKeyDown={onKeyDown}
          >
            {list.map((entry) => (
              <li key={entry.key}>
                <button
                  type="button"
                  className="rdt-timeline-item"
                  aria-pressed={entry === selected}
                  tabIndex={entry === selected ? 0 : -1}
                  data-kind={entry.kind}
                  onClick={() => select(entry.key)}
                >
                  <span className="rdt-timeline-item-path">{entry.path}</span>
                  <span className="rdt-timeline-item-meta">
                    {describeEntry(entry, app?.mode)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {selected ? (
        <EntryView
          key={selected.key}
          bridge={bridge}
          entry={selected}
          entries={entries}
          requests={requests}
        />
      ) : (
        <div />
      )}
    </div>
  );
}

/** The title of the right side. */
function entryTitle(entry: TimelineEntry): string {
  if (entry.kind === 'first') return `First page, ${entry.path}`;
  if (entry.kind === 'prefetch') return `Prefetch of ${entry.path}`;
  return entry.navigation!.trigger === 'revalidate'
    ? `Revalidation of ${entry.path}`
    : `Navigation to ${entry.path}`;
}

function EntryView({
  bridge,
  entry,
  entries,
  requests,
}: {
  bridge: DevtoolsBridge;
  entry: TimelineEntry;
  entries: readonly TimelineEntry[];
  requests: readonly DataRequest[];
}) {
  const [showResponse, setShowResponse] = useState(false);
  const request = findMeasuredRequest(requests, entry.data);
  const waterfall = useMemo(
    () =>
      buildWaterfall(
        entry,
        request,
        entry.kind === 'first' ? documentTimings() : undefined,
        entry.kind === 'first' ? readDocumentRequest() : undefined,
        moduleAddresses(
          routeSources(bridge.app?.routes ?? []),
          typeof performance === 'undefined'
            ? []
            : performance.getEntriesByType('resource')
        )
      ),
    [entry, request, bridge]
  );

  const replay = () => {
    const router = bridge.app?.router;
    if (!router) return;
    if (entry.navigation?.trigger === 'revalidate') void router.revalidate();
    else void router.navigate(entry.path);
  };

  if (entry.kind === 'prefetch') {
    return <PrefetchView entry={entry} entries={entries} requests={requests} />;
  }

  const redirect = entry.loaders.find(
    (loader) => loader.outcome === 'redirect'
  );

  return (
    <section className="rdt-timeline-detail" aria-label={entryTitle(entry)}>
      <div className="rdt-tab-header">
        <h3 className="rdt-timeline-title">{entryTitle(entry)}</h3>
        <span className="rdt-spacer" />
        {entry.kind === 'navigation' && (
          <ActionButton icon={ICONS.retry} onClick={replay}>
            Replay
          </ActionButton>
        )}
      </div>

      {waterfall.bars.length === 0 ? (
        <p className="rdt-muted">
          Nothing to load: every route kept its data, or has no loader.
        </p>
      ) : (
        <ol className="rdt-timeline-bars" aria-label="What took time">
          {waterfall.bars.map((bar) => (
            <BarRow
              key={bar.key}
              bar={bar}
              total={waterfall.total}
              expanded={
                bar.kind === 'request' && entry.data ? showResponse : undefined
              }
              onToggle={
                bar.kind === 'request' && entry.data
                  ? () => setShowResponse((shown) => !shown)
                  : undefined
              }
            />
          ))}
        </ol>
      )}

      {showResponse && entry.data && (
        <ResponseView data={entry.data} request={request} />
      )}

      {waterfall.kept.length > 0 && (
        <p className="rdt-timeline-note">
          Data kept from the previous page: {waterfall.kept.join(', ')}.
        </p>
      )}
      {redirect && (
        <p className="rdt-timeline-note">
          The loader of {redirect.routeId} asked for a redirect
          {entry.redirectedTo ? ` to ${entry.redirectedTo}` : ''}.
        </p>
      )}
      {entry.notFound && (
        <p className="rdt-timeline-note">
          {entry.notFound.routeId
            ? `The loader of ${entry.notFound.routeId} called notFound().`
            : 'No route matches this path.'}
        </p>
      )}
      {entry.navigation?.outcome === 'interrupted' && (
        <p className="rdt-timeline-note">
          Another navigation started before this one ended: its loaders are not
          reported.
        </p>
      )}
      {waterfall.summary && (
        <p className="rdt-timeline-summary">{waterfall.summary}</p>
      )}
    </section>
  );
}

/** One bar: its label, then the bar and its note on the track. */
function BarRow({
  bar,
  total,
  expanded,
  onToggle,
}: {
  bar: TimelineBar;
  total: number;
  expanded?: boolean;
  onToggle?: () => void;
}) {
  const left = (bar.start / total) * SCALE;
  const width = Math.max(0.6, (bar.duration / total) * SCALE);
  const style = {
    '--rdt-bar-left': `${left}%`,
    '--rdt-bar-width': `${width}%`,
  } as CSSProperties;
  const title = bar.inexact
    ? 'Ran on the server, inside this request: its exact start is not known'
    : undefined;

  return (
    <li className="rdt-timeline-row" data-kind={bar.kind} style={style}>
      {onToggle ? (
        <button
          type="button"
          className="rdt-timeline-label rdt-timeline-label-button"
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <Icon path={expanded ? ICONS.down : ICONS.next} />
          <BarLabel bar={bar} />
        </button>
      ) : (
        <span className="rdt-timeline-label" title={bar.label}>
          <BarLabel bar={bar} />
        </span>
      )}
      <span className="rdt-timeline-track">
        <span
          className="rdt-timeline-bar"
          data-inexact={bar.inexact ? '' : undefined}
          title={title}
        />
        <span className="rdt-timeline-bar-note">{bar.note}</span>
      </span>
    </li>
  );
}

/**
 * The text of a label, cut with an ellipsis. A module keeps the end of its
 * path, its file name, and loses the start.
 */
function BarLabel({ bar }: { bar: TimelineBar }) {
  if (bar.kind === 'modules') {
    // `GET` stays, the path loses its start
    const path = bar.label.replace(/^GET /, '');
    return (
      <>
        <span className="rdt-timeline-label-method">GET</span>
        <span className="rdt-timeline-label-text" data-cut="start">
          <span>{path}</span>
        </span>
      </>
    );
  }
  return (
    <span className="rdt-timeline-label-text">
      <span>{bar.label}</span>
    </span>
  );
}

/** The data response, as the router read it. */
function ResponseView({
  data,
  request,
}: {
  data: NonNullable<TimelineEntry['data']>;
  request: DataRequest | undefined;
}) {
  return (
    <div className="rdt-timeline-response">
      <p className="rdt-timeline-response-line">
        <strong>
          {data.status} {data.statusText}
        </strong>
        {request && request.size > 0 && (
          <>
            , {formatSize(request.size)} ({formatSize(request.decodedSize)}{' '}
            decoded)
          </>
        )}
        {request?.fromCache && <>, read from the cache of the browser</>}
        {data.outcome === 'error' && <>, not an answer of the router</>}
      </p>
      <details className="rdt-timeline-headers">
        <summary>Headers ({data.headers.length})</summary>
        <dl>
          {data.headers.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </details>
      <div className="rdt-timeline-value">
        <DataViewer data={data.value} />
      </div>
    </div>
  );
}

/** A prefetch: what it asked for, and whether a navigation read it. */
function PrefetchView({
  entry,
  entries,
  requests,
}: {
  entry: TimelineEntry;
  entries: readonly TimelineEntry[];
  requests: readonly DataRequest[];
}) {
  const prefetch = entry.prefetch!;
  // What the browser fetched for it, and the navigation that came after
  const fetched = requests.find(
    (request) =>
      request.url === prefetch.url &&
      request.initiator === 'link' &&
      request.start >= prefetch.time - 50
  );
  const navigation = entries.find(
    (other) =>
      other.kind === 'navigation' &&
      other.time >= prefetch.time &&
      other.data?.url === prefetch.url
  );
  const reused = navigation
    ? findMeasuredRequest(requests, navigation.data)?.fromCache
    : undefined;

  return (
    <section className="rdt-timeline-detail" aria-label={entryTitle(entry)}>
      <div className="rdt-tab-header">
        <h3 className="rdt-timeline-title">{entryTitle(entry)}</h3>
      </div>
      <p className="rdt-timeline-note">
        The modules of {entry.path} are loaded. Its data request:{' '}
        <code>{prefetch.url}</code>.
      </p>
      <p className="rdt-timeline-note">
        {!fetched
          ? 'The browser has not fetched it, or does not say so.'
          : fetched.decodedSize === 0 && fetched.size === 0
            ? // Nothing came: the browser cancelled or refused the prefetch
              'The browser started fetching it, and got no answer.'
            : `The browser fetched it in ${formatDuration(fetched.end - fetched.start)}.`}
      </p>
      {navigation && (
        <p className="rdt-timeline-note">
          {reused
            ? `The navigation to ${navigation.path} read it from the cache.`
            : `The navigation to ${navigation.path} asked the server again.`}
        </p>
      )}
    </section>
  );
}

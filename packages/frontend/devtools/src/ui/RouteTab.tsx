// The Route tab (RFC-0019, section 5), as the board "A. Dock" of the design
// draws it:
// - at the left, the route tree, the matched branch marked, and a field that
//   shows which route would answer a URL, with the matcher of the router;
// - in the middle, the matched branch from the root to the leaf: where each
//   loader ran, how long it took, or that its data was cached (kept from the
//   previous page: nothing ran, 0 ms);
// - at the right, the selected route: its data, "Open file", "Revalidate".
//
// Server durations come from `Server-Timing` ([Decision 0033]), on the
// document or on the data request of the navigation. Data read from a
// prefetch says so instead of showing the time of the prefetch.
import { createMatcher, type CompiledRoute } from '@rasenganjs/router';
import { dataRequestUrl } from '@rasenganjs/router/client';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { DevtoolsApp, DevtoolsBridge } from '../bridge.js';
import { DataViewer } from './DataViewer.js';
import { ActionButton, Icon, ICONS } from './ErrorView.js';
import { IconButton } from './components.js';
import {
  describePage,
  describeVisit,
  formatDuration,
  type BranchRoute,
} from './route-state.js';
import {
  DEFAULT_ROUTE_TREE_WIDTH,
  MIN_ROUTE_TREE_WIDTH,
} from './preferences.js';
import { openInEditor } from './stack.js';
import { useDataRequests, useEvents, useRouterState } from './store.js';
import { documentTimings } from './timings.js';

/** The arrow of "Go to". */
const GO_TO = 'M3 8h10M9 4l4 4-4 4';

/** A page without parameters or optional segments: the tree can open it. */
function isStatic(route: CompiledRoute): boolean {
  return route.type === 'page' && !/[:*?]/.test(route.fullPath);
}

/** The path `/__open-in-editor` resolves from the root of the project. */
function editorPath(source: string): string {
  return source.replace(/^\/+/, '');
}

/** The path of the data request of a page, or `null` for a URL of another site. */
function dataPath(to: string): string | null {
  try {
    const url = new URL(to, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    return dataRequestUrl(url).pathname;
  } catch {
    return null;
  }
}

/** Every route of the tree, by identifier. */
function indexRoutes(
  routes: readonly CompiledRoute[],
  index = new Map<string, CompiledRoute>()
) {
  for (const route of routes) {
    index.set(route.id, route);
    if (route.children) indexRoutes(route.children, index);
  }
  return index;
}

/** What the field "Test a URL" found. */
type Tested =
  | { readonly kind: 'none' }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'unmatched'; readonly pathname: string }
  | {
      readonly kind: 'matched';
      readonly pathname: string;
      readonly ids: ReadonlySet<string>;
      readonly leaf: CompiledRoute;
      readonly params: readonly (readonly [string, string])[];
    };

function useTestedUrl(app: DevtoolsApp, value: string): Tested {
  const matcher = useMemo(() => {
    try {
      return createMatcher(app.routes as CompiledRoute[]);
    } catch {
      // The router refuses this tree too: the application says why
      return null;
    }
  }, [app.routes]);

  return useMemo((): Tested => {
    const text = value.trim();
    if (!text || !matcher) return { kind: 'none' };
    let url: URL;
    try {
      url = new URL(text, window.location.origin);
    } catch {
      return { kind: 'invalid' };
    }
    const pathname = url.pathname + url.search;
    const matches = matcher.match(pathname, app.router.basename);
    if (!matches || matches.length === 0) {
      return { kind: 'unmatched', pathname };
    }
    const leaf = matches[matches.length - 1]!;
    return {
      kind: 'matched',
      pathname,
      ids: new Set(matches.map((match) => match.route.id)),
      leaf: leaf.route,
      params: Object.entries(leaf.params).flatMap(([name, param]) =>
        param === undefined ? [] : [[name, param] as const]
      ),
    };
  }, [matcher, value, app.router.basename]);
}

/** The route tree: the matched routes can be selected, static pages opened. */
function RouteTree({
  app,
  routes,
  depth,
  matched,
  tested,
  selectedId,
  onSelect,
}: {
  app: DevtoolsApp;
  routes: readonly CompiledRoute[];
  depth: number;
  matched: ReadonlySet<string>;
  tested: ReadonlySet<string>;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {routes.map((route) => {
        const isMatched = matched.has(route.id);
        const label = (
          <>
            <span
              className="rdt-route-dot"
              data-matched={isMatched ? '' : undefined}
              data-tested={tested.has(route.id) ? '' : undefined}
              aria-hidden="true"
            />
            <span className="rdt-route-id">{route.id}</span>
            <span className="rdt-route-path">
              {route.type === 'not-found' ? 'not found' : route.fullPath}
            </span>
          </>
        );
        const indent = { paddingLeft: 10 + depth * 16 };
        return (
          <li key={route.id}>
            <div className="rdt-route-row">
              {isMatched ? (
                <button
                  type="button"
                  className="rdt-route-name"
                  style={indent}
                  aria-pressed={selectedId === route.id}
                  onClick={() => onSelect(route.id)}
                >
                  {label}
                  <span className="rdt-visually-hidden">, matched</span>
                </button>
              ) : (
                <div className="rdt-route-name" style={indent}>
                  {label}
                </div>
              )}
              {isStatic(route) && !isMatched ? (
                <IconButton
                  label={`Go to ${route.fullPath}`}
                  className="rdt-route-go"
                  onClick={() => void app.router.navigate(route.fullPath)}
                >
                  <Icon path={GO_TO} />
                </IconButton>
              ) : (
                <span className="rdt-route-go" aria-hidden="true" />
              )}
            </div>
            {route.children && route.children.length > 0 && (
              <ul className="rdt-route-tree" role="group">
                <RouteTree
                  app={app}
                  routes={route.children}
                  depth={depth + 1}
                  matched={matched}
                  tested={tested}
                  selectedId={selectedId}
                  onSelect={onSelect}
                />
              </ul>
            )}
          </li>
        );
      })}
    </>
  );
}

/** What the field found, under it. */
function TestedResult({ tested }: { tested: Tested }) {
  if (tested.kind === 'none') return null;
  let content;
  if (tested.kind === 'invalid') {
    content = 'This is not a URL.';
  } else if (tested.kind === 'unmatched') {
    content = `No route answers ${tested.pathname}.`;
  } else {
    const kind =
      tested.leaf.type === 'not-found' ? 'its not-found route' : tested.leaf.id;
    content = (
      <>
        Answered by <code>{kind}</code>
        {tested.params.length > 0 && (
          <>
            {', '}
            {tested.params.map(([name, value], index) => (
              <span key={name}>
                {index > 0 && ', '}
                <code>
                  {name} = {JSON.stringify(value)}
                </code>
              </span>
            ))}
          </>
        )}
        .
      </>
    );
  }
  return (
    <p className="rdt-route-test-result" role="status">
      {content}
    </p>
  );
}

/** The place of a loader, colored as in the design. */
function Place({ route }: { route: BranchRoute }) {
  if (!route.hasLoader) return <span className="rdt-route-place" />;
  const text =
    route.outcome === 'kept'
      ? 'cached'
      : route.prefetched
        ? 'prefetch'
        : route.place;
  return (
    <span className="rdt-route-place" data-place={text}>
      {text}
    </span>
  );
}

/** One route of the matched branch. */
function BranchItem({
  route,
  selected,
  onSelect,
}: {
  route: BranchRoute;
  selected: boolean;
  onSelect: () => void;
}) {
  const params = route.params
    .map(([name, value]) => `${name} = ${JSON.stringify(value)}`)
    .join(', ');
  return (
    <li>
      <button
        type="button"
        className="rdt-branch-item"
        aria-pressed={selected}
        data-outcome={route.outcome}
        onClick={onSelect}
      >
        <span className="rdt-branch-text">
          <span className="rdt-branch-id">{route.routeId}</span>
          <span className="rdt-branch-summary">{params || route.summary}</span>
        </span>
        <Place route={route} />
        <span className="rdt-branch-duration">
          {route.duration !== undefined
            ? formatDuration(route.duration)
            : // Kept from the previous page: nothing ran
              route.outcome === 'kept'
              ? formatDuration(0)
              : ''}
        </span>
      </button>
    </li>
  );
}

/** The selected route: what its loader did, its data or its error. */
function RouteDetails({
  app,
  route,
  compiled,
  data,
  error,
  onClose,
}: {
  app: DevtoolsApp;
  route: BranchRoute;
  compiled: CompiledRoute | undefined;
  data: unknown;
  error: unknown;
  onClose: () => void;
}) {
  const line =
    route.duration !== undefined
      ? `${route.summary}, ${formatDuration(route.duration)}`
      : route.summary;
  return (
    <section
      className="rdt-route-details"
      aria-label={`Route ${route.routeId}`}
    >
      <div className="rdt-tab-header">
        <h3 className="rdt-route-details-title">{route.routeId}</h3>
        <span className="rdt-spacer" />
        {route.hasLoader && (
          <IconButton
            label="Revalidate this route"
            onClick={() =>
              void app.router.revalidate({ routes: [route.routeId] })
            }
          >
            <Icon path={ICONS.retry} />
          </IconButton>
        )}
        {compiled?.source && (
          <ActionButton
            icon={ICONS.open}
            onClick={() => openInEditor(editorPath(compiled.source!))}
          >
            Open file
          </ActionButton>
        )}
        <IconButton label="Close details" onClick={onClose}>
          <Icon path={ICONS.close} />
        </IconButton>
      </div>
      <p className="rdt-route-details-line">{line}</p>
      {error !== undefined ? (
        <div className="rdt-route-error">
          <DataViewer data={{ error }} />
        </div>
      ) : route.hasLoader ? (
        <DataViewer data={data} />
      ) : null}
    </section>
  );
}

/** How much one arrow key changes the width of the tree; with Shift, four times. */
const TREE_WIDTH_STEP = 16;
/** The branch keeps at least this width next to the tree. */
const MIN_BRANCH_WIDTH = 320;
/**
 * The width of the details of a route, as in the styles: the grid gives them
 * their largest width before the branch takes what is left.
 */
const DETAILS_WIDTH = 380;

/**
 * The widest the tree can be in a Route tab of this width, with the details
 * open or not. Not laid out yet (0): no bound but the smallest.
 */
function maxTreeWidth(routeWidth: number, details: boolean): number {
  if (!routeWidth) return Infinity;
  const others = MIN_BRANCH_WIDTH + (details ? DETAILS_WIDTH : 0);
  return Math.max(MIN_ROUTE_TREE_WIDTH, routeWidth - others);
}

/**
 * The edge between the tree and the branch: dragged, or focused and moved with
 * the arrow keys, it changes the width of the tree. A double click gives back
 * the default width.
 */
function useTreeWidth(width: number, onWidth: (width: number) => void) {
  const route = useRef<HTMLDivElement>(null);
  // While dragging, the width follows the pointer; it is kept on release
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);

  const clamp = (value: number) =>
    Math.min(
      maxTreeWidth(
        route.current?.clientWidth ?? 0,
        route.current?.hasAttribute('data-details') ?? false
      ),
      Math.max(MIN_ROUTE_TREE_WIDTH, Math.round(value))
    );
  const shown = dragWidth ?? width;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    // From the width on screen, which a narrow panel may have reduced
    const side = route.current?.querySelector<HTMLElement>('.rdt-route-side');
    drag.current = {
      startX: event.clientX,
      startWidth: side?.offsetWidth || shown,
    };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    setDragWidth(clamp(current.startWidth + event.clientX - current.startX));
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (dragWidth !== null) onWidth(dragWidth);
    setDragWidth(null);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = TREE_WIDTH_STEP * (event.shiftKey ? 4 : 1);
    let next: number | null = null;
    if (event.key === 'ArrowLeft') next = shown - step;
    else if (event.key === 'ArrowRight') next = shown + step;
    else if (event.key === 'Home') next = MIN_ROUTE_TREE_WIDTH;
    else if (event.key === 'End') next = Infinity;
    if (next === null) return;
    event.preventDefault();
    onWidth(clamp(next));
  };

  return {
    route,
    width: shown,
    dragging: dragWidth !== null,
    edge: {
      role: 'separator',
      'aria-orientation': 'vertical' as const,
      'aria-label': 'Width of the route tree',
      'aria-valuemin': MIN_ROUTE_TREE_WIDTH,
      'aria-valuenow': shown,
      tabIndex: 0,
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onKeyDown,
      onDoubleClick: () => onWidth(DEFAULT_ROUTE_TREE_WIDTH),
    },
  };
}

export function RouteTab({
  bridge,
  treeWidth = DEFAULT_ROUTE_TREE_WIDTH,
  onTreeWidth = () => {},
}: {
  bridge: DevtoolsBridge;
  /** The width of the route tree, from the preferences. */
  treeWidth?: number;
  onTreeWidth?: (width: number) => void;
}) {
  const state = useRouterState(bridge);
  const app = bridge.app;
  if (!app || !state) {
    return (
      <div className="rdt-empty">
        <p className="rdt-empty-title">The application has not started</p>
        <p className="rdt-muted">The routes show once its router runs.</p>
      </div>
    );
  }
  return (
    <RouteView
      bridge={bridge}
      app={app}
      state={state}
      treeWidth={treeWidth}
      onTreeWidth={onTreeWidth}
    />
  );
}

function RouteView({
  bridge,
  app,
  state,
  treeWidth,
  onTreeWidth,
}: {
  bridge: DevtoolsBridge;
  app: DevtoolsApp;
  state: DevtoolsApp['router']['state'];
  treeWidth: number;
  onTreeWidth: (width: number) => void;
}) {
  const tree = useTreeWidth(treeWidth, onTreeWidth);
  const events = useEvents(bridge);
  const requests = useDataRequests();
  const [url, setUrl] = useState('');
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [closed, setClosed] = useState(false);
  // Read once: the document does not change
  const [timings] = useState(documentTimings);

  const routesById = useMemo(() => indexRoutes(app.routes), [app.routes]);
  const page = useMemo(
    () =>
      describePage({
        mode: app.mode,
        matches: state.matches,
        loaderData: state.loaderData,
        errors: state.errors,
        events,
        requests,
        documentTimings: timings,
        dataPath,
        pathOf: (id) => routesById.get(id)?.path,
      }),
    [app.mode, state, events, requests, timings, routesById]
  );
  const tested = useTestedUrl(app, url);

  // The leaf by default, and again when the selected route leaves the branch
  const leafId = page.routes[page.routes.length - 1]?.routeId;
  const inBranch = page.routes.some((route) => route.routeId === selectedId);
  useEffect(() => {
    if (!inBranch) setSelectedId(leafId);
  }, [inBranch, leafId]);

  const matched = new Set(page.routes.map((route) => route.routeId));
  const selected = closed
    ? undefined
    : page.routes.find((route) => route.routeId === selectedId);
  const location = state.location;
  const path = location.pathname + location.search + location.hash;
  const serverLoaders = page.routes.filter(
    (route) => route.place === 'server' && route.outcome !== 'kept'
  ).length;

  const select = (id: string) => {
    setSelectedId(id);
    setClosed(false);
  };

  const onFieldKey = (event: KeyboardEvent<HTMLInputElement>) => {
    // `Escape` empties the field first, then closes the panel
    if (event.key === 'Escape' && url) {
      event.preventDefault();
      setUrl('');
    }
  };

  return (
    <div
      ref={tree.route}
      className="rdt-route"
      data-details={selected ? '' : undefined}
      data-dragging={tree.dragging ? '' : undefined}
      style={{ ['--rdt-tree-width' as string]: `${tree.width}px` }}
    >
      <div className="rdt-route-edge" {...tree.edge} />
      <div className="rdt-route-side">
        <input
          className="rdt-route-test"
          type="text"
          aria-label="Test a URL"
          placeholder="Type a URL to see what matches"
          spellCheck={false}
          autoComplete="off"
          value={url}
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            setUrl(event.target.value)
          }
          onKeyDown={onFieldKey}
        />
        <TestedResult tested={tested} />
        <ul className="rdt-route-tree" aria-label="Routes">
          <RouteTree
            app={app}
            routes={app.routes}
            depth={0}
            matched={matched}
            tested={tested.kind === 'matched' ? tested.ids : new Set()}
            selectedId={selected?.routeId}
            onSelect={select}
          />
        </ul>
      </div>

      <section className="rdt-branch" aria-label="Matched routes">
        <div className="rdt-tab-header">
          <h3 className="rdt-branch-path">{path}</h3>
          <span className="rdt-spacer" />
          <ActionButton
            icon={ICONS.retry}
            onClick={() => void app.router.revalidate()}
          >
            Revalidate
          </ActionButton>
        </div>
        <ol className="rdt-branch-list">
          {page.routes.map((route) => (
            <BranchItem
              key={route.routeId}
              route={route}
              selected={selected?.routeId === route.routeId}
              onSelect={() => select(route.routeId)}
            />
          ))}
        </ol>
        <p className="rdt-branch-visit">
          {describeVisit(page.visit, app.mode, serverLoaders)}
        </p>
      </section>

      {selected && (
        <RouteDetails
          app={app}
          route={selected}
          compiled={routesById.get(selected.routeId)}
          data={state.loaderData[selected.routeId]}
          error={state.errors?.[selected.routeId]}
          onClose={() => setClosed(true)}
        />
      )}
    </div>
  );
}

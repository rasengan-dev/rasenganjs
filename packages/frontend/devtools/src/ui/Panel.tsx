// The panel (RFC-0019, section 5): docked at the bottom or at the top of the
// page, its height changed by dragging its edge or with the arrow keys, and
// kept. A header with the tabs, the version of `rasengan`, the preferences and
// a close button. `Escape` closes it.
//
// The tabs are Route and Errors; the preferences open in their place.
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import type { DevtoolsBridge } from '../bridge.js';
import { Badge, IconButton, Logo, VisuallyHidden } from './components.js';
import { Icon, ICONS } from './ErrorView.js';
import { useApp } from './store.js';
import {
  MIN_PANEL_HEIGHT,
  type PanelPosition,
  type PanelTab,
} from './preferences.js';

/** How much one arrow key changes the height, in pixels; with Shift, four times. */
const HEIGHT_STEP = 24;

/** The panel never covers more of the page than this. */
export function maxPanelHeight(): number {
  const viewport = typeof window === 'undefined' ? 800 : window.innerHeight;
  return Math.max(MIN_PANEL_HEIGHT, Math.round(viewport * 0.85));
}

/** The tabs, in the order of the header. */
const TAB_ORDER: readonly PanelTab[] = ['route', 'timeline', 'errors', 'seo'];

/** The height within its bounds. */
export function clampHeight(height: number): number {
  return Math.min(
    maxPanelHeight(),
    Math.max(MIN_PANEL_HEIGHT, Math.round(height))
  );
}

const MODES: Record<string, string> = {
  server: 'server rendering',
  static: 'static site',
  'single-page': 'single-page application',
};

export function Panel({
  bridge,
  position,
  height,
  tab,
  errorCount,
  seoWarnings,
  takeFocus,
  onHeight,
  onTab,
  onClose,
  children,
}: {
  bridge: DevtoolsBridge;
  position: PanelPosition;
  height: number;
  tab: PanelTab;
  errorCount: number;
  /** The tags the page misses: an amber count on the SEO tab, never on the button. */
  seoWarnings: number;
  /** Opened by the person: the focus goes to its tab. Not when it opens again on load. */
  takeFocus?: boolean;
  onHeight: (height: number) => void;
  onTab: (tab: PanelTab) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLElement>(null);
  // While dragging, the height follows the pointer; it is kept on release
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);
  const shown = clampHeight(dragHeight ?? height);

  // The viewport can shrink below the kept height: the panel follows
  const [, setViewport] = useState(0);
  useEffect(() => {
    const onResize = () => setViewport(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // After the popup gives the focus back, when "Open in panel" opened it
  useEffect(() => {
    if (!takeFocus) return;
    const timer = setTimeout(() => {
      panel.current
        ?.querySelector<HTMLElement>(
          '[role="tab"][aria-selected="true"], [aria-pressed="true"][aria-label="Preferences"]'
        )
        ?.focus({ preventScroll: true });
    });
    return () => clearTimeout(timer);
  }, []);

  // At the bottom, the edge is above the panel: up makes it taller
  const direction = position === 'bottom' ? -1 : 1;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { startY: event.clientY, startHeight: shown };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const moved = (event.clientY - current.startY) * direction;
    setDragHeight(clampHeight(current.startHeight + moved));
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (dragHeight !== null) onHeight(dragHeight);
    setDragHeight(null);
  };

  const onSeparatorKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = HEIGHT_STEP * (event.shiftKey ? 4 : 1);
    let next: number | null = null;
    if (event.key === 'ArrowUp') next = shown - step * direction;
    else if (event.key === 'ArrowDown') next = shown + step * direction;
    else if (event.key === 'Home') next = MIN_PANEL_HEIGHT;
    else if (event.key === 'End') next = maxPanelHeight();
    if (next === null) return;
    event.preventDefault();
    onHeight(clampHeight(next));
  };

  // `Escape` closes the panel, unless a control inside uses it
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    onClose();
  };

  // The arrow keys move between the tabs, round, and select the one they reach
  const onTabsKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const index = Math.max(0, TAB_ORDER.indexOf(tab));
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const next =
      TAB_ORDER[(index + step + TAB_ORDER.length) % TAB_ORDER.length]!;
    onTab(next);
    panel.current
      ?.querySelector<HTMLElement>(`#rdt-tab-${next}`)
      ?.focus({ preventScroll: true });
  };

  const app = useApp(bridge);
  const version = app
    ? `rasengan ${app.version}${MODES[app.mode] ? `, ${MODES[app.mode]}` : ''}`
    : undefined;

  return (
    <section
      ref={panel}
      className="rdt-panel"
      data-position={position}
      data-dragging={dragHeight !== null ? '' : undefined}
      style={{ height: shown }}
      aria-label="Rasengan.js devtools"
      onKeyDown={onKeyDown}
    >
      <div
        className="rdt-panel-edge"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Height of the panel"
        aria-valuemin={MIN_PANEL_HEIGHT}
        aria-valuemax={maxPanelHeight()}
        aria-valuenow={shown}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onSeparatorKey}
      >
        <span className="rdt-panel-grip" aria-hidden="true" />
      </div>
      <header className="rdt-panel-header">
        <Logo className="rdt-panel-logo" />
        <div
          className="rdt-tabs"
          role="tablist"
          aria-label="Tabs"
          onKeyDown={onTabsKey}
        >
          <button
            type="button"
            role="tab"
            id="rdt-tab-route"
            className="rdt-tab"
            aria-selected={tab === 'route'}
            aria-controls="rdt-tabpanel"
            tabIndex={tab === 'route' || tab === 'preferences' ? 0 : -1}
            onClick={() => onTab('route')}
          >
            Route
          </button>
          <button
            type="button"
            role="tab"
            id="rdt-tab-timeline"
            className="rdt-tab"
            aria-selected={tab === 'timeline'}
            aria-controls="rdt-tabpanel"
            tabIndex={tab === 'timeline' ? 0 : -1}
            onClick={() => onTab('timeline')}
          >
            Timeline
          </button>
          <button
            type="button"
            role="tab"
            id="rdt-tab-errors"
            className="rdt-tab"
            aria-selected={tab === 'errors'}
            aria-controls="rdt-tabpanel"
            tabIndex={tab === 'errors' ? 0 : -1}
            onClick={() => onTab('errors')}
          >
            Errors
            {errorCount > 0 && (
              <>
                <Badge count={errorCount} />
                <VisuallyHidden>
                  , {errorCount} {errorCount === 1 ? 'error' : 'errors'}
                </VisuallyHidden>
              </>
            )}
          </button>
          <button
            type="button"
            role="tab"
            id="rdt-tab-seo"
            className="rdt-tab"
            aria-selected={tab === 'seo'}
            aria-controls="rdt-tabpanel"
            tabIndex={tab === 'seo' ? 0 : -1}
            onClick={() => onTab('seo')}
          >
            SEO
            {seoWarnings > 0 && (
              <>
                <Badge count={seoWarnings} className="rdt-badge-warning" />
                <VisuallyHidden>
                  , {seoWarnings} {seoWarnings === 1 ? 'tag' : 'tags'} missing
                </VisuallyHidden>
              </>
            )}
          </button>
        </div>
        <span className="rdt-spacer" />
        {version && <span className="rdt-panel-version">{version}</span>}
        <IconButton
          label="Preferences"
          aria-pressed={tab === 'preferences'}
          onClick={() => onTab(tab === 'preferences' ? 'route' : 'preferences')}
        >
          <Icon path={ICONS.preferences} />
        </IconButton>
        <IconButton label="Close devtools" onClick={onClose}>
          <Icon path={ICONS.close} />
        </IconButton>
      </header>
      <div
        className="rdt-panel-body"
        id="rdt-tabpanel"
        role={tab === 'preferences' ? undefined : 'tabpanel'}
        aria-labelledby={tab === 'preferences' ? undefined : `rdt-tab-${tab}`}
        aria-label={tab === 'preferences' ? 'Preferences' : undefined}
      >
        {children}
      </div>
    </section>
  );
}

// The root component of the devtools: the theme, the preferences, the button,
// the popup of blocking errors and the panel, and the shortcut that opens or
// closes the panel.
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import type { DevtoolsBridge } from '../bridge.js';
import { deepActiveElement, ErrorPopup } from './ErrorPopup.js';
import { ErrorsTab } from './ErrorsTab.js';
import { FloatingButton, type ButtonState } from './FloatingButton.js';
import { Panel } from './Panel.js';
import { usePopupState } from './popup-state.js';
import {
  readHiddenInTab,
  readPreferences,
  writeHiddenInTab,
  writePreferences,
  type PanelTab,
  type Preferences,
  type Theme,
} from './preferences.js';
import { PreferencesTab } from './PreferencesTab.js';
import { isTyping, matchesShortcut } from './shortcut.js';
import { RouteTab } from './RouteTab.js';
import { SeoTab, useSeo } from './SeoTab.js';
import { TimelineTab } from './TimelineTab.js';
import { useBusy, useErrors } from './store.js';
import { watchDataRequests } from './timings.js';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** The theme to show: `system` follows the setting of the system. */
export function useResolvedTheme(theme: Theme): 'light' | 'dark' {
  const subscribe = useCallback((listener: () => void) => {
    const query = window.matchMedia?.(DARK_QUERY);
    query?.addEventListener?.('change', listener);
    return () => query?.removeEventListener?.('change', listener);
  }, []);
  const systemDark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(DARK_QUERY).matches ?? false,
    () => false
  );
  if (theme !== 'system') return theme;
  return systemDark ? 'dark' : 'light';
}

export function Devtools({
  bridge,
  panel = true,
}: {
  bridge: DevtoolsBridge;
  /**
   * The floating button and the panel. Without them (`devtools: false` in
   * `rasengan.config.js`), the popup still opens for blocking errors
   * (RFC-0019, section 11).
   */
  panel?: boolean;
}) {
  const [preferences, setPreferences] = useState(readPreferences);
  const [hiddenInTab, setHiddenInTab] = useState(readHiddenInTab);
  // Open again on load when it was open and the person wants it
  const [panelOpen, setPanelOpen] = useState(
    () => preferences.reopen && preferences.panelOpen
  );
  const [selectedError, setSelectedError] = useState<number | undefined>();
  const theme = useResolvedTheme(preferences.theme);
  const errors = useErrors(bridge);
  const busy = useBusy(bridge);
  const popup = usePopupState(errors);
  const root = useRef<HTMLDivElement>(null);
  // What had the focus before the panel took it, to give it back
  const focusBefore = useRef<HTMLElement | null>(null);
  // The panel takes the focus when the person opened it, not on load
  const [focusPanel, setFocusPanel] = useState(false);

  const update = useCallback((change: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...change };
      writePreferences(next);
      return next;
    });
  }, []);

  const openPanel = useCallback(
    (tab: PanelTab) => {
      focusBefore.current = deepActiveElement();
      setFocusPanel(true);
      setPanelOpen(true);
      update({ panelOpen: true, tab });
    },
    [update]
  );

  const closePanel = useCallback(() => {
    setPanelOpen(false);
    update({ panelOpen: false });
    // The focus goes back where it was, or to the button
    const previous = focusBefore.current;
    focusBefore.current = null;
    queueMicrotask(() => {
      const button = root.current?.querySelector<HTMLElement>('.rdt-fab');
      // The panel itself, or nothing (the body): the button instead
      const inPanel = previous && root.current?.contains(previous);
      const nothing = !previous || previous === document.body;
      if (!nothing && previous.isConnected && !inPanel) {
        previous.focus({ preventScroll: true });
      } else {
        button?.focus({ preventScroll: true });
      }
    });
  }, [update]);

  // A click on the button: Errors when there are errors, the last tab otherwise
  const activate = () => {
    openPanel(errors.length > 0 ? 'errors' : preferences.tab);
  };

  // The shortcut, anywhere in the page but in a field
  const shortcut = preferences.shortcut;
  const toggleRef = useRef(() => {});
  toggleRef.current = () => (panelOpen ? closePanel() : activate());
  // The data requests of the navigations, kept from the start: the Route tab
  // reads their `Server-Timing` when it opens
  useEffect(() => (panel ? watchDataRequests() : undefined), [panel]);

  useEffect(() => {
    if (!shortcut || !panel) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (!matchesShortcut(event, shortcut) || isTyping(event)) return;
      event.preventDefault();
      toggleRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcut, panel]);

  const hideInTab = (hidden: boolean) => {
    writeHiddenInTab(hidden);
    setHiddenInTab(hidden);
  };

  // Read while the panel shows: the count of its tab, never on the button
  const seo = useSeo(bridge, panel && panelOpen);

  // Errors before loading: a red button says more than a turning one
  const errorCount = errors.length;
  const state: ButtonState =
    errorCount > 0 ? 'errors' : busy ? 'loading' : 'idle';
  const buttonShown =
    panel && !panelOpen && !hiddenInTab && preferences.button !== 'hidden';

  return (
    <div ref={root} className="rdt-root" data-theme={theme}>
      {buttonShown && (
        <FloatingButton
          state={state}
          destination={busy}
          errorCount={errorCount}
          corner={preferences.position}
          visibility={preferences.button === 'hover' ? 'hover' : 'show'}
          onMove={(position) => update({ position })}
          onActivate={activate}
        />
      )}
      {panel && panelOpen && (
        <Panel
          bridge={bridge}
          position={preferences.panelPosition}
          height={preferences.panelHeight}
          tab={preferences.tab}
          errorCount={errorCount}
          seoWarnings={seo?.warnings ?? 0}
          takeFocus={focusPanel}
          onHeight={(panelHeight) => update({ panelHeight })}
          onTab={(tab) => update({ tab })}
          onClose={closePanel}
        >
          {preferences.tab === 'route' ? (
            <RouteTab
              bridge={bridge}
              treeWidth={preferences.routeTreeWidth}
              onTreeWidth={(routeTreeWidth) => update({ routeTreeWidth })}
            />
          ) : preferences.tab === 'seo' ? (
            <SeoTab bridge={bridge} report={seo} />
          ) : preferences.tab === 'timeline' ? (
            <TimelineTab bridge={bridge} />
          ) : preferences.tab === 'preferences' ? (
            <PreferencesTab
              preferences={preferences}
              hiddenInTab={hiddenInTab}
              onChange={update}
              onHideInTab={hideInTab}
            />
          ) : (
            <ErrorsTab
              bridge={bridge}
              errors={errors}
              selectedId={selectedError}
              onSelect={setSelectedError}
              onShowOverPage={popup.show}
            />
          )}
        </Panel>
      )}
      <ErrorPopup
        bridge={bridge}
        entries={popup.entries}
        selectedId={popup.selectedId}
        open={popup.open}
        onSelect={popup.select}
        onClose={popup.close}
        onOpenInPanel={
          panel
            ? (id) => {
                popup.close();
                setSelectedError(id);
                openPanel('errors');
              }
            : undefined
        }
      />
    </div>
  );
}

/**
 * Keeps a failure of the interface inside the devtools: it goes to the
 * console, and the devtools show nothing more ([Decision 0031]).
 */
export class DevtoolsErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(
      '[rasengan] The devtools failed and stopped:',
      error,
      info.componentStack ?? ''
    );
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

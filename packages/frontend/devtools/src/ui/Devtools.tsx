// The root component of the devtools: the theme, the preferences, the button
// and the popup of blocking errors. The panel (ticket 10) comes here too.
import {
  Component,
  useCallback,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import type { DevtoolsBridge } from '../bridge.js';
import { ErrorPopup } from './ErrorPopup.js';
import { FloatingButton, type ButtonState } from './FloatingButton.js';
import { usePopupState } from './popup-state.js';
import {
  readPreferences,
  writePreferences,
  type Preferences,
  type Theme,
} from './preferences.js';
import { useBusy, useErrors } from './store.js';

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

export function Devtools({ bridge }: { bridge: DevtoolsBridge }) {
  const [preferences, setPreferences] = useState(readPreferences);
  const theme = useResolvedTheme(preferences.theme);
  const errors = useErrors(bridge);
  const busy = useBusy(bridge);
  const popup = usePopupState(errors);

  const update = (change: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...change };
      writePreferences(next);
      return next;
    });
  };

  // Errors before loading: a red button says more than a turning one
  const errorCount = errors.length;
  const state: ButtonState =
    errorCount > 0 ? 'errors' : busy ? 'loading' : 'idle';

  return (
    <div className="rdt-root" data-theme={theme}>
      <FloatingButton
        state={state}
        destination={busy}
        errorCount={errorCount}
        corner={preferences.position}
        onMove={(position) => update({ position })}
        // Until the panel exists (RFC-0019, ticket 10), the popup again
        onActivate={popup.show}
      />
      <ErrorPopup
        bridge={bridge}
        entries={popup.entries}
        selectedId={popup.selectedId}
        open={popup.open}
        onSelect={popup.select}
        onClose={popup.close}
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

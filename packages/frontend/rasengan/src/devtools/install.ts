// Installs the bridge before the application starts (RFC-0019, section 2).
// Called by the virtual module `virtual:rasengan/devtools`, whose script comes
// before the entry of the application: the listeners below are there before
// the first module of the application runs ([Decision 0031]).
import {
  BRIDGE_KEY,
  createBridge,
  readBridge,
  type RecordingBridge,
} from './bridge.js';

/** The part of `import.meta.hot` the bridge uses. */
export interface HotContext {
  on(event: string, listener: (payload: any) => void): void;
  off?(event: string, listener: (payload: any) => void): void;
}

export interface InstallOptions {
  /**
   * `import.meta.hot` of the virtual module. Vite sets it in each module that
   * names it, so the virtual module reads it and gives it here.
   */
  hot?: HotContext;
  /** The version of `rasengan`. */
  version?: string;
  /** Loads the document again: `location.reload()` by default. */
  reload?: () => void;
}

/** What the plugin of `rasengan` sends when a module of the server changes. */
export const SERVER_UPDATE_EVENT = 'rasengan:server-update';

/** The bridge, with the function that removes it and its listeners. */
export interface InstalledBridge {
  bridge: RecordingBridge;
  uninstall(): void;
}

/** A script element that failed to load: a module of the application. */
function isScriptFailure(event: Event): event is Event & {
  target: HTMLScriptElement;
} {
  const target = event.target as { tagName?: unknown } | null;
  return (
    !(event instanceof ErrorEvent) &&
    typeof target?.tagName === 'string' &&
    target.tagName.toUpperCase() === 'SCRIPT'
  );
}

/**
 * Puts a bridge on `globalThis` and listens for the errors of the page. Once
 * there, a second call gives the same bridge and installs nothing more.
 */
export function installBridge(options: InstallOptions = {}): InstalledBridge {
  const existing = readBridge();
  if (existing) return { bridge: existing, uninstall: () => {} };

  const bridge = createBridge({ version: options.version });
  const target = globalThis as typeof globalThis & {
    [BRIDGE_KEY]?: RecordingBridge;
  };
  target[BRIDGE_KEY] = bridge;

  // Until the browser entry sets `bridge.app`, the application has not
  // started: an error then stops it (RFC-0019, section 7)
  const uncaughtSource = () => (bridge.app ? 'runtime' : 'startup');

  // In the capture phase: the `error` of a script that fails to load does not
  // bubble, it only reaches `window` on the way down
  const onError = (event: Event) => {
    try {
      if (event instanceof ErrorEvent) {
        bridge.report(
          event.error ?? new Error(event.message),
          uncaughtSource()
        );
      } else if (isScriptFailure(event)) {
        const source = event.target.src || 'an inline script';
        bridge.report(new Error(`Failed to load ${source}`), 'startup');
      }
    } catch (error) {
      console.error('[rasengan] The devtools failed:', error);
    }
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    try {
      bridge.report(event.reason, uncaughtSource());
    } catch (error) {
      console.error('[rasengan] The devtools failed:', error);
    }
  };

  const onViteError = (payload: {
    err?: { message: string; stack?: string };
  }) => {
    try {
      if (payload?.err) bridge.report(payload.err, 'build');
    } catch (error) {
      console.error('[rasengan] The devtools failed:', error);
    }
  };

  // A page that failed to start is ours to reload: Vite reloads it only when
  // its own overlay is on screen, and `rasengan` turns it off
  const reload = options.reload ?? (() => window.location.reload());
  const onBeforeUpdate = () => {
    try {
      const failedToStart =
        !bridge.app &&
        bridge.errors.entries.some(
          ({ source }) => source === 'build' || source === 'startup'
        );
      if (failedToStart) reload();
    } catch (error) {
      console.error('[rasengan] The devtools failed:', error);
    }
  };

  const onAfterUpdate = () => {
    try {
      bridge.clearBuildErrors();
    } catch (error) {
      console.error('[rasengan] The devtools failed:', error);
    }
  };

  const onServerUpdate = () => {
    try {
      bridge.retryLoaders();
    } catch (error) {
      console.error('[rasengan] The devtools failed:', error);
    }
  };

  window.addEventListener('error', onError, true);
  window.addEventListener('unhandledrejection', onRejection);
  options.hot?.on('vite:error', onViteError);
  options.hot?.on('vite:beforeUpdate', onBeforeUpdate);
  options.hot?.on('vite:afterUpdate', onAfterUpdate);
  options.hot?.on(SERVER_UPDATE_EVENT, onServerUpdate);

  return {
    bridge,
    uninstall() {
      window.removeEventListener('error', onError, true);
      window.removeEventListener('unhandledrejection', onRejection);
      options.hot?.off?.('vite:error', onViteError);
      options.hot?.off?.('vite:beforeUpdate', onBeforeUpdate);
      options.hot?.off?.('vite:afterUpdate', onAfterUpdate);
      options.hot?.off?.(SERVER_UPDATE_EVENT, onServerUpdate);
      if (target[BRIDGE_KEY] === bridge) delete target[BRIDGE_KEY];
    },
  };
}

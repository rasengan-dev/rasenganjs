// Mounts the interface of the devtools (RFC-0019, section 9): an element at
// the end of `<body>`, a Shadow DOM, and a React root of their own, outside
// the tree of the application ([Decision 0031]).
import { createRoot } from 'react-dom/client';
import type { DevtoolsBridge } from './bridge.js';
import { Devtools, DevtoolsErrorBoundary } from './ui/Devtools.js';
import { HOST_STYLE, STYLES } from './ui/styles.js';

/** The tag of the element the devtools live in. */
export const HOST_TAG = 'rasengan-devtools';

/**
 * Shows the devtools over the page, and returns the function that removes
 * them. Does nothing without a document (on the server), and when the
 * devtools are already there. A failure goes to the console and stops there.
 */
/** How the devtools show. */
export interface MountOptions {
  /**
   * The floating button and the panel, on by default. `false` with
   * `devtools: false` in `rasengan.config.js`: the popup alone remains.
   */
  panel?: boolean;
}

export function mountDevtools(
  bridge: DevtoolsBridge,
  options: MountOptions = {}
): () => void {
  if (typeof document === 'undefined') return () => {};
  if (document.querySelector(HOST_TAG)) return () => {};

  try {
    return mount(bridge, options.panel !== false);
  } catch (error) {
    console.error('[rasengan] The devtools could not start:', error);
    return () => {};
  }
}

function mount(bridge: DevtoolsBridge, panel: boolean): () => void {
  const host = document.createElement(HOST_TAG);
  // The one element of ours the styles of the application can reach
  host.setAttribute('style', HOST_STYLE);

  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = STYLES;
  const container = document.createElement('div');
  shadow.append(style, container);

  // The application may replace the content of `<body>`, or `<body>`
  // itself: the devtools then go back at the end of it
  let watchedBody: HTMLElement | null = null;
  const place = () => {
    const body = document.body;
    if (!body) return;
    if (body !== watchedBody) {
      watchedBody = body;
      observer.observe(body, { childList: true });
    }
    if (host.parentNode !== body) body.append(host);
  };
  const observer = new MutationObserver(place);
  observer.observe(document.documentElement, { childList: true });
  place();

  const root = createRoot(container, {
    // Different from the identifiers of the application, so that `useId()`
    // never gives the same one twice in the page
    identifierPrefix: 'rasengan-devtools-',
    // `DevtoolsErrorBoundary` writes it to the console
    onCaughtError: () => {},
    // Not `reportError()`, the default: the bridge would record a failure of
    // the devtools as an error of the application
    onUncaughtError: (error) => {
      console.error('[rasengan] The devtools failed:', error);
    },
  });
  root.render(
    <DevtoolsErrorBoundary>
      <Devtools bridge={bridge} panel={panel} />
    </DevtoolsErrorBoundary>
  );

  return () => {
    observer.disconnect();
    root.unmount();
    host.remove();
  };
}

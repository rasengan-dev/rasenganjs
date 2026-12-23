import { hydrateRoot, createRoot } from 'react-dom/client';
import { StrictMode, FunctionComponent } from 'react';
import { type AppProps } from '../../core/index.js';
import { RootComponent } from '../template.js';
import { compileRouter, RouterComponent } from '@rasenganjs/router';
import { atServerPosition } from '../tree-position.js';
import { createClientRouter } from './router.js';
import { isStaticBuild } from '@rasenganjs/router/client';
import { ErrorBoundaryFallback } from '../../error-overlay/ErrorBoundaryFallback.js';
import { withBridge } from '../../devtools/bridge.js';

const isSpaMode = Boolean(window.__RASENGAN_SPA_MODE__);

export default async function renderApp(
  App: FunctionComponent<AppProps>,
  AppRouter: Promise<RouterComponent>,
  options: {
    reactStrictMode?: boolean;
  }
) {
  // The error of a page the server could not render
  const ssrError = window.__RASENGAN_SSR_ERROR__;
  if (ssrError) {
    withBridge((bridge) => bridge.report(ssrError, 'server'));
  }

  // Get root element
  const root = document.getElementById('root');

  if (!root) {
    throw new Error('#root element not found in the DOM');
  }

  // Resolve app router
  const RasenganRouter = await AppRouter;

  // Detect dev mode
  const devMode =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;

  // Start the router from the page of the server
  const { router, Component: ClientRouter } = await createClientRouter(
    RasenganRouter,
    { isSpaMode, preload: !ssrError, devMode }
  );

  // The devtools read the router from here on (RFC-0019, section 3)
  withBridge((bridge) =>
    bridge.setApp({
      router,
      routes: compileRouter(RasenganRouter),
      mode: isSpaMode
        ? 'single-page'
        : isStaticBuild(window)
          ? 'static'
          : 'server',
    })
  );

  // Generate app tree
  const appContent = options.reactStrictMode ? (
    <StrictMode>
      <App
        Component={(props) => (
          <RootComponent {...props} Router={ClientRouter} />
        )}
      />
    </StrictMode>
  ) : (
    <App
      Component={(props) => <RootComponent {...props} Router={ClientRouter} />}
    />
  );
  // One child, as `TemplateLayout` renders on the server: `useId()` depends
  // on the number of children. The devtools render in a root of their own
  const appTree = <ErrorBoundaryFallback>{appContent}</ErrorBoundaryFallback>;

  // Render app
  if (isSpaMode) {
    // No SSR markup, so start fresh
    createRoot(root, {
      onCaughtError: (error) => {
        console.error(error);
      },
      onUncaughtError(error, errorInfo) {
        console.error(error);
        console.error(errorInfo);
      },
      onRecoverableError: reportRecoverableError,
    }).render(appTree);
  } else {
    // SSR markup present, hydrate instead of re-rendering
    hydrateRoot(root, atServerPosition(root, appTree), {
      onCaughtError: (error) => {
        console.error(error);
      },
      onRecoverableError: reportRecoverableError,
    });
  }
}

/**
 * An error React recovered from, a markup that differs at hydration most of
 * the time: to the console, and to the devtools.
 */
function reportRecoverableError(
  error: unknown,
  errorInfo: { componentStack?: string }
) {
  console.error(error);
  console.error(errorInfo);
  withBridge((bridge) =>
    bridge.report(error, 'hydration', {
      componentStack: errorInfo.componentStack,
    })
  );
}

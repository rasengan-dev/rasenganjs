// @vitest-environment jsdom
// What the error overlay should do in development (RFC-0019, ticket 01). Each
// gap was an `it.fails` until the ticket named in its title closed it.
import { act, type FunctionComponent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  notFound,
  redirect,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
} from '@rasenganjs/router';
import { Outlet, useRevalidator } from '../../index.js';
import type { AppProps } from '../../core/types.js';
import { renderErrorPage } from '../../entries/server/error-template.js';
import {
  installBridge,
  type HotContext,
  type InstalledBridge,
} from '../../devtools/install.js';

const App: FunctionComponent<AppProps> = ({ Component, children }) => (
  <Component>{children}</Component>
);

/** One page, in a layout with a button that loads the data again. */
function makeRouter(loader?: PageComponent['loader']) {
  const Home: PageComponent = () => <p id="page">the page</p>;
  Home.path = '/';
  Home.metadata = { title: 'Home', description: '' };
  if (loader) Home.loader = loader;

  const Layout: LayoutComponent = () => {
    const { revalidate } = useRevalidator();
    return (
      <main>
        <button id="again" onClick={() => void revalidate()} />
        <Outlet />
      </main>
    );
  };
  Layout.path = '/';

  const router = new RouterComponent();
  router.layout = Layout;
  router.pages = [Home];
  router.routers = [];
  router.useParentLayout = true;
  return router;
}

let installed: InstalledBridge | undefined;

/**
 * Starts an application in the browser, with a new copy of its modules. The
 * bridge comes first, as the script of `virtual:rasengan/devtools` does.
 */
async function start({
  app = App,
  router = Promise.resolve(makeRouter()),
  html = '',
  hydrates = false,
  hot,
}: {
  app?: FunctionComponent<AppProps>;
  router?: Promise<RouterComponent>;
  html?: string;
  hydrates?: boolean;
  hot?: HotContext;
} = {}) {
  document.body.innerHTML = `<div id="root">${html}</div>`;
  window.__RASENGAN_SPA_MODE__ = !hydrates;

  vi.resetModules();
  installed = installBridge({ hot });
  const { default: renderApp } = await import('../../entries/client/render.js');

  const started = act(async () => {
    await renderApp(app, router, {});
  });
  return {
    started,
    errors: () =>
      installed!.bridge.errors.entries.map(({ error, source }) => ({
        message: error.message,
        source,
      })),
  };
}

/** An error nobody caught, as the browser reports it. */
const throwInWindow = (error: Error) =>
  window.dispatchEvent(
    new ErrorEvent('error', { error, message: error.message })
  );

// Without a listener of its own, Vitest takes the error for one of the test
const ignore = () => {};
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '/');
  window.addEventListener('error', ignore);
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  window.removeEventListener('error', ignore);
  delete window.__RASENGAN_SSR_ERROR__;
  installed?.uninstall();
  installed = undefined;
  vi.restoreAllMocks();
});

describe('errors in development', () => {
  // What the tests below rely on: without it they would fail for another reason
  it('keeps an error thrown once the page is there', async () => {
    const { started, errors } = await start();
    await started;
    expect(document.querySelector('#page')).not.toBeNull();

    await act(async () => void throwInWindow(new Error('late')));
    expect(errors()).toEqual([{ message: 'late', source: 'runtime' }]);
  });

  it('gap 1, ticket 05: an error leaves once it is fixed', async () => {
    let broken = true;
    const loader = async () => {
      if (broken) throw new Error('broken loader');
      return { props: {} };
    };
    const { started, errors } = await start({
      router: Promise.resolve(makeRouter(loader)),
    });
    await started;
    await vi.waitFor(() => expect(errors()).toHaveLength(1));

    broken = false;
    await act(async () => {
      document.querySelector<HTMLButtonElement>('#again')!.click();
    });
    await vi.waitFor(() =>
      expect(document.querySelector('#page')).not.toBeNull()
    );

    expect(errors()).toEqual([]);
  });

  it('gap 2, ticket 03: an error thrown before the first render is kept', async () => {
    let settle!: (router: RouterComponent) => void;
    const { started, errors } = await start({
      router: new Promise((resolve) => (settle = resolve)),
    });

    throwInWindow(new Error('early'));
    settle(makeRouter());
    await started;

    expect(errors().map(({ message }) => message)).toEqual(['early']);
  });

  it('gap 3, ticket 03: a hydration error is kept', async () => {
    const { started, errors } = await start({
      app: () => <p>browser</p>,
      html: '<p>server</p>',
      hydrates: true,
    });
    await started;
    expect(String(consoleError.mock.calls[0]?.[0])).toContain('Hydration');

    expect(errors()).toHaveLength(1);
  });

  it('gap 4, ticket 03: an error that repeats makes one entry', async () => {
    const { started, errors } = await start();
    await started;

    const error = new Error('again');
    await act(async () => {
      throwInWindow(error);
      throwInWindow(error);
    });

    expect(errors()).toHaveLength(1);
  });

  it('gap 5, ticket 04: an error of the server says so', async () => {
    window.__RASENGAN_SSR_ERROR__ = { name: 'Error', message: 'no page' };
    const { started, errors } = await start();
    await started;

    expect(errors()).toEqual([{ message: 'no page', source: 'server' }]);
  });

  it('gap 6, ticket 04: notFound() is not an error', async () => {
    const loader = vi.fn(async () => {
      throw notFound('nobody here');
    });
    const { started, errors } = await start({
      router: Promise.resolve(makeRouter(loader)),
    });
    await started;
    await vi.waitFor(() => expect(loader).toHaveBeenCalled());

    expect(errors()).toEqual([]);
  });

  it('gap 7, ticket 04: the error page carries any message', () => {
    const html = renderErrorPage(new Error('found </script> in a string'));

    const page = new DOMParser().parseFromString(html, 'text/html');
    const script = [...page.querySelectorAll('script')].find((element) =>
      element.textContent!.includes('__RASENGAN_SSR_ERROR__')
    )!;
    const target: { __RASENGAN_SSR_ERROR__?: { message: string } } = {};
    new Function('window', script.textContent!)(target);

    expect(target.__RASENGAN_SSR_ERROR__!.message).toBe(
      'found </script> in a string'
    );
  });
});

// The table of RFC-0019, section 7: the source of each error, and whether it
// is blocking (it opens the popup)
describe('the source of each error', () => {
  /** The errors of the bridge, with their source and whether they block. */
  const recorded = () =>
    installed!.bridge.errors.entries.map(({ error, source, blocking }) => ({
      message: error.message,
      source,
      blocking,
    }));

  it('a module that Vite cannot transform: build, blocking', async () => {
    let send!: (payload: any) => void;
    const hot: HotContext = {
      on: (event, listener) => {
        if (event === 'vite:error') send = listener;
      },
    };
    const { started } = await start({ hot });
    await started;

    send({ err: { message: 'Unexpected token' } });

    expect(recorded()).toEqual([
      { message: 'Unexpected token', source: 'build', blocking: true },
    ]);
  });

  it('a module of the application fails to load: startup, blocking', async () => {
    let settle!: (router: RouterComponent) => void;
    const { started } = await start({
      router: new Promise((resolve) => (settle = resolve)),
    });

    const script = document.createElement('script');
    script.src = 'http://localhost/src/main.tsx';
    document.body.append(script);
    script.dispatchEvent(new Event('error'));
    throwInWindow(new Error('main.tsx threw while it ran'));
    settle(makeRouter());
    await started;

    expect(recorded()).toEqual([
      {
        message: 'Failed to load http://localhost/src/main.tsx',
        source: 'startup',
        blocking: true,
      },
      {
        message: 'main.tsx threw while it ran',
        source: 'startup',
        blocking: true,
      },
    ]);
  });

  it('a component throws while rendering: render, blocking', async () => {
    const router = makeRouter();
    const Broken: PageComponent = () => {
      throw new Error('cannot render');
    };
    Broken.path = '/';
    Broken.metadata = { title: 'Broken', description: '' };
    router.pages = [Broken];
    const { started } = await start({ router: Promise.resolve(router) });
    await started;

    await vi.waitFor(() =>
      expect(recorded()).toEqual([
        { message: 'cannot render', source: 'render', blocking: true },
      ])
    );
  });

  it('a loader throws: loader, blocking, a thrown Response too', async () => {
    const { started } = await start({
      router: Promise.resolve(
        makeRouter(async () => {
          throw new Response('no access', { status: 403 });
        })
      ),
    });
    await started;

    await vi.waitFor(() =>
      expect(recorded()).toEqual([
        {
          message: expect.stringMatching(/^403/),
          source: 'loader',
          blocking: true,
        },
      ])
    );
  });

  it('the server cannot render the page: server, blocking', async () => {
    window.__RASENGAN_SSR_ERROR__ = { name: 'Error', message: 'no page' };
    const { started } = await start();
    await started;

    expect(recorded()).toEqual([
      { message: 'no page', source: 'server', blocking: true },
    ]);
  });

  it('an event handler or a timer throws: runtime, not blocking', async () => {
    const { started } = await start();
    await started;

    await act(async () => void throwInWindow(new Error('in a handler')));

    expect(recorded()).toEqual([
      { message: 'in a handler', source: 'runtime', blocking: false },
    ]);
  });

  it('a promise nobody handles is rejected: runtime, not blocking', async () => {
    const { started } = await start();
    await started;

    const rejection = new Event('unhandledrejection') as PromiseRejectionEvent;
    Object.defineProperty(rejection, 'reason', {
      value: new Error('rejected'),
    });
    await act(async () => void window.dispatchEvent(rejection));

    expect(recorded()).toEqual([
      { message: 'rejected', source: 'runtime', blocking: false },
    ]);
  });

  it('the markup differs at hydration: hydration, not blocking', async () => {
    const { started } = await start({
      app: () => <p>browser</p>,
      html: '<p>server</p>',
      hydrates: true,
    });
    await started;

    expect(recorded()).toEqual([
      expect.objectContaining({ source: 'hydration', blocking: false }),
    ]);
  });

  it('notFound() is an event, not an error', async () => {
    const { started } = await start({
      router: Promise.resolve(
        makeRouter(async () => {
          throw notFound();
        })
      ),
    });
    await started;

    // The loader events of the router are there too (ticket 09)
    await vi.waitFor(() =>
      expect(
        installed!.bridge.events.entries.filter(
          (event) => event.type === 'not-found'
        )
      ).toEqual([expect.objectContaining({ type: 'not-found', path: '/' })])
    );
    expect(recorded()).toEqual([]);
    // The default error boundary shows the not-found page, not a blank one
    expect(document.body.textContent).toContain('Page not found');
  });

  it('redirect() is not an error, and not a not-found event', async () => {
    const router = makeRouter(async () => {
      if (window.location.pathname === '/') throw redirect('/elsewhere');
      return { props: {} };
    });
    const { started } = await start({ router: Promise.resolve(router) });
    await started;

    expect(recorded()).toEqual([]);
    // The router reports what it did (ticket 09): a redirect, no `not-found`
    const events = installed!.bridge.events.entries;
    expect(events.some((event) => event.type === 'not-found')).toBe(false);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'loader', outcome: 'redirect' })
    );
  });
});

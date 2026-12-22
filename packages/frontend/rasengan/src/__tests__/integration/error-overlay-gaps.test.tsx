// @vitest-environment jsdom
// What the error overlay should do in development, and does not do yet
// (RFC-0019, ticket 01). `it.fails` passes while the gap exists: the ticket named
// in the title closes it, and turns `it.fails` into `it`.
import { act, type FunctionComponent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  notFound,
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
} from '@rasenganjs/router';
import { Outlet, useRevalidator } from '../../index.js';
import type { AppProps } from '../../core/types.js';
import { renderErrorPage } from '../../entries/server/error-template.js';
import { installBridge, type InstalledBridge } from '../../devtools/install.js';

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
}: {
  app?: FunctionComponent<AppProps>;
  router?: Promise<RouterComponent>;
  html?: string;
  hydrates?: boolean;
} = {}) {
  document.body.innerHTML = `<div id="root">${html}</div>`;
  window.__RASENGAN_SPA_MODE__ = !hydrates;

  vi.resetModules();
  installed = installBridge();
  const { default: renderApp } = await import('../../entries/client/render.js');
  const { errorStore } = await import('../../error-overlay/index.js');

  const started = act(async () => {
    await renderApp(app, router, {});
  });
  return {
    started,
    errors: () =>
      errorStore
        .getErrors()
        .map(({ error, source }) => ({ message: error.message, source })),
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

  it.fails('gap 1, ticket 05: an error leaves once it is fixed', async () => {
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

  it.fails('gap 5, ticket 04: an error of the server says so', async () => {
    window.__RASENGAN_SSR_ERROR__ = { name: 'Error', message: 'no page' };
    const { started, errors } = await start();
    await started;

    expect(errors()).toEqual([{ message: 'no page', source: 'server' }]);
  });

  it.fails('gap 6, ticket 04: notFound() is not an error', async () => {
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

  it.fails('gap 7, ticket 04: the error page carries any message', () => {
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

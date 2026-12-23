// @vitest-environment jsdom
// A whole page, as in production: `pages()` and `render()` write the document,
// then `renderApp()` hydrates its root element.
import {
  act,
  Suspense,
  use,
  useEffect,
  useId,
  type FunctionComponent,
} from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pages } from '@rasenganjs/router/server';
import {
  RouterComponent,
  type LayoutComponent,
  type PageComponent,
  type TemplateProps,
} from '@rasenganjs/router';
import { Outlet } from '../../index.js';
import type { AppProps } from '../../core/types.js';
import { render } from '../../entries/server/entry.server.js';
import { renderPage } from '../../server/pages/render.js';

const App: FunctionComponent<AppProps> = ({ Component, children }) => (
  <Component>{children}</Component>
);

const Template = ({ Head, Body, Script }: TemplateProps) => (
  <html lang="en">
    <Head>
      <meta charSet="UTF-8" />
    </Head>
    <Body>
      <Script />
    </Body>
  </html>
);

/** The root element is deeper, and after other elements that use `useId()`. */
const Banner = () => <p className="banner">{useId()}</p>;
const NestedTemplate = ({ Head, Body, Script }: TemplateProps) => {
  useId();
  return (
    <html lang="en">
      <Head />
      {null}
      {[
        null,
        null,
        null,
        null,
        <Body key="body">
          <Banner />
          <Script />
        </Body>,
        null,
      ]}
    </html>
  );
};

/** Deep enough for React to need more than 30 bits. */
const DeepTemplate = ({ Head, Body }: TemplateProps) => {
  let body = <Body />;
  for (let depth = 0; depth < 12; depth++) {
    body = (
      <>
        {null}
        {null}
        {null}
        {body}
      </>
    );
  }
  return (
    <html>
      <Head />
      {body}
    </html>
  );
};

/**
 * What `useId()` gave in the browser. React does not patch an attribute that
 * differs, so the document alone does not show the difference.
 */
let browser: Record<string, string> = {};

const Identified = ({ name }: { name: string }) => {
  const id = useId();
  useEffect(() => {
    browser[name] = id;
  }, []);
  return <i data-name={name} id={id} />;
};

/** A page read twice: once by the server, once by the browser. */
function makeRouter(slow: Promise<string>) {
  const Slow = () => (
    <>
      <b>{use(slow)}</b>
      <Identified name="slow" />
    </>
  );
  const Home: PageComponent = () => (
    <section>
      <Identified name="first" />
      <Identified name="second" />
      <Suspense fallback={<em>waiting</em>}>
        <Slow />
      </Suspense>
    </section>
  );
  Home.path = '/';
  Home.metadata = { title: 'Home', description: '' };
  const Layout: LayoutComponent = () => (
    <main>
      <Identified name="layout" />
      <Outlet />
    </main>
  );
  Layout.path = '/';

  const router = new RouterComponent();
  router.layout = Layout;
  router.pages = [Home];
  router.routers = [];
  router.useParentLayout = true;
  return router;
}

const identifiers = (root: ParentNode) =>
  Object.fromEntries(
    [...root.querySelectorAll('#root [data-name]')].map((element) => [
      element.getAttribute('data-name'),
      element.id,
    ])
  );

async function visit(
  template: FunctionComponent<TemplateProps>,
  { generated = false, strict = false } = {}
) {
  let settle!: (text: string) => void;
  const slow = new Promise<string>((resolve) => (settle = resolve));

  const handler = pages({
    build: { router: makeRouter(slow) },
    render: (page) =>
      renderPage(page, render, { modules: { App, Template: template } }),
  });
  const response = generated
    ? (await handler.prerender('/')).document
    : await handler({ request: new Request('http://localhost/') });

  // What the browser has before the slow part of the page
  let html = '';
  let shell = '';
  const decoder = new TextDecoder();
  const reader = response.body!.getReader();
  for (;;) {
    const pending = reader.read();
    if (!shell) {
      const quiet = new Promise<null>((r) => setTimeout(r, 50, null));
      if ((await Promise.race([pending, quiet])) === null) {
        shell = html;
        settle('slow content');
      }
    }
    const { done, value } = await pending;
    if (done) break;
    html += decoder.decode(value, { stream: true });
  }

  document.documentElement.innerHTML = html
    .replace(/^[\s\S]*?<html[^>]*>/, '')
    .replace(/<\/html>[\s\S]*$/, '');
  for (const script of document.querySelectorAll('script:not([type])')) {
    new Function(script.textContent!)();
  }
  // React waits up to 300 ms before it reveals the streamed content
  await vi.waitFor(() => expect(identifiers(document)).toHaveProperty('slow'));
  const server = identifiers(document);

  vi.resetModules();
  const { default: renderApp } = await import('../../entries/client/render.js');
  await act(async () => {
    await renderApp(App, Promise.resolve(makeRouter(slow)), {
      reactStrictMode: strict,
    });
  });
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(browser).toHaveProperty('slow');
  });

  return { html, shell, server };
}

let errors: ReturnType<typeof vi.spyOn>;
/** The errors of React, without the one due to a server in the same process. */
const reported = () =>
  errors.mock.calls.filter(
    ([message]) => !String(message).includes('multiple renderers concurrently')
  );
beforeEach(() => {
  browser = {};
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '/');
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  delete (window as any).__rasenganHydration;
  vi.restoreAllMocks();
});

describe('a page hydrated by renderApp()', () => {
  it.each([
    ['the usual template', Template, {}],
    ['the usual template, in strict mode', Template, { strict: true }],
    ['a page generated at build time', Template, { generated: true }],
    ['a template that nests the body', NestedTemplate, {}],
  ])('keeps the useId() of the server: %s', async (_, template, options) => {
    const { server } = await visit(template, options);

    expect(reported()).toEqual([]);
    expect(Object.keys(server)).toEqual(['layout', 'first', 'second', 'slow']);
    expect(new Set(Object.values(server)).size).toBe(4);
    expect(browser).toEqual(server);
    expect(document.querySelector('#root b')!.textContent).toBe('slow content');
  });

  it('hydrates a root whose position does not fit in one identifier', async () => {
    await visit(DeepTemplate);

    expect(Object.keys(browser)).toHaveLength(4);
    expect(document.querySelector('#root b')!.textContent).toBe('slow content');
  });

  it('streams the page: the shell leaves before the slow content', async () => {
    const { shell, html } = await visit(Template);

    expect(shell).toContain('waiting');
    expect(shell).not.toContain('slow content');
    expect(html).toContain('slow content');
  });
});

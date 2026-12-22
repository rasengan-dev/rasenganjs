import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TemplateLayout } from '../../../entries/server/index.js';
import type { TemplateProps } from '@rasenganjs/router';

const RawTemplate = ({ Head, Body, Script }: TemplateProps) => (
  <html>
    <Head />
    <Body />
    <Script />
  </html>
);

describe('TemplateLayout', () => {
  it('forwards metadata and assets through to the rendered Head', () => {
    const html = renderToStaticMarkup(
      <TemplateLayout
        Template={RawTemplate}
        metadata={{ page: { title: 'My Page', description: '' }, layout: {} }}
      />
    );
    expect(html).toContain('<title>My Page</title>');
  });

  it('flags SPA mode via a window.__RASENGAN_SPA_MODE__ inline script set to true', () => {
    const html = renderToStaticMarkup(
      <TemplateLayout Template={RawTemplate} isSpaMode={true} />
    );
    // Not a module script: the application's entry, which reads the flag,
    // would run first
    expect(html).toContain('<script>window.__RASENGAN_SPA_MODE__=true;');
  });

  it('flags non-SPA mode via the same global set to false', () => {
    const html = renderToStaticMarkup(
      <TemplateLayout Template={RawTemplate} isSpaMode={false} />
    );
    expect(html).toContain('window.__RASENGAN_SPA_MODE__=false;');
  });

  it('injects a /src/index bootstrap script in SPA mode only when no assets are provided', () => {
    const withoutAssets = renderToStaticMarkup(
      <TemplateLayout Template={RawTemplate} isSpaMode={true} />
    );
    expect(withoutAssets).toContain('src="/src/index"');

    const withAssets = renderToStaticMarkup(
      <TemplateLayout
        Template={RawTemplate}
        isSpaMode={true}
        assets={[<link key="a" rel="stylesheet" href="/a.css" />]}
      />
    );
    expect(withAssets).not.toContain('src="/src/index"');
  });

  it('renders the App inside the body, wrapped by ErrorBoundaryFallback, when App is provided', () => {
    const App = ({ children }: any) => <div id="app-marker">{children}</div>;

    const html = renderToStaticMarkup(
      <TemplateLayout
        Template={RawTemplate}
        App={App}
        StaticRouterComponent={<p>routed content</p>}
      />
    );

    expect(html).toContain('id="app-marker"');
    expect(html).toContain('routed content');
  });

  it('loads no devtools outside development', () => {
    const html = renderToStaticMarkup(
      <TemplateLayout Template={RawTemplate} isSpaMode={false} />
    );
    expect(html).not.toContain('virtual:rasengan/devtools');
  });

  it('renders no app content in the body when App is not provided', () => {
    const html = renderToStaticMarkup(
      <TemplateLayout Template={RawTemplate} />
    );
    expect(html).not.toContain('app-marker');
  });

  describe('in development', () => {
    const originalNodeEnv = process.env.NODE_ENV;
    beforeEach(() => {
      process.env.NODE_ENV = 'development';
    });
    afterEach(() => {
      process.env.NODE_ENV = originalNodeEnv;
    });

    // An `async` entry could run before the refresh preamble while a page is
    // still streaming, and fail on `$RefreshSig$`
    it('loads the entry after the refresh preamble, as a plain module script', () => {
      const html = renderToStaticMarkup(
        <TemplateLayout Template={RawTemplate} isSpaMode={false} />
      );

      const preamble = html.indexOf('__vite_plugin_react_preamble_installed__');
      const entry = html.indexOf('<script type="module" src="/src/index">');
      expect(preamble).toBeGreaterThan(-1);
      expect(entry).toBeGreaterThan(preamble);
      expect(html).not.toMatch(/src="\/src\/index"[^>]*async/);
    });

    // RFC-0019, ticket 03: the bridge records the errors of the first module,
    // and the error Vite sends while the page loads
    it('loads the devtools first, before the client of Vite', () => {
      for (const isSpaMode of [false, true]) {
        const html = renderToStaticMarkup(
          <TemplateLayout Template={RawTemplate} isSpaMode={isSpaMode} />
        );

        const devtools = html.indexOf(
          '<script type="module" src="/@id/virtual:rasengan/devtools">'
        );
        const client = html.indexOf('src="/@vite/client"');
        const entry = html.indexOf('src="/src/index"');
        expect(devtools).toBeGreaterThan(-1);
        expect(client).toBeGreaterThan(devtools);
        expect(entry).toBeGreaterThan(client);
      }
    });

    it('writes the entry once in single-page application mode', () => {
      const html = renderToStaticMarkup(
        <TemplateLayout Template={RawTemplate} isSpaMode={true} />
      );

      expect(html.split('src="/src/index"')).toHaveLength(2);
    });
  });
});

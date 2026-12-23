import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readRouteModule,
  SERVER_LOADER_EXPORT,
  type PageComponent,
} from '../../index.js';

function component(extra: Partial<PageComponent> = {}): PageComponent {
  const Page: PageComponent = () => null;
  return Object.assign(Page, extra);
}

describe('readRouteModule()', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    vi.restoreAllMocks();
  });

  it('reads the loader export first', () => {
    const loader = async () => ({ props: {} });
    expect(readRouteModule({ default: component(), loader }).loader).toBe(
      loader
    );
  });

  it('says whether the loader runs on the server', () => {
    const loader = async () => ({ props: {} });
    expect(readRouteModule({ default: component(), loader }).serverLoader).toBe(
      true
    );
    // In the browser: the client build removed the export, left the marker
    expect(
      readRouteModule({
        default: component(),
        [SERVER_LOADER_EXPORT]: true,
      }).serverLoader
    ).toBe(true);
    expect(
      readRouteModule({ default: component({ loader }) }).serverLoader
    ).toBe(false);
    expect(readRouteModule({ default: component() }).serverLoader).toBe(false);
  });

  it('falls back to Page.loader', () => {
    const loader = async () => ({ props: {} });
    expect(readRouteModule({ default: component({ loader }) }).loader).toBe(
      loader
    );
  });

  it('throws when the module declares both, naming the file', () => {
    expect(() =>
      readRouteModule(
        {
          default: component({ loader: async () => ({ props: {} }) }),
          loader: async () => ({ props: {} }),
        },
        '/src/app/_routes/a.page.tsx'
      )
    ).toThrow('/src/app/_routes/a.page.tsx declares its loader twice');
  });

  it('warns once per file about Page.loader in development', () => {
    process.env.NODE_ENV = 'development';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const module = {
      default: component({ loader: async () => ({ props: {} }) }),
    };

    readRouteModule(module, '/src/app/_routes/warned.page.tsx');
    readRouteModule(module, '/src/app/_routes/warned.page.tsx');

    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).toContain('deprecated');
  });

  it('does not warn outside development', () => {
    process.env.NODE_ENV = 'production';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    readRouteModule(
      { default: component({ loader: async () => ({ props: {} }) }) },
      '/src/app/_routes/quiet.page.tsx'
    );

    expect(warn).not.toHaveBeenCalled();
  });

  it('reads generatePaths and headers from the module or the component', () => {
    const generatePaths = async () => ({ paths: [] });
    const headers = () => ({});
    const parts = readRouteModule({
      default: component(),
      generatePaths,
      headers,
    });
    expect(parts.generatePaths).toBe(generatePaths);
    expect(parts.headers).toBe(headers);
  });
});

// RFC-0020, ticket 02 (Decision 0035)
describe('readRouteModule(), the client loader', () => {
  it('reads the clientLoader export', () => {
    const clientLoader = async () => ({ props: {} });
    expect(
      readRouteModule({ default: component(), clientLoader }).clientLoader
    ).toBe(clientLoader);
  });

  it('falls back to Page.clientLoader', () => {
    const clientLoader = async () => ({ props: {} });
    expect(
      readRouteModule({ default: component({ clientLoader }) }).clientLoader
    ).toBe(clientLoader);
  });

  it('keeps hydrate on the function', () => {
    const clientLoader = Object.assign(async () => ({ props: {} }), {
      hydrate: true,
    });
    expect(
      readRouteModule({ default: component(), clientLoader }).clientLoader
        ?.hydrate
    ).toBe(true);
  });

  it('is absent when the module has none, and leaves the loader alone', () => {
    const loader = async () => ({ props: {} });
    const parts = readRouteModule({ default: component(), loader });
    expect(parts.clientLoader).toBeUndefined();
    expect(parts.loader).toBe(loader);
    expect(parts.serverLoader).toBe(true);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { readRouteModule, type PageComponent } from '../../index.js';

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

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  devtoolsModuleCode,
  devtoolsPlugin,
  plugins,
  serverUpdatePlugin,
} from '../../../core/plugins/index.js';

// Only `plugins` (loadRasenganGlobal, flatRoutesPlugin,
// flatApiRoutesPlugin — see core/plugins/index.ts's own `plugins[]`
// array) is exported from this module and none of their hooks read
// Vite's plugin `this` context, so they're callable directly as plain
// functions. The main `rasengan()` orchestrator plugin (config
// resolution, buildStart/generateBundle/closeBundle, SSG/adapter
// dispatch) relies on `this.environment`/`this.emitFile`/`this.getFileName`
// and the full Vite build lifecycle, and `rasenganConfigPlugin` /
// `buildOutputInformation` / `fixCPathPlugin` aren't exported at all —
// none of that is reachable from a unit test without either a real Vite
// build or a source change, so it's left to the existing manual/
// playground verification (already exercised extensively during the
// Vite 8 migration work).
const [loadRasenganGlobalPlugin, flatRoutesPlugin, flatApiRoutesPlugin] =
  plugins;

let dir: string;
let originalCwd: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'rasengan-plugins-'));
  originalCwd = process.cwd();
  process.chdir(dir);
});

afterEach(() => {
  process.chdir(originalCwd);
  rmSync(dir, { recursive: true, force: true });
});

describe('loadRasenganGlobal plugin', () => {
  it('defines an empty version when node_modules/rasengan/package.json is absent', async () => {
    const result: any = await (loadRasenganGlobalPlugin.config as Function)();
    const rasenganDefine = JSON.parse(result.define['Rasengan']);

    expect(rasenganDefine.version).toBe('');
    expect(rasenganDefine.ssr).toBe(true);
  });

  it('reads the real version from node_modules/rasengan/package.json when present', async () => {
    mkdirSync(join(dir, 'node_modules/rasengan'), { recursive: true });
    writeFileSync(
      join(dir, 'node_modules/rasengan/package.json'),
      JSON.stringify({ version: '9.9.9' })
    );

    const result: any = await (loadRasenganGlobalPlugin.config as Function)();
    const rasenganDefine = JSON.parse(result.define['Rasengan']);

    expect(rasenganDefine.version).toBe('9.9.9');
  });
});

describe('flatRoutesPlugin', () => {
  it('resolves its own virtual module id to the internal \\0-prefixed id', () => {
    const resolved = (flatRoutesPlugin.resolveId as Function)(
      'virtual:rasengan/router'
    );
    expect(resolved).toBe('\0virtual:rasengan/router');
  });

  it('returns undefined for an unrelated module id', () => {
    const resolved = (flatRoutesPlugin.resolveId as Function)('some/other/id');
    expect(resolved).toBeUndefined();
  });

  it('loads generated source that calls flatRoutes() over the _routes glob', async () => {
    const code: string = await (flatRoutesPlugin.load as Function)(
      '\0virtual:rasengan/router'
    );
    expect(code).toContain("from 'rasengan'");
    expect(code).toContain('flatRoutes(');
    expect(code).toContain('/src/app/_routes/**/layout.{js,ts,jsx,tsx}');
  });

  it('returns undefined when loading an unrelated id', async () => {
    const code = await (flatRoutesPlugin.load as Function)('some/other/id');
    expect(code).toBeUndefined();
  });
});

describe('flatApiRoutesPlugin', () => {
  it('defaults the API prefix to "/api" when there is no rasengan.config.js', async () => {
    const code: string = await (flatApiRoutesPlugin.load as Function)(
      '\0virtual:rasengan/api-router'
    );
    expect(code).toContain('flatApiRoutes(');
    expect(code).toContain('{ prefix: "/api" }');
  });

  it('reads a custom API prefix from a real rasengan.config.js when present', async () => {
    // Forces ESM interpretation for the plain .js config file the plugin
    // dynamically imports by that literal name.
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ type: 'module' })
    );
    writeFileSync(
      join(dir, 'rasengan.config.js'),
      `export default async () => ({ api: { prefix: '/v1' } });`
    );

    const code: string = await (flatApiRoutesPlugin.load as Function)(
      '\0virtual:rasengan/api-router'
    );
    expect(code).toContain('{ prefix: "/v1" }');
  });

  it('resolves its own virtual module id', () => {
    const resolved = (flatApiRoutesPlugin.resolveId as Function)(
      'virtual:rasengan/api-router'
    );
    expect(resolved).toBe('\0virtual:rasengan/api-router');
  });
});

// RFC-0019, ticket 03
describe('devtoolsPlugin', () => {
  const plugin = devtoolsPlugin();

  it('applies to the development server only', () => {
    expect(plugin.apply).toBe('serve');
  });

  it('optimizes the devtools from the start, found from rasengan', () => {
    const config: any = (plugin.config as Function)();
    expect(config.optimizeDeps.include).toEqual([
      'rasengan > @rasenganjs/devtools',
    ]);
  });

  it('resolves its own virtual module id', () => {
    const resolved = (plugin.resolveId as Function)(
      'virtual:rasengan/devtools'
    );
    expect(resolved).toBe('\0virtual:rasengan/devtools');
  });

  it('resolves the devtools from the folder of rasengan', async () => {
    const resolve = vi.fn(async () => ({ id: '/devtools.js' }));
    const resolved = await (plugin.resolveId as Function).call(
      { resolve },
      '@rasenganjs/devtools',
      '\0virtual:rasengan/devtools'
    );

    expect(resolved).toEqual({ id: '/devtools.js' });
    const [, importer] = resolve.mock.calls[0] as unknown as [string, string];
    expect(importer).toMatch(/core[\\/]plugins[\\/]index\.ts$/);
  });

  it('installs the bridge before it loads the interface', () => {
    const code = devtoolsModuleCode(
      '/rasengan/dist/devtools/install.js',
      '2.0.0'
    );

    const install = code.indexOf('installBridge({ hot: import.meta.hot');
    const load = code.indexOf('import("@rasenganjs/devtools")');
    expect(code).toContain("addEventListener('DOMContentLoaded'");
    expect(code).toContain(
      'import { installBridge } from "/rasengan/dist/devtools/install.js"'
    );
    expect(code).toContain('version: "2.0.0"');
    expect(install).toBeGreaterThan(-1);
    expect(load).toBeGreaterThan(install);
    expect(code).toContain('mountDevtools(bridge, { panel: true })');
  });

  it('reads the devtools setting of rasengan.config.js', async () => {
    const load = async (config: string | undefined) => {
      const folder = mkdtempSync(join(tmpdir(), 'rasengan-config-'));
      if (config) {
        // What `defineConfig()` gives: a promise of the function
        writeFileSync(
          join(folder, 'rasengan.config.js'),
          `export default Promise.resolve(async () => (${config}));`
        );
      }
      const cwd = vi.spyOn(process, 'cwd').mockReturnValue(folder);
      try {
        return (await (plugin.load as Function)(
          '\0virtual:rasengan/devtools'
        )) as string;
      } finally {
        cwd.mockRestore();
        rmSync(folder, { recursive: true, force: true });
      }
    };

    expect(await load('{ devtools: false }')).toContain('{ panel: false }');
    expect(await load('{}')).toContain('{ panel: true }');
    // No file: on
    expect(await load(undefined)).toContain('{ panel: true }');
  });

  it('keeps the popup without the panel', () => {
    const code = devtoolsModuleCode(
      '/rasengan/dist/devtools/install.js',
      '2.0.0',
      false
    );
    // The bridge and the interface still load, for the popup
    expect(code).toContain('installBridge({ hot: import.meta.hot');
    expect(code).toContain('import("@rasenganjs/devtools")');
    expect(code).toContain('mountDevtools(bridge, { panel: false })');
  });
});

describe('serverUpdatePlugin', () => {
  const plugin = serverUpdatePlugin();
  const hook = plugin.hotUpdate as (this: any, options: any) => any;
  const inEnvironment =
    (name: string) =>
    (options: any): any =>
      hook.call({ environment: { name } }, options);
  const hotUpdate = inEnvironment('ssr');
  const serverWith = () => {
    const send = vi.fn();
    return { send, server: { environments: { client: { hot: { send } } } } };
  };

  it('applies to the server environment of the development server', () => {
    expect(plugin.apply).toBe('serve');
    const applies = plugin.applyToEnvironment as (env: any) => boolean;
    expect(applies({ name: 'ssr' })).toBe(true);
    expect(applies({ name: 'client' })).toBe(true);
  });

  it('tells the browser when a module of the server changes', () => {
    const { send, server } = serverWith();
    hotUpdate({ file: '/src/server/desk.ts', modules: [{}], server });
    expect(send).toHaveBeenCalledWith({
      type: 'custom',
      event: 'rasengan:server-update',
      data: { file: '/src/server/desk.ts' },
    });
  });

  it('says nothing for a file the server never imported', () => {
    const { send, server } = serverWith();
    hotUpdate({ file: '/src/styles.css', modules: [], server });
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the browser from reloading for a source the overlay read', () => {
    const { send, server } = serverWith();
    const raw = { url: '/src/server/desk.ts?raw', importers: new Set() };
    const watched = { url: '/src/server/desk.ts', importers: new Set([raw]) };
    const imported = {
      url: '/src/styles.css?raw',
      importers: new Set([{ url: '/src/main.tsx', importers: new Set() }]),
    };
    expect(
      inEnvironment('client')({
        file: 'x',
        modules: [raw, watched, imported],
        server,
      })
    ).toEqual([imported]);
    expect(
      inEnvironment('client')({ file: 'x', modules: [imported], server })
    ).toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });
});

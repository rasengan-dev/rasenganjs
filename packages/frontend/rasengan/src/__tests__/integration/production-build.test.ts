// A production build has none of the devtools (RFC-0019, ticket 12,
// [Decision 0031]): no module of `@rasenganjs/devtools`, no installer of the
// bridge, no script of the virtual module in a page, and no `Server-Timing`
// header from `rasengan`. Checked on `rasengan-router-demo`, built in the
// three rendering modes.
//
// The demo is copied into a temporary folder, its `node_modules` linked, and
// built with `vite build`, as `rasengan build` runs it. Needs the packages
// built (`pnpm build`), as continuous integration does before the tests.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const DEMO = fileURLToPath(
  new URL(
    '../../../../../../apps/playground/rasengan-router-demo',
    import.meta.url
  )
);

/** The rendering modes, and their configuration. */
const MODES = {
  server: 'ssr: true',
  static: 'ssr: true, prerender: true',
  'single-page': 'ssr: false',
} as const;
type Mode = keyof typeof MODES;

/**
 * What only the devtools have: their interface, the installer of the bridge
 * and the bridge that records. The lookup of a bridge (`withBridge()`), which
 * finds none in production, is allowed: it is a few bytes, and reads a key.
 */
const DEVTOOLS_MARKERS = [
  // The interface (`@rasenganjs/devtools`)
  'mountDevtools',
  'rdt-root',
  // The tag of its element, and the prefix of its `useId()`
  'rasengan-devtools',
  'Rasengan.js devtools',
  // The installer and the recording bridge of `rasengan`
  'installBridge',
  'createBridge',
  'retryLoaders',
  'clearBuildErrors',
  'recordInDevtools',
];

/** The text files of a folder, by path relative to it. */
function readOutput(folder: string): Map<string, string> {
  const files = new Map<string, string>();
  if (!fs.existsSync(folder)) return files;
  for (const entry of fs.readdirSync(folder, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    if (!/\.(m?js|cjs|html|json|data|css)$/.test(entry.name)) continue;
    const file = path.join(entry.parentPath, entry.name);
    files.set(path.relative(folder, file), fs.readFileSync(file, 'utf8'));
  }
  return files;
}

/** Copies the demo, with the configuration of a mode. */
function prepare(root: string, mode: Mode): string {
  const folder = path.join(root, mode);
  fs.mkdirSync(folder, { recursive: true });
  for (const name of [
    'src',
    'public',
    'package.json',
    'tsconfig.json',
    'rasengan-env.d.ts',
  ]) {
    fs.cpSync(path.join(DEMO, name), path.join(folder, name), {
      recursive: true,
    });
  }
  fs.symlinkSync(
    path.join(DEMO, 'node_modules'),
    path.join(folder, 'node_modules'),
    'dir'
  );
  // `_api/` needs a server: only the server mode builds it
  if (mode !== 'server') {
    fs.rmSync(path.join(folder, 'src/app/_api'), {
      recursive: true,
      force: true,
    });
  }
  fs.writeFileSync(
    path.join(folder, 'rasengan.config.js'),
    `import { defineConfig } from 'rasengan';
import { rasengan } from 'rasengan/plugin';

export default defineConfig({
  ${MODES[mode]},
  vite: { plugins: [rasengan({})] },
});
`
  );
  return folder;
}

/** The environment of a command of the demo: its binaries first. */
function environment(folder: string) {
  return {
    ...process.env,
    NODE_ENV: 'production',
    PATH: `${path.join(folder, 'node_modules/.bin')}${path.delimiter}${process.env.PATH}`,
  };
}

/**
 * Builds a copy of the demo. The build of a single-page application writes
 * its `index.html` and then does not exit: it is stopped once it says it is
 * done.
 */
function build(folder: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      path.join(folder, 'node_modules/.bin/vite'),
      ['build', '--app', '--config', './node_modules/rasengan/vite.config.ts'],
      { cwd: folder, env: environment(folder) }
    );
    let output = '';
    let done = false;
    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.kill();
      if (error) reject(error);
      else resolve(output);
    };
    const timer = setTimeout(
      () => finish(new Error(`The build did not end:\n${output}`)),
      120_000
    );
    const read = (chunk: Buffer) => {
      output += chunk.toString();
      // The last line of a build, in every mode
      if (output.includes('Detected deployment platform')) finish();
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('exit', (code) => {
      if (code === 0) finish();
      else finish(new Error(`The build failed (${code}):\n${output}`));
    });
  });
}

/** A port nobody listens on. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

/** Starts the production server of a build, and waits until it answers. */
async function serve(
  folder: string
): Promise<{ origin: string; child: ChildProcess }> {
  const port = await freePort();
  const child = spawn(
    path.join(folder, 'node_modules/.bin/rasengan-serve'),
    ['./dist', '-p', String(port)],
    { cwd: folder, env: environment(folder) }
  );
  const origin = `http://localhost:${port}`;
  const start = Date.now();
  while (Date.now() - start < 30_000) {
    try {
      await fetch(origin);
      return { origin, child };
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  child.kill();
  throw new Error('The production server did not start');
}

describe('a production build', () => {
  let root: string;
  const outputs = new Map<Mode, Map<string, string>>();

  beforeAll(async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'rasengan-production-'));
    // One after the other: three builds at once slow the machine down
    for (const mode of Object.keys(MODES) as Mode[]) {
      const folder = prepare(root, mode);
      await build(folder);
      outputs.set(
        mode,
        new Map([
          ...readOutput(path.join(folder, 'dist')),
          // The pages a prerendered build writes
          ...[...readOutput(path.join(folder, 'static'))].map(
            ([file, text]) => [`static/${file}`, text] as const
          ),
        ])
      );
    }
  }, 300_000);

  afterAll(() => {
    if (root) fs.rmSync(root, { recursive: true, force: true });
  });

  for (const mode of Object.keys(MODES) as Mode[]) {
    it(`has no code of the devtools, in ${mode} mode`, () => {
      const files = outputs.get(mode)!;
      expect(files.size).toBeGreaterThan(0);
      const found = [...files].flatMap(([file, text]) =>
        DEVTOOLS_MARKERS.filter((marker) => text.includes(marker)).map(
          (marker) => `${file}: ${marker}`
        )
      );
      expect(found).toEqual([]);
    });

    it(`writes no script of the devtools in its pages, in ${mode} mode`, () => {
      const pages = [...outputs.get(mode)!].filter(([file]) =>
        file.endsWith('.html')
      );
      if (mode !== 'server') expect(pages.length).toBeGreaterThan(0);
      for (const [file, html] of pages) {
        expect(html, file).not.toContain('virtual:rasengan/devtools');
      }
    });
  }

  describe('served in server mode', () => {
    let server: { origin: string; child: ChildProcess } | undefined;

    beforeAll(async () => {
      server = await serve(path.join(root, 'server'));
    }, 60_000);

    afterAll(() => {
      server?.child.kill();
    });

    it('sends a page and its data without the devtools or Server-Timing', async () => {
      const page = await fetch(`${server!.origin}/squad/Kaede`);
      expect(page.status).toBe(200);
      expect(page.headers.get('server-timing')).toBeNull();
      const html = await page.text();
      expect(html).toContain('Kaede');
      expect(html).not.toContain('virtual:rasengan/devtools');

      const data = await fetch(`${server!.origin}/squad/Kaede.data`);
      expect(data.status).toBe(200);
      expect(data.headers.get('server-timing')).toBeNull();
    });
  });
});

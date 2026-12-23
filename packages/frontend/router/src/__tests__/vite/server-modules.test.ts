// Server modules (RFC-0020, section 5, Decision 0037): a module named
// `*.server.ts` never reaches the browser. In the client build it becomes a
// stub whose functions are marked as server loaders and throw when called.
// Fails until ticket 07.
import { describe, expect, it } from 'vitest';
import * as vite from '../../vite.js';
import { isServerLoader } from '../../client.js';

// The functions of ticket 07 do not exist yet: read through a looser type
const { isServerModule, stubServerModule } = vite as unknown as {
  isServerModule?: (id: string) => boolean;
  stubServerModule?: (code: string, id: string) => { code: string };
};

const id = '/app/src/app/users/user.server.ts';

const source = `import { defineLoader } from 'rasengan';
import { db } from '../../server/db';

const SECRET = process.env.DATABASE_URL;

export const loader = defineLoader(async ({ params }) => {
  const user = await db.user.find(params.id, SECRET);
  return { props: { user } };
});

export async function listUsers() {
  return db.user.list();
}

export type User = { name: string };
`;

/** Evaluates the stub as a module, and gives its exports. */
async function load(code: string): Promise<Record<string, unknown>> {
  const url = `data:text/javascript,${encodeURIComponent(code)}`;
  return import(/* @vite-ignore */ url);
}

describe('server modules in the client build', () => {
  it.fails.each([
    ['/app/src/app/users/user.server.ts', true],
    ['/app/src/app/users/user.server.tsx', true],
    ['/app/src/lib/db.server.js', true],
    ['/app/src/lib/db.server.jsx', true],
    ['/app/src/app/users/user.ts', false],
    ['/app/src/app/users/server.ts', false],
    ['/app/src/app/server/user.ts', false],
  ])('%s is a server module: %s', (moduleId, expected) => {
    expect(isServerModule!(moduleId)).toBe(expected);
  });

  it.fails('keeps none of the code of the module, nor its imports', () => {
    const { code } = stubServerModule!(source, id);
    expect(code).not.toContain('db');
    expect(code).not.toContain('DATABASE_URL');
    expect(code).not.toContain('../../server/db');
  });

  it.fails('exports marked functions that throw when called', async () => {
    const { code } = stubServerModule!(source, id);
    const stub = await load(
      code.replace(
        /import\s*\{\s*markServerLoader\s*\}\s*from\s*['"][^'"]+['"];?/,
        `const markServerLoader = (f) => (f[Symbol.for('rasengan.serverLoader')] = true, f);`
      )
    );
    expect(isServerLoader(stub.loader)).toBe(true);
    expect(isServerLoader(stub.listUsers)).toBe(true);
    expect(() => (stub.loader as () => unknown)()).toThrow(
      'runs on the server only'
    );
  });

  it.fails('refuses a value export, naming the file and the export', () => {
    expect(() => stubServerModule!(`export const SECRET = 'x';`, id)).toThrow(
      /user\.server\.ts[\s\S]*SECRET/
    );
  });
});

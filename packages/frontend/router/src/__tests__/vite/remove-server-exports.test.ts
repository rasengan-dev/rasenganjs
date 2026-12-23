import { describe, expect, it } from 'vitest';
import { isRouteModule, removeServerExports } from '../../vite.js';
import { SERVER_LOADER_EXPORT } from '../../index.js';

const id = '/app/src/app/_routes/users/[id].page.tsx';

const marker = `\nexport const ${SERVER_LOADER_EXPORT} = true;\n`;

/** The transformed code, with blank runs squeezed, for readable assertions. */
function transform(code: string, moduleId = id): string | null {
  const result = removeServerExports(code, moduleId);
  if (!result) return null;
  // The marker of a removed loader comes after the source
  const body = result.code.endsWith(marker)
    ? result.code.slice(0, -marker.length)
    : result.code;
  // Same length and same lines as the source: positions do not move
  expect(body).toHaveLength(code.length);
  expect(body.split('\n')).toHaveLength(code.split('\n').length);
  return body
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

describe('removeServerExports()', () => {
  it('leaves a module without server exports alone', () => {
    expect(
      transform(`export default function Page() { return null; }`)
    ).toBeNull();
    expect(
      transform(`const loader = 1;\nexport default () => loader;`)
    ).toBeNull();
  });

  it('removes export const loader = defineLoader(...), with the imports only it used', () => {
    const out = transform(`import { defineLoader } from 'rasengan';
import { db } from '../../server/db';
import { formatName } from './format';

export const loader = defineLoader(async ({ params }) => {
  const user = await db.user.find(params.id);
  return { props: { user } };
});

export default function User({ user }: { user: { name: string } }) {
  return <h1>{formatName(user.name)}</h1>;
}`)!;

    expect(out).not.toContain('loader');
    expect(out).not.toContain('server/db');
    expect(out).not.toContain('defineLoader');
    expect(out).toContain(`import { formatName } from './format';`);
    expect(out).toContain('export default function User');
  });

  describe('a server import whose name the page uses for something else', () => {
    const serverModule = (rest: string) => `import { posts } from '@/server/db';
export const loader = async () => ({ props: { posts } });
${rest}`;

    it.each([
      ['a prop', `export default function Page({ posts }) { return posts; }`],
      ['a renamed prop', `export default ({ list: posts }) => posts.length;`],
      [
        'a prop with a default value',
        `export default ({ posts = [] }) => posts.map((p) => p.id);`,
      ],
      ['a rest parameter', `export default (...posts) => posts;`],
      [
        'a prop read in a nested function',
        `export default function Page({ posts }) { return () => { if (1) { return <ul>{posts}</ul>; } }; }`,
      ],
      [
        'a variable',
        `export default function Page(props) { const { posts } = props; return posts; }`,
      ],
      [
        'a var hoisted from a block',
        `export default function Page() { if (1) { var posts = 1; } return posts; }`,
      ],
      [
        'a loop, a catch and a switch',
        `export default function Page(props) {
  for (const posts of props.all) use(posts);
  for (let posts = 0; posts < 2; posts++) use(posts);
  try { use(); } catch (posts) { use(posts); }
  switch (props.kind) { case 1: const posts = 1; return posts; }
}`,
      ],
      [
        'a function and a class expression',
        `const a = function posts() { return posts; };
const b = class posts { static x = posts; };
export default () => [a, b];`,
      ],
      [
        'a nested function declaration',
        `export default function Page() { return posts(); function posts() {} }`,
      ],
    ])('is removed: %s', (_name, page) => {
      expect(transform(serverModule(page))).not.toContain('@/server/db');
    });

    it.each([
      [
        'next to a prop',
        `const n = posts.length; export default ({ posts }) => n + posts;`,
      ],
      [
        'outside the block of a variable',
        `export default function Page() { { const posts = 1; use(posts); } return posts; }`,
      ],
      [
        'in the default value of a parameter, above a var',
        `export default function Page(a = posts) { var posts = 1; return a + posts; }`,
      ],
      [
        'as what a switch tests',
        `export default function Page() { switch (posts) { case 1: { return 1; } default: let posts = 2; return posts; } }`,
      ],
      [
        'after a loop',
        `export default function Page(p) { for (const posts of p.all) use(posts); return posts; }`,
      ],
      ['as a shorthand property', `export default () => ({ posts });`],
      ['as a computed key', `export default ({ [posts]: other }) => other;`],
    ])('is kept when the page reads the import too: %s', (_name, page) => {
      expect(transform(serverModule(page))).toContain('@/server/db');
    });
  });

  it('removes export async function loader and generatePaths', () => {
    const out = transform(`import { db } from './db';
export async function loader() { return { props: { n: await db.count() } }; }
export const generatePaths = async () => ({ paths: await db.ids() });
export default function Page() { return null; }`)!;

    expect(out).toBe('export default function Page() { return null; }');
  });

  it('removes export { loader } and the declaration it named', () => {
    const out = transform(`import { db } from './db';
const fetchUser = async () => ({ props: { user: await db.find() } });
const title = 'User';
export { fetchUser as loader, title };
export default function Page() { return title; }`)!;

    expect(out).not.toContain('fetchUser');
    expect(out).not.toContain('./db');
    expect(out).toContain('export {title};');
    expect(out).toContain(`const title = 'User';`);
  });

  it('removes a re-exported loader', () => {
    const out = transform(`export { loader, metadata } from './user.server';
export default function Page() { return null; }`)!;

    expect(out).toContain(`export {metadata} from './user.server';`);
    expect(out).not.toContain('loader');
  });

  it('keeps the other declarators of the same statement', () => {
    const out =
      transform(`export const metadata = { title: 'A' }, loader = async () => ({ props: {} });
export default function Page() { return null; }`)!;

    expect(out).toContain(`export const metadata = { title: 'A' };`);
    expect(out).not.toContain('loader');
  });

  it('keeps an import the component uses too, and names it reads elsewhere', () => {
    const out = transform(`import { db, shared } from './lib';
export const loader = async () => ({ props: { a: await db.get(), b: shared } });
export default function Page() { return <p>{shared}</p>; }`)!;

    expect(out).toContain(`import {shared} from './lib';`);
    expect(out).not.toContain('db');
  });

  it('removes helpers freed in cascade, and keeps what never was used', () => {
    const out = transform(`import React from 'react';
import './page.css';
import { sql } from './sql';
function query() { return sql('select 1'); }
function run() { return query(); }
export const loader = async () => ({ props: { rows: await run() } });
export default function Page() { return null; }`)!;

    expect(out).not.toContain('sql');
    expect(out).not.toContain('query');
    expect(out).not.toContain('run');
    // Never read before: left to the bundler
    expect(out).toContain(`import React from 'react';`);
    expect(out).toContain(`import './page.css';`);
  });

  it('keeps clientLoader and the other exports', () => {
    const out = transform(`export const loader = async () => ({ props: {} });
export const clientLoader = async () => ({ props: {} });
export const metadata = { title: 'A' };
export default function Page() { return null; }`)!;

    expect(out).toContain('export const clientLoader');
    expect(out).toContain('export const metadata');
    expect(out).not.toMatch(/export const loader/);
  });

  it('keeps the lines of a multi-line import it rewrites', () => {
    const code = `import {
  db,
  shared,
} from './lib';
export const loader = async () => ({ props: { a: await db.get() } });
export default function Page() { return shared; }`;
    const result = removeServerExports(code, id)!;

    const lines = result.code.slice(0, -marker.length).split('\n');
    expect(lines[0]).toMatch(/^import \{shared\} from '\.\/lib';/);
    expect(lines.at(-1)).toBe(
      'export default function Page() { return shared; }'
    );
  });

  it('fails on a module that exports loader and sets Page.loader too, naming the file', () => {
    expect(() =>
      removeServerExports(
        `export const loader = async () => ({ props: {} });
const Page = () => null;
Page.loader = async () => ({ props: {} });
export default Page;`,
        id
      )
    ).toThrow(`${id} declares its loader twice`);
  });

  it('leaves Page.loader alone when the module has no loader export', () => {
    expect(
      transform(`const Page = () => null;
Page.loader = async () => ({ props: {} });
export default Page;`)
    ).toBeNull();
  });

  it('reads JavaScript produced from TypeScript and JSX, and plain JavaScript', () => {
    const out = transform(
      `import { jsx as _jsx } from "react/jsx-runtime";
import { db } from "./db";
export const loader = async () => ({ props: { n: await db.count() } });
export default function Page() { return _jsx("p", { children: "hi" }); }`,
      '/app/src/app/_routes/index.page.mdx'
    )!;

    expect(out).not.toContain('./db');
    expect(out).toContain('react/jsx-runtime');
  });
});

describe('isRouteModule()', () => {
  it.each([
    ['/app/src/app/_routes/index.page.tsx', true],
    ['/app/src/app/_routes/users/[id].page.tsx?v=123', true],
    ['/app/src/app/_routes/docs/intro.page.mdx', true],
    ['/app/src/app/_routes/layout.tsx', true],
    ['/app/src/app/_routes/blog/layout.jsx', true],
    ['C:\\app\\src\\app\\_routes\\layout.tsx', true],
    ['/app/src/app/_routes/components/button.tsx', false],
    ['/app/src/app/_api/users.ts', false],
    ['/app/src/components/my-layout.tsx', false],
  ])('%s is %s', (moduleId, expected) => {
    expect(isRouteModule(moduleId)).toBe(expected);
  });
});

describe('removeServerExports(), the server loader marker', () => {
  it('ends a module that lost its loader with the marker', () => {
    const code = `export const loader = async () => ({ props: {} });
export default function Page() { return null; }`;
    expect(removeServerExports(code, id)!.code.endsWith(marker)).toBe(true);
  });

  it('marks export { x as loader } too', () => {
    const code = `const fetchUser = async () => ({ props: {} });
export { fetchUser as loader };
export default function Page() { return null; }`;
    expect(removeServerExports(code, id)!.code.endsWith(marker)).toBe(true);
  });

  it('does not mark a module that only lost generatePaths', () => {
    const code = `export const generatePaths = async () => ({ paths: [] });
export default function Page() { return null; }`;
    expect(removeServerExports(code, id)!.code).not.toContain(
      SERVER_LOADER_EXPORT
    );
  });
});

// RFC-0020, ticket 05 (Decision 0036): with no server, a server loader is a
// build error, not an error at run time. Fails until ticket 05.
describe('removeServerExports(), in a single-page application', () => {
  // The option does not exist yet: called through a looser type
  const removeRefusing = removeServerExports as (
    code: string,
    id: string,
    options: { serverLoaders: 'allowed' | 'refused' }
  ) => { code: string } | null;

  it.fails('refuses a module that exports loader, and says what to do', () => {
    const code = `export const loader = async () => ({ props: {} });
export default function Page() { return null; }`;
    let message = '';
    try {
      removeRefusing(code, id, { serverLoaders: 'refused' });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('users/[id].page.tsx');
    expect(message).toContain('clientLoader');
    expect(message).toContain('ssr');
    expect(message).toContain('prerender');
  });

  it('still removes generatePaths alone', () => {
    const code = `export const generatePaths = async () => ({ paths: [] });
export default function Page() { return null; }`;
    expect(
      removeRefusing(code, id, { serverLoaders: 'refused' })!.code
    ).not.toContain('generatePaths');
  });
});

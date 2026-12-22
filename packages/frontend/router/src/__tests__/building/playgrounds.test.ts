// The route trees of the playgrounds: every path they list is answered by a
// page, or by a layout that has a path without an index page (RFC-0018, tickets 03 and 04). Until the cutover (ticket 16),
// `rasengan` checked these trees against React Router's matcher.
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  compileRouter,
  createMatcher,
  flatRoutes,
  listPaths,
  type Module,
} from '../../index.js';

const playgrounds = join(__dirname, '../../../../../../apps/playground');

const fileBased = readdirSync(playgrounds)
  .map((name) => ({ name, routes: join(playgrounds, name, 'src/app/_routes') }))
  .filter(({ routes }) => existsSync(routes));

/** The record `import.meta.glob()` gives `flatRoutes()`, with empty modules. */
function modulesOf(routes: string) {
  const modules: Record<string, () => Promise<Module>> = {};
  for (const file of readdirSync(routes, { recursive: true }) as string[]) {
    if (!/(\.page\.(tsx?|jsx?|mdx?)|layout\.(tsx?|jsx?))$/.test(file)) continue;
    modules[`/src/app/_routes/${file}`] = async () => ({ default: () => null });
  }
  return modules;
}

describe('the playgrounds', () => {
  it('include the file-based one', () => {
    expect(fileBased.map(({ name }) => name)).toContain('file-based-routing');
  });

  it.each(fileBased)('$name: each path has a route', async ({ routes }) => {
    const tree = compileRouter(await flatRoutes(() => modulesOf(routes)));
    const matcher = createMatcher(tree);
    const typeOf = (path: string) => matcher.match(path)?.at(-1)?.route.type;

    const { paths } = await listPaths(tree);
    const pagePaths = paths.filter((path) => !path.endsWith('*'));
    expect(pagePaths.length).toBeGreaterThan(0);
    for (const path of pagePaths) {
      expect(['page', 'layout'], path).toContain(typeOf(path));
    }
    expect(typeOf('/does/not/exist')).toBe('not-found');
  });
});

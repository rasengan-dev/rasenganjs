import { describe, expect, it } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { matchRoutes as reactRouterMatchRoutes } from 'react-router';
import {
  flatRoutes,
  matchRoutes,
  type Module,
  type RouteTreeNode,
} from '@rasenganjs/router';
import {
  generateRoutes,
  getAllRoutesPath,
} from '../../routing/utils/generate-routes.js';
import type { RouteObject } from '../../routing/types.js';

// RFC-0018, ticket 03: on the route trees of the playgrounds, the router's
// matcher must answer every path with the same branch as React Router's
// matchRoutes(), so that applications keep matching the same routes.

const playgrounds = join(__dirname, '../../../../../../apps/playground');

// Every playground that uses file-based routing.
const fileBasedPlaygrounds = readdirSync(playgrounds)
  .map((name) => ({ name, routes: join(playgrounds, name, 'src/app/_routes') }))
  .filter(({ routes }) => {
    try {
      return statSync(routes).isDirectory();
    } catch {
      return false;
    }
  });

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

// The modules record that import.meta.glob() gives flatRoutes(), with modules
// that are never rendered.
function modulesOf(routesDir: string) {
  const modules: Record<string, () => Promise<Module>> = {};
  for (const file of listFiles(routesDir)) {
    if (!/(\.page\.(tsx?|jsx?|mdx?)|layout\.(tsx?|jsx?))$/.test(file)) continue;
    modules['/src/app/_routes/' + relative(routesDir, file)] = async () => ({
      default: () => null,
    });
  }
  return modules;
}

// Every full path pattern of the tree, with each optional segment present and
// left out.
function patternsOf(routes: RouteObject[], parent = ''): string[] {
  return routes.flatMap((route) => {
    const full = route.path
      ? route.path.startsWith('/')
        ? route.path
        : `${parent}/${route.path}`
      : parent;
    return [full, ...patternsOf(route.children ?? [], full)];
  });
}

function samplePathsOf(pattern: string): string[] {
  const variants = [''];
  for (const segment of pattern.split('/').filter(Boolean)) {
    const optional = segment.endsWith('?');
    const value = segment.replace(/\?$/, '');
    const sample =
      value === '*' ? 'a/b' : value.startsWith(':') ? 'sample' : value;
    const next = variants.map((path) => `${path}/${sample}`);
    variants.splice(0, variants.length, ...next, ...(optional ? variants : []));
  }
  return variants.map((path) => path || '/');
}

function branchOf(matches: ReturnType<typeof matchRoutes> | null) {
  return (
    matches &&
    matches.map(({ route, params, pathname, pathnameBase }) => ({
      route,
      params: { ...params },
      pathname,
      pathnameBase,
    }))
  );
}

describe('the matcher answers like React Router on the playgrounds', () => {
  it('finds the file-based playgrounds', () => {
    expect(fileBasedPlaygrounds.map(({ name }) => name)).toContain(
      'file-based-routing'
    );
  });

  for (const { name, routes: routesDir } of fileBasedPlaygrounds) {
    it(name, async () => {
      const router = await flatRoutes(() => modulesOf(routesDir));
      const routes = generateRoutes(router);

      const { paths } = await getAllRoutesPath(routes);
      const pathnames = new Set([
        ...paths,
        ...patternsOf(routes).flatMap(samplePathsOf),
        '/',
        '/does/not/exist',
        '/a%20b/%2Fc',
      ]);

      expect(paths.length).toBeGreaterThan(0);

      for (const pathname of pathnames) {
        const expected = reactRouterMatchRoutes(routes as any, pathname);
        const actual = matchRoutes(
          routes as unknown as RouteTreeNode[],
          pathname
        );

        expect(branchOf(actual), pathname).toEqual(
          branchOf(expected as ReturnType<typeof matchRoutes>)
        );
        // The same route objects, not equal copies
        actual?.forEach((match, index) =>
          expect(match.route, pathname).toBe(expected![index]!.route)
        );
      }
    });
  }
});

import { describe, expect, it } from 'vitest';
import { EvaluatedModules, type ModuleRunner } from 'vite/module-runner';
import { invalidateFile } from '../../../server/dev/module-runner.js';

/** A graph of evaluated modules: `importer` imports `imported`. */
function graphOf(edges: [importer: string, imported: string][]) {
  const graph = new EvaluatedModules();
  for (const [importer, imported] of edges) {
    const parent = graph.ensureModule(importer, importer);
    const child = graph.ensureModule(imported, imported);
    child.importers.add(parent.id);
    parent.imports.add(child.id);
  }
  for (const node of graph.idToModuleMap.values()) {
    node.evaluated = true;
    node.exports = {};
  }
  return graph;
}

const evaluated = (graph: EvaluatedModules) =>
  [...graph.idToModuleMap.values()]
    .filter((node) => node.evaluated)
    .map((node) => node.id)
    .sort();

describe('invalidateFile()', () => {
  it('drops the file and every module that imports it, nothing else', () => {
    const graph = graphOf([
      ['/src/router.ts', '/src/app/squad.page.tsx'],
      ['/src/router.ts', '/src/app/cargo.page.tsx'],
      ['/src/app/squad.page.tsx', '/src/server/desk.ts'],
      ['/src/app/cargo.page.tsx', '/src/server/ship.ts'],
    ]);
    const runner = { evaluatedModules: graph } as unknown as ModuleRunner;

    expect(invalidateFile(runner, '/src/server/desk.ts')).toBe(true);

    expect(evaluated(graph)).toEqual([
      '/src/app/cargo.page.tsx',
      '/src/server/ship.ts',
    ]);
  });

  it('says when the runner never evaluated the file', () => {
    const runner = {
      evaluatedModules: graphOf([]),
    } as unknown as ModuleRunner;
    expect(invalidateFile(runner, '/src/elsewhere.ts')).toBe(false);
  });
});

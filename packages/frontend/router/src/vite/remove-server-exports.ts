// The transform that keeps server code out of the browser (RFC-0018, section 2,
// Decision 0029, #196 section 1): in the client build, page and layout modules
// lose their `loader` and `generatePaths` exports, then the imports and the
// top-level declarations that only they used. Parsed with the parser Vite
// provides (oxc); removed code is replaced by spaces, line breaks kept, so that
// every position stays the same and no source map is needed. A module that lost
// its `loader` gets one line at its end, the marker that tells the browser to
// ask the server for its data (RFC-0018, ticket 09).

import { parseSync } from 'vite';
import {
  duplicateLoaderMessage,
  SERVER_LOADER_EXPORT,
} from '../loading/route-module.js';

/** The exports removed from the client build. */
export const SERVER_EXPORTS = ['loader', 'generatePaths'] as const;

const routeModulePattern =
  /\/src\/app\/_routes\/(?:.*\/)?(?:[^/]+\.page\.(?:md|mdx|js|ts|jsx|tsx)|layout\.(?:js|ts|jsx|tsx))$/;

/** Whether a module identifier is a page or a layout of file-based routing. */
export function isRouteModule(id: string): boolean {
  return routeModulePattern.test(id.split('?')[0].replace(/\\/g, '/'));
}

type Node = {
  type: string;
  start: number;
  end: number;
  [key: string]: any;
};

/** A change of the source: the range, and what replaces it (blank when absent). */
interface Edit {
  start: number;
  end: number;
  text?: string;
}

function languageOf(id: string): string {
  const clean = id.split('?')[0];
  if (/\.tsx$/.test(clean)) return 'module.tsx';
  if (/\.ts$/.test(clean)) return 'module.ts';
  return 'module.jsx';
}

function parse(code: string, id: string): Node {
  const result = parseSync(languageOf(id), code);
  if (result.errors.length > 0) {
    throw new Error(
      `[rasengan] Cannot parse ${id}: ${result.errors[0].message}`
    );
  }
  return result.program as unknown as Node;
}

function nameOf(node: Node | null | undefined): string | undefined {
  if (!node) return undefined;
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'Literal' && typeof node.value === 'string')
    return node.value;
  return undefined;
}

const serverExports = new Set<string>(SERVER_EXPORTS);

const lineBreaks = (text: string) => text.split('\n').length - 1;

/**
 * Applies edits: each range is replaced by its text, then padded with spaces
 * and as many line breaks as the range held, so that the length and the lines
 * of the module do not change. A removed range becomes blank.
 */
function applyEdits(code: string, edits: Edit[]): string {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  let result = code;
  for (const { start, end, text = '' } of sorted) {
    const original = result.slice(start, end);
    let replacement: string;
    if (text === '') {
      replacement = original.replace(/[^\n]/g, ' ');
    } else {
      const breaks = Math.max(0, lineBreaks(original) - lineBreaks(text));
      const spaces = Math.max(0, original.length - text.length - breaks);
      replacement = text + ' '.repeat(spaces) + '\n'.repeat(breaks);
    }
    result = result.slice(0, start) + replacement + result.slice(end);
  }
  return result;
}

// --- References --------------------------------------------------------------

/** The names a binding pattern declares: `{ a, b: [c], ...d }` gives a, c, d. */
function patternNames(pattern: Node | null | undefined): string[] {
  switch (pattern?.type) {
    case 'Identifier':
      return [pattern.name];
    case 'ObjectPattern':
      return (pattern.properties as Node[]).flatMap((property) =>
        patternNames(
          property.type === 'RestElement' ? property : property.value
        )
      );
    case 'ArrayPattern':
      return (pattern.elements as Node[]).flatMap(patternNames);
    case 'AssignmentPattern':
      return patternNames(pattern.left);
    case 'RestElement':
      return patternNames(pattern.argument);
    case 'TSParameterProperty':
      return patternNames(pattern.parameter);
    default:
      return [];
  }
}

const variableNames = (declaration: Node): string[] =>
  (declaration.declarations as Node[]).flatMap((d) => patternNames(d.id));

/** The names a list of statements declares for its block: `let`, `const`, functions, classes. */
function blockNames(statements: Node[]): string[] {
  return statements.flatMap((statement) => {
    switch (statement?.type) {
      case 'VariableDeclaration':
        return statement.kind === 'var' ? [] : variableNames(statement);
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
        return patternNames(statement.id);
      default:
        return [];
    }
  });
}

const isFunction = (node: Node): boolean =>
  node.type === 'FunctionDeclaration' ||
  node.type === 'FunctionExpression' ||
  node.type === 'ArrowFunctionExpression';

/** The `var` names of a function's body, whatever the block that holds them. */
function varNames(node: any): string[] {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(varNames);
  if (typeof node.type !== 'string' || isFunction(node)) return [];
  // A static block keeps its `var` to itself
  if (node.type === 'StaticBlock') return [];
  const own =
    node.type === 'VariableDeclaration' && node.kind === 'var'
      ? variableNames(node)
      : [];
  return [...own, ...Object.values(node).flatMap(varNames)];
}

/** The names a node declares for what is inside it, functions apart. */
function scopeNames(node: Node): string[] {
  switch (node.type) {
    case 'BlockStatement':
      return blockNames(node.body);
    case 'StaticBlock':
      return [...blockNames(node.body), ...varNames(node.body)];
    case 'ForStatement':
      return blockNames([node.init]);
    case 'ForInStatement':
    case 'ForOfStatement':
      return blockNames([node.left]);
    case 'CatchClause':
      return patternNames(node.param);
    case 'ClassExpression':
      return patternNames(node.id);
    default:
      return [];
  }
}

type Names = ReadonlySet<string>;

const withNames = (scope: Names, names: string[]): Names =>
  names.length > 0 ? new Set([...scope, ...names]) : scope;

/**
 * Counts the top-level names a program reads. A name that a local binding
 * shadows (a parameter, a variable of a function or of a block) does not
 * count: a component whose `posts` prop has the name of the `posts` its
 * loader imports must not keep that import, and the server module behind it,
 * in the browser. Declarations of top-level names and positions that are not
 * readings (property keys, import and export names, labels) do not count.
 */
function countReferences(program: Node): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (name: string) => counts.set(name, (counts.get(name) ?? 0) + 1);

  const topLevelIds = new Set<Node>();
  for (const statement of program.body as Node[]) {
    const declaration =
      statement.type === 'ExportNamedDeclaration' ||
      statement.type === 'ExportDefaultDeclaration'
        ? statement.declaration
        : statement;
    if (!declaration) continue;
    if (
      (declaration.type === 'FunctionDeclaration' ||
        declaration.type === 'ClassDeclaration') &&
      declaration.id
    ) {
      topLevelIds.add(declaration.id);
    }
    if (declaration.type === 'VariableDeclaration') {
      for (const declarator of declaration.declarations as Node[]) {
        if (declarator.id.type === 'Identifier') topLevelIds.add(declarator.id);
      }
    }
  }

  const visit = (
    node: any,
    parent: Node | null,
    key: string,
    outer: Names
  ): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) visit(child, parent, key, outer);
      return;
    }
    if (typeof node.type !== 'string') return;

    // The names declared here, for what is inside. The default values of
    // parameters do not see the variables of the body.
    let scope = withNames(outer, scopeNames(node));
    let bodyScope = scope;
    if (isFunction(node)) {
      scope = withNames(outer, [
        ...(node.type === 'FunctionExpression' ? patternNames(node.id) : []),
        ...(node.params as Node[]).flatMap(patternNames),
      ]);
      bodyScope = withNames(scope, varNames(node.body));
    }
    // What a `switch` tests is outside the block of its cases
    if (node.type === 'SwitchStatement') {
      bodyScope = withNames(
        outer,
        (node.cases as Node[]).flatMap((c) => blockNames(c.consequent))
      );
    }

    switch (node.type) {
      case 'ImportDeclaration':
        return; // declarations, not readings
      case 'ExportNamedDeclaration':
        if (node.source) return; // a re-export reads nothing of this module
        break;
      case 'ExportSpecifier':
        visit(node.local, node, 'local', scope);
        return;
      case 'LabeledStatement':
      case 'BreakStatement':
      case 'ContinueStatement':
        visit(node.body, node, 'body', scope);
        return;
      case 'Identifier':
      case 'JSXIdentifier':
        if (topLevelIds.has(node) || scope.has(node.name)) return;
        if (
          parent &&
          !parent.computed &&
          ((key === 'property' &&
            (parent.type === 'MemberExpression' ||
              parent.type === 'JSXMemberExpression')) ||
            (key === 'key' &&
              (parent.type === 'Property' ||
                parent.type === 'MethodDefinition' ||
                parent.type === 'PropertyDefinition' ||
                parent.type === 'TSPropertySignature')) ||
            (key === 'name' && parent.type === 'JSXAttribute'))
        ) {
          return;
        }
        add(node.name);
        return;
    }

    for (const [childKey, child] of Object.entries(node)) {
      if (childKey === 'type' || childKey === 'start' || childKey === 'end')
        continue;
      if (child && typeof child === 'object') {
        visit(
          child,
          node,
          childKey,
          childKey === 'body' || childKey === 'cases' ? bodyScope : scope
        );
      }
    }
  };

  visit(program, null, 'program', new Set());
  return counts;
}

// --- Rewriting statements ---------------------------------------------------

function importText(code: string, node: Node, kept: Node[]): string {
  const typePrefix = node.importKind === 'type' ? 'type ' : '';
  const parts: string[] = [];
  const named: string[] = [];
  for (const specifier of kept) {
    const text = code.slice(specifier.start, specifier.end);
    if (specifier.type === 'ImportSpecifier') named.push(text);
    else parts.push(text);
  }
  if (named.length > 0) parts.push(`{${named.join(',')}}`);
  return `import ${typePrefix}${parts.join(',')} from ${code.slice(node.source.start, node.end)}`;
}

function exportText(code: string, node: Node, kept: Node[]): string {
  const typePrefix = node.exportKind === 'type' ? 'type ' : '';
  const specifiers = kept.map((s) => code.slice(s.start, s.end)).join(',');
  const from = node.source
    ? ` from ${code.slice(node.source.start, node.end)}`
    : ';';
  return `export ${typePrefix}{${specifiers}}${from}`;
}

function variableText(
  code: string,
  node: Node,
  declaration: Node,
  kept: Node[]
): string {
  const exported = node !== declaration ? 'export ' : '';
  const declarators = kept.map((d) => code.slice(d.start, d.end)).join(',');
  return `${exported}${declaration.kind} ${declarators};`;
}

/** The edits that remove the server exports, and the local names they freed. */
function removeExports(
  code: string,
  program: Node
): { edits: Edit[]; removed: string[] } {
  const edits: Edit[] = [];
  const removed: string[] = [];

  for (const node of program.body as Node[]) {
    if (node.type !== 'ExportNamedDeclaration') continue;

    const declaration = node.declaration as Node | null;
    if (declaration) {
      if (
        declaration.type === 'FunctionDeclaration' &&
        serverExports.has(declaration.id?.name)
      ) {
        edits.push({ start: node.start, end: node.end });
        removed.push(declaration.id.name);
      } else if (declaration.type === 'VariableDeclaration') {
        const declarators = declaration.declarations as Node[];
        const kept = declarators.filter(
          (d) => !(d.id.type === 'Identifier' && serverExports.has(d.id.name))
        );
        if (kept.length === declarators.length) continue;
        removed.push(
          ...declarators
            .filter((d) => !kept.includes(d))
            .map((d) => d.id.name as string)
        );
        edits.push(
          kept.length === 0
            ? { start: node.start, end: node.end }
            : {
                start: node.start,
                end: node.end,
                text: variableText(code, node, declaration, kept),
              }
        );
      }
      continue;
    }

    // export { loader }, export { fetchUser as loader }, export { loader } from './x'
    const specifiers = node.specifiers as Node[];
    const kept = specifiers.filter(
      (s) => !serverExports.has(nameOf(s.exported)!)
    );
    if (kept.length === specifiers.length) continue;
    if (!node.source) {
      for (const s of specifiers) {
        if (!kept.includes(s)) removed.push(nameOf(s.local)!);
      }
    }
    edits.push(
      kept.length === 0 && specifiers.length > 0
        ? { start: node.start, end: node.end }
        : {
            start: node.start,
            end: node.end,
            text: exportText(code, node, kept),
          }
    );
  }

  return { edits, removed };
}

/**
 * The edits that remove what became unused: imports, functions, classes and
 * variables of the top level that the program read before and no longer
 * reads. An import left with no name is removed whole, with its side effects:
 * that is what keeps a server module out. An import that never had a name
 * (`import './style.css'`) stays.
 */
function removeUnused(
  code: string,
  program: Node,
  candidates: Set<string>
): Edit[] {
  const counts = countReferences(program);
  const unused = (name: string) => candidates.has(name) && !counts.has(name);
  const edits: Edit[] = [];

  for (const node of program.body as Node[]) {
    if (node.type === 'ImportDeclaration') {
      const specifiers = node.specifiers as Node[];
      if (specifiers.length === 0) continue;
      const kept = specifiers.filter((s) => !unused(s.local.name));
      if (kept.length === specifiers.length) continue;
      edits.push(
        kept.length === 0
          ? { start: node.start, end: node.end }
          : {
              start: node.start,
              end: node.end,
              text: importText(code, node, kept),
            }
      );
      continue;
    }

    if (
      (node.type === 'FunctionDeclaration' ||
        node.type === 'ClassDeclaration') &&
      node.id &&
      unused(node.id.name)
    ) {
      edits.push({ start: node.start, end: node.end });
      continue;
    }

    if (node.type === 'VariableDeclaration') {
      const declarators = node.declarations as Node[];
      const kept = declarators.filter(
        (d) => !(d.id.type === 'Identifier' && unused(d.id.name))
      );
      if (kept.length === declarators.length) continue;
      edits.push(
        kept.length === 0
          ? { start: node.start, end: node.end }
          : {
              start: node.start,
              end: node.end,
              text: variableText(code, node, node, kept),
            }
      );
    }
  }

  return edits;
}

/** Whether the module sets `<Name>.loader = ...` at its top level. */
function setsComponentLoader(program: Node): boolean {
  return (program.body as Node[]).some(
    (node) =>
      node.type === 'ExpressionStatement' &&
      node.expression.type === 'AssignmentExpression' &&
      node.expression.left.type === 'MemberExpression' &&
      !node.expression.left.computed &&
      node.expression.left.object.type === 'Identifier' &&
      node.expression.left.property.name === 'loader'
  );
}

/** Whether the module exports `loader`. */
function exportsLoader(program: Node): boolean {
  return (program.body as Node[]).some((node) => {
    if (node.type !== 'ExportNamedDeclaration') return false;
    const declaration = node.declaration as Node | null;
    if (declaration?.type === 'FunctionDeclaration')
      return declaration.id?.name === 'loader';
    if (declaration?.type === 'VariableDeclaration')
      return (declaration.declarations as Node[]).some(
        (d) => d.id.type === 'Identifier' && d.id.name === 'loader'
      );
    return (node.specifiers as Node[]).some(
      (s) => nameOf(s.exported) === 'loader'
    );
  });
}

/**
 * Removes `loader` and `generatePaths` from a page or layout module, then the
 * imports and top-level declarations that only they used. A module that
 * exported `loader` ends with `export const __rasenganServerLoader = true;`,
 * on a line of its own after the source: positions do not move, and React
 * Refresh sees an export that never changes. Gives `null` when nothing changed. Throws when the module both exports `loader` and sets
 * `<Component>.loader`: the error names the file.
 *
 * @param code The source of the module (JavaScript or TypeScript, with JSX).
 * @param id The module identifier: its file path, used for the language and
 *   the messages.
 */
export function removeServerExports(
  code: string,
  id: string
): { code: string } | null {
  if (!/\b(loader|generatePaths)\b/.test(code)) return null;

  let program = parse(code, id);
  const hadLoader = exportsLoader(program);

  if (hadLoader && setsComponentLoader(program)) {
    throw new Error(duplicateLoaderMessage(id.split('?')[0]));
  }

  // Names read before: only those can become unused because of the removal
  const before = countReferences(program);

  const { edits } = removeExports(code, program);
  if (edits.length === 0) return null;
  let result = applyEdits(code, edits);

  // Removing a declaration can free others: repeat until nothing changes
  const candidates = new Set(before.keys());
  for (let pass = 0; pass < 100; pass++) {
    program = parse(result, id);
    const unusedEdits = removeUnused(result, program, candidates);
    if (unusedEdits.length === 0) break;
    result = applyEdits(result, unusedEdits);
  }

  if (hadLoader) result += `\nexport const ${SERVER_LOADER_EXPORT} = true;\n`;

  return { code: result };
}

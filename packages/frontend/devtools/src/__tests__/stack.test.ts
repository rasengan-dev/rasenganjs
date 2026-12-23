// Moved from `rasengan` with `stack-utils.ts` (RFC-0019, ticket 07), and
// rewritten for the frames the popup reads.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  editorFile,
  fetchCodeFrame,
  firstAppFrame,
  isFrameworkFrame,
  originalPosition,
  parseFrame,
  parseStack,
  rawSourceUrl,
} from '../ui/stack.js';

describe('parseFrame()', () => {
  it('reads a frame of V8, from a module of the development server', () => {
    expect(
      parseFrame(
        '    at Page (http://localhost:5730/src/app/page.tsx?t=1712:10:5)'
      )
    ).toEqual({
      raw: 'at Page (http://localhost:5730/src/app/page.tsx?t=1712:10:5)',
      name: 'Page',
      kind: 'url',
      path: '/src/app/page.tsx',
      line: 10,
      column: 5,
    });
  });

  it('reads a frame of Firefox and Safari', () => {
    expect(
      parseFrame('load@http://localhost:5730/src/app/data.ts:3:9')
    ).toMatchObject({ name: 'load', kind: 'url', path: '/src/app/data.ts' });
  });

  it('reads a frame of the server, a path on disk', () => {
    expect(
      parseFrame('at async loader (/home/me/app/src/app/page.tsx:4:11)')
    ).toMatchObject({
      name: 'loader',
      kind: 'file',
      path: '/home/me/app/src/app/page.tsx',
      line: 4,
    });
    expect(parseFrame('at file:///home/me/app/server.js:1:2')).toMatchObject({
      kind: 'file',
      path: '/home/me/app/server.js',
    });
  });

  it('gives nothing for a line without a place', () => {
    expect(parseFrame('Error: boom')).toBeUndefined();
    expect(parseFrame('at eval (native)')).toBeUndefined();
    expect(parseFrame('at <anonymous>:1:24')).toBeUndefined();
  });
});

describe('the frames of the framework', () => {
  const frame = (line: string) => parseFrame(line)!;

  it('tells the application from the framework and libraries', () => {
    expect(
      isFrameworkFrame(frame('at a (http://h/src/app/page.tsx:1:1)'))
    ).toBe(false);
    expect(
      isFrameworkFrame(
        frame('at a (http://h/@fs/home/me/rasengan/dist/x.js:1:1)')
      )
    ).toBe(true);
    expect(
      isFrameworkFrame(frame('at a (http://h/.rasengan/deps/react-dom.js:1:1)'))
    ).toBe(true);
    expect(
      isFrameworkFrame(frame('at a (/home/me/app/node_modules/vite/x.js:1:1)'))
    ).toBe(true);
    expect(isFrameworkFrame(frame('at a (/home/me/app/src/x.ts:1:1)'))).toBe(
      false
    );
  });

  it('finds the first frame of the application, in the stack or the message', () => {
    const error = new Error('boom');
    error.stack = [
      'Error: boom',
      '    at x (http://h/.rasengan/deps/react-dom.js:1:1)',
      '    at Page (http://h/src/app/page.tsx:10:5)',
    ].join('\n');
    expect(firstAppFrame(error)?.path).toBe('/src/app/page.tsx');

    const build = new Error(
      'Transform failed: /home/me/app/src/a.tsx:3:4: oops'
    );
    build.stack = 'Error\n    at t (/home/me/app/node_modules/vite/x.js:1:1)';
    expect(firstAppFrame(build)?.path).toBe('/home/me/app/src/a.tsx');

    // Vite writes a path from the root of the project in its message
    const parse = new Error(
      '[PARSE_ERROR] Unexpected token\n    ╭─[ src/components/Stamp.tsx:18:24 ]'
    );
    parse.stack = build.stack;
    expect(firstAppFrame(parse)).toMatchObject({
      kind: 'url',
      path: '/src/components/Stamp.tsx',
      line: 18,
    });
    expect(editorFile(firstAppFrame(parse)!)).toBe(
      'src/components/Stamp.tsx:18:24'
    );
  });

  it('parses every frame of a stack, in order', () => {
    const frames = parseStack(
      'Error: x\n  at A (/src/a.ts:1:1)\n  at <anonymous>\n  at B (/src/b.ts:2:2)'
    );
    expect(frames.map(({ name }) => name)).toEqual(['A', 'B']);
  });
});

describe('the files of a frame', () => {
  it('gives the editor a path from the root, or an absolute one', () => {
    expect(editorFile(parseFrame('at a (http://h/src/page.tsx:10:5)')!)).toBe(
      'src/page.tsx:10:5'
    );
    expect(
      editorFile(parseFrame('at a (http://h/@fs/home/me/x.ts:1:2)')!)
    ).toBe('/home/me/x.ts:1:2');
    expect(editorFile(parseFrame('at a (/home/me/app/x.ts:3:4)')!)).toBe(
      '/home/me/app/x.ts:3:4'
    );
  });

  it('reads the source through the development server, with ?raw', () => {
    expect(rawSourceUrl(parseFrame('at a (http://h/src/page.tsx:1:1)')!)).toBe(
      '/src/page.tsx?raw'
    );
    expect(rawSourceUrl(parseFrame('at a (/home/me/app/x.ts:1:1)')!)).toBe(
      '/@fs/home/me/app/x.ts?raw'
    );
  });
});

describe('fetchCodeFrame()', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const at = (line: number) =>
    parseFrame(`at a (http://h/src/page.tsx:${line}:3)`)!;
  const serve = (text: string, ok = true) =>
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok, text: async () => text })
    );

  it('gives the lines around the line of the error', async () => {
    serve(Array.from({ length: 10 }, (_, i) => `line ${i + 1}`).join('\n'));
    expect(await fetchCodeFrame(at(5), 2)).toEqual({
      start: 3,
      lines: ['line 3', 'line 4', 'line 5', 'line 6', 'line 7'],
      line: 5,
      column: 3,
    });
  });

  it('stops at the start of the file', async () => {
    serve('a\nb\nc\nd');
    expect((await fetchCodeFrame(at(1), 2))!.lines).toEqual(['a', 'b', 'c']);
  });

  it('unwraps a source that a transform wrapped in `export default "..."`', async () => {
    serve('export default "line1\\nline2\\nline3"');
    expect((await fetchCodeFrame(at(2), 1))!.lines).toEqual([
      'line1',
      'line2',
      'line3',
    ]);
  });

  it('gives null when the server does not give the file', async () => {
    serve('', false);
    expect(await fetchCodeFrame(at(1))).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    expect(await fetchCodeFrame(at(1))).toBeNull();
  });

  it('gives null when the line is not in the file any more', async () => {
    serve('a\nb');
    expect(await fetchCodeFrame(at(9))).toBeNull();
  });
});

describe('originalPosition()', () => {
  // Line 1: one segment at the start of line 1 of the source. Line 3: a
  // segment at column 3 that comes from line 3, column 3 of the source
  const mappings = 'AAAA;;EAEE';

  it('follows a source map back to the source', () => {
    expect(originalPosition(mappings, 1, 5)).toEqual({ line: 1, column: 1 });
    expect(originalPosition(mappings, 3, 10)).toEqual({ line: 3, column: 3 });
  });

  it('gives nothing for a place no segment covers', () => {
    expect(originalPosition(mappings, 2, 1)).toBeUndefined();
    expect(originalPosition(mappings, 3, 1)).toBeUndefined();
  });
});

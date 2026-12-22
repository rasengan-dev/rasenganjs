import { describe, expect, it } from 'vitest';
import { languageOf, tokenize, tokenizeLines } from '../ui/highlight.js';

/** The tokens that are not plain, as `kind:text`. */
function colored(text: string, language: 'js' | 'json' = 'js') {
  return tokenize(text, language)
    .filter((token) => token.kind !== 'plain' && token.kind !== 'punctuation')
    .map((token) => `${token.kind}:${token.text}`);
}

describe('highlight', () => {
  it('gives the text back when its tokens are joined', () => {
    const code = `const a = \`x \${b}\`; // done\n<Page id="1" />`;
    expect(
      tokenize(code, 'js')
        .map((token) => token.text)
        .join('')
    ).toBe(code);
  });

  it('colors keywords, strings, numbers, calls and comments', () => {
    expect(
      colored(`if (kind === 'loader') throw new Error('fire'); // why`)
    ).toEqual([
      'keyword:if',
      "string:'loader'",
      'keyword:throw',
      'keyword:new',
      'function:Error',
      "string:'fire'",
      'comment:// why',
    ]);
    expect(colored('const n = 0x1f + 2.5e3 + 10n;')).toEqual([
      'keyword:const',
      'number:0x1f',
      'number:2.5e3',
      'number:10n',
    ]);
  });

  it('tells a tag of JSX from a comparison, and a key from a ternary', () => {
    expect(colored('<Page title="x" />')).toEqual(['tag:Page', 'string:"x"']);
    expect(colored('</Page>')).toEqual(['tag:Page']);
    expect(colored('a < b')).toEqual([]);
    expect(colored('({ name: value })')).toEqual(['property:name']);
    expect(colored('ok ? yes : no')).toEqual([]);
  });

  it('colors keys and values of JSON', () => {
    expect(
      colored('{ "reason": "stopped", "retry": true, "n": 3 }', 'json')
    ).toEqual([
      'property:"reason"',
      'string:"stopped"',
      'property:"retry"',
      'literal:true',
      'property:"n"',
      'number:3',
    ]);
  });

  it('cuts a comment over several lines into one token per line', () => {
    const lines = tokenizeLines('/* one\ntwo */ x', 'js');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual([{ kind: 'comment', text: '/* one' }]);
    expect(lines[1]![0]).toEqual({ kind: 'comment', text: 'two */' });
  });

  it('knows the language of a file from its extension', () => {
    expect(languageOf('src/a.page.tsx')).toBe('js');
    expect(languageOf('/src/main.ts?t=123')).toBe('js');
    expect(languageOf('data.json')).toBe('json');
    expect(languageOf('styles.css')).toBe('text');
  });
});

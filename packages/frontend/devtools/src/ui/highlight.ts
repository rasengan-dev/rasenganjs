// A small syntax highlighter for JavaScript, TypeScript, JSX and JSON, shared
// by the popup (the code around an error, the data of a thrown response) and
// the panel (the data of the loaders). Without a dependency: the devtools
// load before the application, and only need to tell a keyword from a string.
//
// It reads the text once, from start to end, and cuts it into tokens. It does
// not parse: a regular expression literal is read as an operator and text,
// which only loses its colors.

/** What a piece of code is, for its color. */
export type TokenKind =
  | 'keyword'
  | 'string'
  | 'number'
  | 'literal'
  | 'comment'
  | 'function'
  | 'property'
  | 'tag'
  | 'type'
  | 'punctuation'
  | 'plain';

export interface Token {
  readonly kind: TokenKind;
  readonly text: string;
}

export type Language = 'js' | 'json' | 'text';

const KEYWORDS = new Set([
  'as',
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'declare',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'finally',
  'for',
  'from',
  'function',
  'get',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'keyof',
  'let',
  'new',
  'of',
  'private',
  'protected',
  'public',
  'readonly',
  'return',
  'satisfies',
  'set',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'try',
  'type',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
]);

const LITERALS = new Set([
  'true',
  'false',
  'null',
  'undefined',
  'NaN',
  'Infinity',
]);

/** The language of a file, from its extension. */
export function languageOf(path: string): Language {
  const extension = /\.([a-z]+)$/i.exec(path.split(/[?#]/)[0]!)?.[1];
  switch (extension?.toLowerCase()) {
    case 'js':
    case 'jsx':
    case 'ts':
    case 'tsx':
    case 'mjs':
    case 'cjs':
    case 'mts':
    case 'cts':
      return 'js';
    case 'json':
      return 'json';
    default:
      return 'text';
  }
}

/**
 * Each rule, tried in order at the current place: the first that matches
 * makes the token. All are sticky (`y`): they match at the place or not at all.
 */
const RULES: readonly [TokenKind, RegExp][] = [
  ['comment', /\/\/[^\n]*/y],
  ['comment', /\/\*[\s\S]*?(?:\*\/|$)/y],
  ['string', /"(?:[^"\\\n]|\\.)*"?/y],
  ['string', /'(?:[^'\\\n]|\\.)*'?/y],
  ['string', /`(?:[^`\\]|\\[\s\S])*`?/y],
  [
    'number',
    /(?:0[xob][\da-f_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:e[+-]?\d+)?)n?/iy,
  ],
  ['plain', /\s+/y],
  ['plain', /[A-Za-z_$][\w$]*/y],
  ['punctuation', /=>|\.\.\.|\?\.|[{}()[\];,.<>/=+\-*%!&|^~?:@#]/y],
];

/** The kind of a word, from the word and what comes after it. */
function wordKind(
  word: string,
  previous: Token | undefined,
  adjacent: Token | undefined,
  after: string,
  language: Language
): TokenKind {
  if (language === 'json') return LITERALS.has(word) ? 'literal' : 'plain';
  if (LITERALS.has(word)) return 'literal';
  // `<Page`, `</Page`, right after the bracket: an element of JSX, where
  // `a < b` is a comparison
  if (adjacent?.text === '<' || adjacent?.text === '</') return 'tag';
  if (previous?.text === '.' || previous?.text === '?.') {
    return /^\s*\(/.test(after) ? 'function' : 'plain';
  }
  if (KEYWORDS.has(word)) return 'keyword';
  if (/^\s*\(/.test(after)) return 'function';
  // A key of an object, `key: value`, but not `a ? b : c`
  if (/^\s*:(?!:)/.test(after) && previous?.text !== '?') return 'property';
  if (/^[A-Z]/.test(word)) return 'type';
  return 'plain';
}

/** The tokens of a text, in order. Joined, they give the text back. */
export function tokenize(text: string, language: Language): Token[] {
  if (language === 'text') return [{ kind: 'plain', text }];

  const tokens: Token[] = [];
  let previous: Token | undefined;
  let at = 0;
  while (at < text.length) {
    let token: Token | undefined;
    for (const [kind, rule] of RULES) {
      rule.lastIndex = at;
      const match = rule.exec(text);
      if (!match || match[0] === '') continue;
      let tokenKind = kind;
      if (kind === 'plain' && /^[A-Za-z_$]/.test(match[0])) {
        tokenKind = wordKind(
          match[0],
          previous,
          tokens[tokens.length - 1],
          text.slice(at + match[0].length, at + match[0].length + 3),
          language
        );
      } else if (kind === 'string' && language === 'json') {
        // In JSON, a string before `:` is a key
        const after = text.slice(at + match[0].length);
        if (/^\s*:/.test(after)) tokenKind = 'property';
      }
      token = { kind: tokenKind, text: match[0] };
      break;
    }
    // Any other character: one plain token, so that the loop moves on
    token ??= { kind: 'plain', text: text[at]! };

    // `</`: one token, so that the next word reads as a tag
    const last = tokens[tokens.length - 1];
    if (token.text === '/' && last?.text === '<') {
      tokens[tokens.length - 1] = { kind: 'punctuation', text: '</' };
    } else {
      tokens.push(token);
    }
    if (token.kind !== 'plain' || token.text.trim() !== '') {
      previous = tokens[tokens.length - 1];
    }
    at += token.text.length;
  }
  return tokens;
}

/**
 * The tokens of a text, line by line: a comment or a template string over
 * several lines gives a token on each. For the code frame, which numbers its
 * lines.
 */
export function tokenizeLines(text: string, language: Language): Token[][] {
  const lines: Token[][] = [[]];
  for (const token of tokenize(text, language)) {
    const parts = token.text.split('\n');
    parts.forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (part) lines[lines.length - 1]!.push({ kind: token.kind, text: part });
    });
  }
  return lines;
}

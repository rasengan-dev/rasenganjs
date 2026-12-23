import { generatePath, type GeneratePathParams } from '../matcher/paths.js';
import type { HrefArgs, PagePattern, PathOf } from './register.js';

/**
 * Builds the path of a page from its pattern and its params, checked against
 * the registered pages: `href('/users/:id', { id: 42 })` gives `/users/42`.
 * Each param is encoded, an optional segment without a value is left out, and
 * a missing param throws. The base path is not included: `<Link>` adds it.
 */
export function href<Pattern extends PagePattern>(
  pattern: Pattern,
  ...args: HrefArgs<Pattern>
): PathOf<Pattern> {
  return generatePath(
    pattern,
    args[0] as GeneratePathParams | undefined
  ) as PathOf<Pattern>;
}

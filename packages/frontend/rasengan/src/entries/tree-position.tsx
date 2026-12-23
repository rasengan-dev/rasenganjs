// The place of the application in the React tree of the server.
//
// React makes the identifiers of `useId()` from the position of a component in
// the tree: at each array of children, the size of the array and the index in
// it add a few bits. The server renders the whole document, the browser
// hydrates the root element alone: without this file the browser counts from
// another place, and every `useId()` differs.
//
// The server writes the position on the root element, and the browser renders
// the application inside arrays that give the same position. This follows how
// React builds its identifiers, which it does not document: when React changes
// it, `hydrate-document.test.tsx` fails, and an application only gets
// identifiers that differ again.
import { Fragment, useId, type ReactNode } from 'react';

/** The attribute of the root element that holds its position. */
const POSITION_ATTRIBUTE = 'data-rg-position';

/** React moves the bits after the 30th elsewhere in the identifier. */
const MAX_BITS = 30;

/** The root element of the application, rendered by the server. */
export const RootElement = ({ children }: { children: ReactNode }) => {
  // A component that calls `useId()` adds the bit "1" to the position of its
  // children: the highest bit of what `PositionedRoot` reads is always that one
  useId();
  return <PositionedRoot>{children}</PositionedRoot>;
};

const PositionedRoot = ({ children }: { children: ReactNode }) => (
  <div id="root" {...{ [POSITION_ATTRIBUTE]: useId() }}>
    {children}
  </div>
);

/** The bits of a position, from the root of the tree to the application. */
function readPosition(root: Element): string {
  const identifier = root.getAttribute(POSITION_ATTRIBUTE) ?? '';
  // `_R_<position in base 32>_`
  const [, position] = /^_R_([0-9a-v]+)_$/.exec(identifier) ?? [];
  if (!position) return '';

  const bits = parseInt(position, 32).toString(2);
  // One more bit for `PositionedRoot`, which calls `useId()` too
  if (bits.length + 1 > MAX_BITS) return '';
  return [...`1${bits}`].reverse().join('');
}

/**
 * Renders the application at the position the server gave to `root`. Without a
 * position it can read, renders it as it is.
 */
export function atServerPosition(root: Element, app: ReactNode): ReactNode {
  // The last child of an array of 2^n children adds n zeros, then a "1"
  const zeros = readPosition(root).split('1').slice(0, -1);

  return zeros.reduceRight<ReactNode>((child, { length }) => {
    const siblings: ReactNode[] = Array(2 ** length - 1).fill(null);
    return [...siblings, <Fragment key="app">{child}</Fragment>];
  }, app);
}

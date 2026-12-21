import { LayoutComponent } from './types.js';

// A key from the global symbol registry, so that the mark survives several
// copies of this module: the application bundle and `rasengan` can each load
// their own copy of the router, and the layout must be recognized by both.
const DEFAULT_LAYOUT = Symbol.for('rasengan.router.default-layout');

/**
 * The layout of a router that declares none.
 *
 * It renders nothing on its own: it only marks the router as having no layout
 * of its own, and carries the root path. The code that renders the route tree
 * replaces it with a layout that renders the child route (in `rasengan`, until
 * ticket 13 of RFC-0018 gives the router its own `Outlet`).
 */
const DefaultLayout: LayoutComponent = () => null;
DefaultLayout.path = '/';
Object.defineProperty(DefaultLayout, DEFAULT_LAYOUT, { value: true });

/**
 * Whether a layout is the router's `DefaultLayout`, from any copy of the router.
 * Compare with this function, never with `===`.
 */
function isDefaultLayout(layout: unknown): boolean {
  return (
    typeof layout === 'function' &&
    (layout as unknown as Record<symbol, unknown>)[DEFAULT_LAYOUT] === true
  );
}

export { DefaultLayout, isDefaultLayout };

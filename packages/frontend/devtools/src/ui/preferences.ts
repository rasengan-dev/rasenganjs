// The preferences of the devtools, kept in `localStorage` (RFC-0019, section
// 6). The storage can be blocked (a private window, a policy of the browser)
// or hold a value written by hand: each read falls back to the defaults, and
// a failed write only means the choice is not kept.
//
// Hiding the button for this tab only is kept in `sessionStorage`, which a
// new tab does not share: the button comes back there.

/** A corner of the viewport, where the button sits. */
export type Corner = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';

/** `system` follows `prefers-color-scheme`. */
export type Theme = 'system' | 'light' | 'dark';

/** Where the panel docks. */
export type PanelPosition = 'bottom' | 'top';

/**
 * How the button shows: always, only when the pointer or the focus is on it,
 * or never (`hidden`, which needs a shortcut to open the panel).
 */
export type ButtonVisibility = 'show' | 'hover' | 'hidden';

/** The tabs of the panel, and the preferences, which open in its place. */
export type PanelTab = 'route' | 'timeline' | 'errors' | 'seo' | 'preferences';

/**
 * A key with its modifiers. `code` is the physical key (`Period`, `KeyD`),
 * the same whatever the layout; `label` is what the person saw, for display.
 */
export interface Shortcut {
  readonly code: string;
  readonly ctrl: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly meta: boolean;
  readonly label: string;
}

export interface Preferences {
  readonly position: Corner;
  readonly theme: Theme;
  readonly panelPosition: PanelPosition;
  /** In pixels. Kept within the viewport when the panel renders. */
  readonly panelHeight: number;
  readonly button: ButtonVisibility;
  /** Opens or closes the panel. None by default (RFC-0019, section 6). */
  readonly shortcut: Shortcut | null;
  /** Opens the panel again on load when it was open, on its last tab. */
  readonly reopen: boolean;
  /** Whether the panel was open, for `reopen`. */
  readonly panelOpen: boolean;
  /** The last tab the person chose. */
  readonly tab: PanelTab;
  /** The width of the route tree in the Route tab, in pixels. */
  readonly routeTreeWidth: number;
}

/** The key in `localStorage`. One key for every preference. */
export const PREFERENCES_KEY = 'rasengan:devtools';

/** The key in `sessionStorage`: the button is hidden in this tab. */
export const HIDDEN_IN_TAB_KEY = 'rasengan:devtools:hidden';

/** The height of the panel, as in the design. */
export const DEFAULT_PANEL_HEIGHT = 380;
/** The panel is never lower than this. */
export const MIN_PANEL_HEIGHT = 160;

/** The width of the route tree, as in the design. */
export const DEFAULT_ROUTE_TREE_WIDTH = 340;
/** The route tree is never narrower than this. */
export const MIN_ROUTE_TREE_WIDTH = 200;

/** The bottom left corner and a panel at the bottom, as in the design. */
export const DEFAULT_PREFERENCES: Preferences = {
  position: 'bottom-left',
  theme: 'system',
  panelPosition: 'bottom',
  panelHeight: DEFAULT_PANEL_HEIGHT,
  routeTreeWidth: DEFAULT_ROUTE_TREE_WIDTH,
  button: 'show',
  shortcut: null,
  reopen: true,
  panelOpen: false,
  tab: 'route',
};

const CORNERS: readonly Corner[] = [
  'bottom-left',
  'bottom-right',
  'top-left',
  'top-right',
];
const THEMES: readonly Theme[] = ['system', 'light', 'dark'];
const PANEL_POSITIONS: readonly PanelPosition[] = ['bottom', 'top'];
const VISIBILITIES: readonly ButtonVisibility[] = ['show', 'hover', 'hidden'];
const TABS: readonly PanelTab[] = [
  'route',
  'timeline',
  'errors',
  'seo',
  'preferences',
];

/** A storage of the page, or `undefined` when reading it throws. */
function storage(kind: 'localStorage' | 'sessionStorage'): Storage | undefined {
  try {
    // Reading the property itself throws when cookies are blocked
    return typeof globalThis[kind] === 'undefined'
      ? undefined
      : globalThis[kind];
  } catch {
    return undefined;
  }
}

/** One of `allowed`, or the default. */
function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** A shortcut written by hand is checked as carefully as the rest. */
function readShortcut(value: unknown): Shortcut | null {
  if (!value || typeof value !== 'object') return null;
  const { code, ctrl, alt, shift, meta, label } = value as Record<
    string,
    unknown
  >;
  if (typeof code !== 'string' || code === '') return null;
  return {
    code,
    ctrl: ctrl === true,
    alt: alt === true,
    shift: shift === true,
    meta: meta === true,
    label: typeof label === 'string' && label !== '' ? label : code,
  };
}

/**
 * The preferences kept in this browser. Each value that is missing or not
 * one we know gives its default, the others are kept.
 */
export function readPreferences(): Preferences {
  let saved: unknown;
  try {
    const text = storage('localStorage')?.getItem(PREFERENCES_KEY);
    saved = text ? JSON.parse(text) : undefined;
  } catch {
    return DEFAULT_PREFERENCES;
  }
  if (!saved || typeof saved !== 'object') return DEFAULT_PREFERENCES;

  const value = saved as Record<string, unknown>;
  const d = DEFAULT_PREFERENCES;
  const shortcut = readShortcut(value.shortcut);
  const height = value.panelHeight;
  const treeWidth = value.routeTreeWidth;
  return {
    position: oneOf(value.position, CORNERS, d.position),
    theme: oneOf(value.theme, THEMES, d.theme),
    panelPosition: oneOf(value.panelPosition, PANEL_POSITIONS, d.panelPosition),
    panelHeight:
      typeof height === 'number' && Number.isFinite(height)
        ? Math.max(MIN_PANEL_HEIGHT, Math.round(height))
        : d.panelHeight,
    // Hidden without a shortcut would leave no way back to the panel
    button:
      value.button === 'hidden' && !shortcut
        ? 'show'
        : oneOf(value.button, VISIBILITIES, d.button),
    shortcut,
    reopen: typeof value.reopen === 'boolean' ? value.reopen : d.reopen,
    panelOpen: value.panelOpen === true,
    tab: oneOf(value.tab, TABS, d.tab),
    routeTreeWidth:
      typeof treeWidth === 'number' && Number.isFinite(treeWidth)
        ? Math.max(MIN_ROUTE_TREE_WIDTH, Math.round(treeWidth))
        : d.routeTreeWidth,
  };
}

/** Keeps the preferences, when the storage lets us. */
export function writePreferences(preferences: Preferences): void {
  try {
    storage('localStorage')?.setItem(
      PREFERENCES_KEY,
      JSON.stringify(preferences)
    );
  } catch {
    // Full or blocked: the choice lasts until the page reloads
  }
}

/** Whether the button is hidden in this tab. */
export function readHiddenInTab(): boolean {
  try {
    return storage('sessionStorage')?.getItem(HIDDEN_IN_TAB_KEY) === '1';
  } catch {
    return false;
  }
}

/** Hides the button in this tab, or shows it again. */
export function writeHiddenInTab(hidden: boolean): void {
  try {
    const session = storage('sessionStorage');
    if (hidden) session?.setItem(HIDDEN_IN_TAB_KEY, '1');
    else session?.removeItem(HIDDEN_IN_TAB_KEY);
  } catch {
    // Blocked: hidden until the page reloads
  }
}

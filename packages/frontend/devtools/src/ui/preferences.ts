// The preferences of the devtools, kept in `localStorage` (RFC-0019, section
// 6). The storage can be blocked (a private window, a policy of the browser)
// or hold a value written by hand: each read falls back to the defaults, and
// a failed write only means the choice is not kept.

/** A corner of the viewport, where the button sits. */
export type Corner = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';

/** `system` follows `prefers-color-scheme`. */
export type Theme = 'system' | 'light' | 'dark';

export interface Preferences {
  readonly position: Corner;
  readonly theme: Theme;
}

/** The key in `localStorage`. One key for every preference. */
export const PREFERENCES_KEY = 'rasengan:devtools';

/**
 * Bottom right: the bottom left is where the button of the current error
 * overlay sits, until ticket 07 of RFC-0019 removes it.
 */
export const DEFAULT_PREFERENCES: Preferences = {
  position: 'bottom-right',
  theme: 'system',
};

const CORNERS: readonly Corner[] = [
  'bottom-left',
  'bottom-right',
  'top-left',
  'top-right',
];
const THEMES: readonly Theme[] = ['system', 'light', 'dark'];

/** The storage of the page, or `undefined` when reading it throws. */
function storage(): Storage | undefined {
  try {
    // Reading the property itself throws when cookies are blocked
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/**
 * The preferences kept in this browser. Each value that is missing or not
 * one we know gives its default, the others are kept.
 */
export function readPreferences(): Preferences {
  let saved: unknown;
  try {
    const text = storage()?.getItem(PREFERENCES_KEY);
    saved = text ? JSON.parse(text) : undefined;
  } catch {
    return DEFAULT_PREFERENCES;
  }
  if (!saved || typeof saved !== 'object') return DEFAULT_PREFERENCES;

  const { position, theme } = saved as Record<string, unknown>;
  return {
    position: CORNERS.includes(position as Corner)
      ? (position as Corner)
      : DEFAULT_PREFERENCES.position,
    theme: THEMES.includes(theme as Theme)
      ? (theme as Theme)
      : DEFAULT_PREFERENCES.theme,
  };
}

/** Keeps the preferences, when the storage lets us. */
export function writePreferences(preferences: Preferences): void {
  try {
    storage()?.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  } catch {
    // Full or blocked: the choice lasts until the page reloads
  }
}

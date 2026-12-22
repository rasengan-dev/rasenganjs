// The shortcut that opens or closes the panel (RFC-0019, section 6). None by
// default: the person chooses one, and must choose one before hiding the
// button for good. It does nothing while the person types in a field.
import type { Shortcut } from './preferences.js';

const MODIFIER_KEYS = new Set([
  'Control',
  'Alt',
  'Shift',
  'Meta',
  'AltGraph',
  'CapsLock',
  'OS',
]);

/** `F1` to `F24`: keys that type nothing, allowed without a modifier. */
const FUNCTION_KEY = /^F\d{1,2}$/;

/** Whether the platform names the meta key "Cmd". */
function isApple(): boolean {
  return /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');
}

/** How a shortcut is written: `Ctrl + Shift + D`. */
export function shortcutLabel(shortcut: Shortcut): string {
  return [
    shortcut.ctrl && 'Ctrl',
    shortcut.alt && (isApple() ? 'Option' : 'Alt'),
    shortcut.shift && 'Shift',
    shortcut.meta && (isApple() ? 'Cmd' : 'Meta'),
    shortcut.label,
  ]
    .filter(Boolean)
    .join(' + ');
}

/** The key as a person reads it: `.` for `Period`, `D` for `KeyD`. */
function keyLabel(event: KeyboardEvent): string {
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3);
  if (/^Digit\d$/.test(event.code)) return event.code.slice(5);
  if (event.key.length === 1) return event.key.toUpperCase();
  return event.key;
}

/**
 * The shortcut a key press records, or the reason it cannot be one: a key
 * alone would take a letter from every field of the page.
 */
export function shortcutFromEvent(
  event: KeyboardEvent
): Shortcut | 'modifier' | 'needs a modifier' {
  if (MODIFIER_KEYS.has(event.key)) return 'modifier';
  const strong = event.ctrlKey || event.altKey || event.metaKey;
  if (!strong && !FUNCTION_KEY.test(event.key)) return 'needs a modifier';
  return {
    code: event.code || event.key,
    ctrl: event.ctrlKey,
    alt: event.altKey,
    shift: event.shiftKey,
    meta: event.metaKey,
    label: keyLabel(event),
  };
}

/** Whether a key press is the shortcut. */
export function matchesShortcut(
  event: KeyboardEvent,
  shortcut: Shortcut
): boolean {
  return (
    (event.code || event.key) === shortcut.code &&
    event.ctrlKey === shortcut.ctrl &&
    event.altKey === shortcut.alt &&
    event.shiftKey === shortcut.shift &&
    event.metaKey === shortcut.meta
  );
}

/**
 * Whether the key press goes to a field: an input, a text area, a list, or
 * an editable element, in the page or in a Shadow DOM.
 */
export function isTyping(event: KeyboardEvent): boolean {
  if (event.isComposing) return true;
  const target = (event.composedPath?.()[0] ?? event.target) as Element | null;
  if (!target || typeof (target as Element).closest !== 'function') {
    return false;
  }
  const element = target as HTMLElement;
  if (element.isContentEditable) return true;
  if (element.closest('[contenteditable=""], [contenteditable="true"]')) {
    return true;
  }
  const tag = element.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  // A checkbox or a button takes no text
  const type = (element as HTMLInputElement).type;
  return ![
    'checkbox',
    'radio',
    'button',
    'submit',
    'reset',
    'range',
    'color',
  ].includes(type);
}

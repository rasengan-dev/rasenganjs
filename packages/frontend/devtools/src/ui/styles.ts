// The styles of the devtools, written into their Shadow DOM (RFC-0019,
// section 9). The styles of the application do not reach inside it, and
// these do not reach out. A string rather than a CSS file: the package is
// served to the browser as JavaScript, with nothing to load next to it.

/**
 * Written in the `style` attribute of the host element, the one element of
 * ours the styles of the application can match. `!important` in that
 * attribute wins over any rule of the application, `* { all: unset }` and
 * `!important` rules included. The host takes no room: what it shows is
 * `position: fixed` inside it.
 */
export const HOST_STYLE = [
  'all: initial !important',
  'display: block !important',
  'position: fixed !important',
  'top: 0 !important',
  'left: 0 !important',
  'width: 0 !important',
  'height: 0 !important',
  'margin: 0 !important',
  'padding: 0 !important',
  'border: 0 !important',
  'overflow: visible !important',
  'visibility: visible !important',
  'opacity: 1 !important',
  'transform: none !important',
  'filter: none !important',
  'contain: none !important',
  'pointer-events: none !important',
  'z-index: 2147483647 !important',
].join('; ');

/**
 * The colors are custom properties on `.rdt-root`, one set per theme. The
 * next tickets (popup, panel) use the same names, never a color of their own.
 */
export const STYLES = /* css */ `
:host {
  all: initial;
}

.rdt-root {
  --rdt-blue: #2a7fff;
  --rdt-blue-strong: #0f62e6;
  --rdt-red: #e5484d;
  --rdt-red-strong: #c62a2f;
  --rdt-font: ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI',
    'Noto Sans', Helvetica, Arial, sans-serif;
  --rdt-font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas,
    'Liberation Mono', monospace;
  --rdt-radius: 8px;
  --rdt-ease: cubic-bezier(0.16, 1, 0.3, 1);

  /* The light theme */
  --rdt-bg: #ffffff;
  --rdt-surface: #f6f8fa;
  --rdt-surface-strong: #eaeef2;
  --rdt-border: #d0d7de;
  --rdt-text: #1f2328;
  --rdt-text-muted: #59636e;
  --rdt-focus: #0f62e6;
  --rdt-shadow: 0 6px 20px rgba(31, 35, 40, 0.18);

  color-scheme: light;
  color: var(--rdt-text);
  font-family: var(--rdt-font);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  pointer-events: none;
}

.rdt-root[data-theme='dark'] {
  --rdt-bg: #0d1117;
  --rdt-surface: #161b22;
  --rdt-surface-strong: #21262d;
  --rdt-border: #30363d;
  --rdt-text: #e6edf3;
  --rdt-text-muted: #8b949e;
  --rdt-focus: #58a6ff;
  --rdt-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);

  color-scheme: dark;
}

.rdt-root *,
.rdt-root *::before,
.rdt-root *::after {
  box-sizing: border-box;
}

/*
 * The base rules below use :where(), which counts for nothing: the classes
 * of each component win over them.
 */

/* Every element that can be clicked takes the pointer back */
:where(.rdt-root) :where(button, [data-interactive]) {
  pointer-events: auto;
}

:where(.rdt-root) :where(button) {
  margin: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

:where(.rdt-root) :focus-visible {
  outline: 2px solid var(--rdt-focus);
  outline-offset: 2px;
}

/* Read by screen readers, not shown */
.rdt-visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

/* A small count, on the button and later in the tabs of the panel */
.rdt-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 3px;
  border-radius: 9px;
  background: var(--rdt-red);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

/* A square button with an icon, for the popup and the panel */
.rdt-icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--rdt-text-muted);
  transition: background 0.15s, color 0.15s;
}

.rdt-icon-button:hover {
  background: var(--rdt-surface-strong);
  color: var(--rdt-text);
}

.rdt-icon-button:disabled {
  opacity: 0.4;
  cursor: default;
}

/* The floating button */
.rdt-fab {
  position: fixed;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--rdt-border);
  border-radius: 50%;
  background: var(--rdt-bg);
  color: var(--rdt-blue);
  box-shadow: var(--rdt-shadow);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  transition:
    transform 0.2s var(--rdt-ease),
    border-color 0.2s,
    background 0.2s,
    color 0.2s;
}

.rdt-fab[data-corner='bottom-left'] { bottom: 16px; left: 16px; }
.rdt-fab[data-corner='bottom-right'] { bottom: 16px; right: 16px; }
.rdt-fab[data-corner='top-left'] { top: 16px; left: 16px; }
.rdt-fab[data-corner='top-right'] { top: 16px; right: 16px; }

.rdt-fab:hover {
  transform: scale(1.06);
}

.rdt-fab:active {
  transform: scale(0.96);
}

/* While it is dragged, it follows the pointer without delay */
.rdt-fab[data-dragging] {
  cursor: grabbing;
  transition: none;
}

.rdt-fab[data-state='errors'] {
  border-color: var(--rdt-red);
  background: var(--rdt-red);
  color: #ffffff;
}

.rdt-fab[data-state='errors']:hover {
  background: var(--rdt-red-strong);
}

.rdt-fab-logo {
  display: block;
  width: 26px;
  height: 26px;
}

.rdt-fab[data-state='loading'] .rdt-fab-logo {
  animation: rdt-spin 0.9s linear infinite;
}

/*
 * The logo turns while the application is busy. Without motion, a ring
 * around the button says it instead.
 */
.rdt-fab-ring {
  position: absolute;
  inset: -5px;
  border: 2px dashed var(--rdt-blue);
  border-radius: 50%;
  pointer-events: none;
  display: none;
}

.rdt-fab-count {
  position: absolute;
  top: -6px;
  right: -6px;
  border: 2px solid var(--rdt-bg);
  box-sizing: content-box;
}

@keyframes rdt-spin {
  to {
    transform: rotate(360deg);
  }
}

/* No turning and no scaling: the still ring says the application is busy */
@media (prefers-reduced-motion: reduce) {
  .rdt-root *,
  .rdt-root *::before,
  .rdt-root *::after {
    animation: none !important;
    transition: none !important;
  }

  .rdt-fab:hover,
  .rdt-fab:active {
    transform: none;
  }

  .rdt-fab[data-state='loading'] .rdt-fab-ring {
    display: block;
  }
}
`;

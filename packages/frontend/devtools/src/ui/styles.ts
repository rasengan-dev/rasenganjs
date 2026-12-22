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
 * The colors are custom properties on `.rdt-root`, one set per theme, taken
 * from the design of the devtools: the dark theme is the one it draws, the
 * light one uses the colors of its pages. The popup and the panel use these
 * names, never a color of their own. The floating button keeps the colors of
 * the brand in both themes.
 */
export const STYLES = /* css */ `
:host {
  all: initial;
}

.rdt-root {
  /* The brand, in both themes */
  --rdt-blue: #2a7fff;
  --rdt-red: #c8372c;
  --rdt-ink: #0a0d14;
  --rdt-font: Geist, Inter, ui-sans-serif, system-ui, -apple-system,
    BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  --rdt-font-mono: 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas,
    'Liberation Mono', monospace;
  --rdt-ease: cubic-bezier(0.16, 1, 0.3, 1);

  /* The light theme */
  --rdt-bg: #ffffff;
  --rdt-surface: #f4f7fb;
  --rdt-raised: #e9eef5;
  --rdt-active: #d3e5fb;
  --rdt-border: #c8d4e2;
  --rdt-text: #0d2039;
  --rdt-text-muted: #51647d;
  --rdt-link: #1260c9;
  --rdt-primary: #1f6fe5;
  --rdt-error-text: #b42318;
  --rdt-error-bg: #fde8e6;
  --rdt-focus: #1f6fe5;
  --rdt-backdrop: rgba(9, 18, 36, 0.45);
  --rdt-shadow: 0 24px 70px rgba(4, 12, 30, 0.25);

  /* The colors of code */
  --rdt-tk-keyword: #7a35d6;
  --rdt-tk-string: #0b7a6b;
  --rdt-tk-number: #a45a00;
  --rdt-tk-comment: #6b7a90;
  --rdt-tk-function: #1260c9;
  --rdt-tk-property: #1260c9;
  --rdt-tk-tag: #b42318;
  --rdt-tk-type: #8a4b00;

  color-scheme: light;
  color: var(--rdt-text);
  font-family: var(--rdt-font);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  pointer-events: none;
}

.rdt-root[data-theme='dark'] {
  --rdt-bg: #0a0d14;
  --rdt-surface: #121826;
  --rdt-raised: #1a2233;
  --rdt-active: #2b3a57;
  --rdt-border: #232c3e;
  --rdt-text: #dbe3f1;
  --rdt-text-muted: #93a0b7;
  --rdt-link: #6aa8ff;
  --rdt-primary: #1f6fe5;
  --rdt-error-text: #ff8278;
  --rdt-error-bg: #331a1d;
  --rdt-focus: #2a7fff;
  --rdt-backdrop: rgba(9, 18, 36, 0.58);
  --rdt-shadow: 0 24px 70px rgba(4, 12, 30, 0.5);

  --rdt-tk-keyword: #bd93ff;
  --rdt-tk-string: #3fd0bd;
  --rdt-tk-number: #f0b35a;
  --rdt-tk-comment: #6f7d96;
  --rdt-tk-function: #9cc5ff;
  --rdt-tk-property: #6aa8ff;
  --rdt-tk-tag: #ff8278;
  --rdt-tk-type: #f0b35a;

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

.rdt-muted {
  margin: 0;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
}

.rdt-spacer {
  flex: 1;
}

/* A count: on the button, and in the tabs of the panel */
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
  font: 600 11px/18px var(--rdt-font);
  font-variant-numeric: tabular-nums;
}

/* A square button with an icon */
.rdt-icon-button {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--rdt-text-muted);
  transition: background 0.15s, color 0.15s;
}

.rdt-icon-button:hover:not(:disabled) {
  background: var(--rdt-raised);
  color: var(--rdt-text);
}

.rdt-icon-button:disabled {
  opacity: 0.4;
  cursor: default;
}

.rdt-icon-button svg,
.rdt-button svg {
  display: block;
  flex: none;
}

/* A button with text: secondary by default, primary with data-primary */
.rdt-button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid var(--rdt-border);
  border-radius: 8px;
  background: var(--rdt-raised);
  color: var(--rdt-text);
  font: 500 12.5px var(--rdt-font);
  white-space: nowrap;
  transition: background 0.15s, border-color 0.15s;
}

.rdt-button:hover {
  background: var(--rdt-active);
}

.rdt-button[data-primary] {
  padding: 0 12px;
  border-color: transparent;
  background: var(--rdt-primary);
  color: #ffffff;
}

.rdt-button[data-primary]:hover {
  background: #1a5fc6;
}

/* A button that reads as a link */
.rdt-link-button {
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--rdt-link);
  font: 500 12.5px var(--rdt-font);
}

.rdt-link-button:hover {
  background: var(--rdt-raised);
}

/* Text in a box, code or data */
.rdt-pre {
  margin: 0;
  padding: 10px 14px;
  overflow: auto;
  max-height: 240px;
  font-family: var(--rdt-font-mono);
  font-size: 12.5px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

/* The colors of code (highlight.ts) */
.rdt-tk-keyword { color: var(--rdt-tk-keyword); }
.rdt-tk-string { color: var(--rdt-tk-string); }
.rdt-tk-number,
.rdt-tk-literal { color: var(--rdt-tk-number); }
.rdt-tk-comment { color: var(--rdt-tk-comment); font-style: italic; }
.rdt-tk-function { color: var(--rdt-tk-function); }
.rdt-tk-property { color: var(--rdt-tk-property); }
.rdt-tk-tag { color: var(--rdt-tk-tag); }
.rdt-tk-type { color: var(--rdt-tk-type); }
.rdt-tk-punctuation { color: var(--rdt-text-muted); }

/* A box with a title strip: the code frame, the thrown response */
.rdt-box {
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--rdt-border);
  border-radius: 9px;
  background: var(--rdt-surface);
}

.rdt-box-title {
  padding: 9px 14px;
  border-bottom: 1px solid var(--rdt-border);
  color: var(--rdt-text-muted);
  font-family: var(--rdt-font-mono);
  font-size: 12px;
  word-break: break-all;
}

.rdt-box-body {
  max-height: 220px;
}

/* The floating button */
.rdt-fab {
  position: fixed;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 24px;
  background: var(--rdt-blue);
  color: #ffffff;
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.18) inset,
    0 6px 20px rgba(6, 20, 48, 0.35);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  transition:
    transform 0.2s var(--rdt-ease),
    background 0.2s,
    width 0.2s var(--rdt-ease);
}

.rdt-fab[data-corner='bottom-left'] { bottom: 20px; left: 20px; }
.rdt-fab[data-corner='bottom-right'] { bottom: 20px; right: 20px; }
.rdt-fab[data-corner='top-left'] { top: 20px; left: 20px; }
.rdt-fab[data-corner='top-right'] { top: 20px; right: 20px; }

.rdt-fab:hover {
  transform: scale(1.05);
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
  background: var(--rdt-red);
}

.rdt-fab-logo {
  display: block;
  flex: none;
  width: 24px;
  height: 27px;
}

/* The logo turns while the application is busy, as in the design */
.rdt-fab[data-state='loading'] .rdt-fab-logo {
  transform-origin: 50% 49%;
  animation: rdt-spin 1.1s linear infinite;
}

/* A load that lasts: the button widens to name where it goes */
.rdt-fab[data-detailed] {
  width: auto;
  max-width: min(420px, calc(100vw - 40px));
  padding: 0 18px 0 12px;
  background: var(--rdt-ink);
  color: #dbe3f1;
}

.rdt-fab[data-detailed] .rdt-fab-logo {
  color: #6aa8ff;
}

.rdt-fab-path {
  overflow: hidden;
  font: 500 13px var(--rdt-font-mono);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Without motion, a still ring around the button says it is busy */
.rdt-fab-ring {
  position: absolute;
  inset: -5px;
  border: 2px dashed var(--rdt-blue);
  border-radius: 29px;
  pointer-events: none;
  display: none;
}

.rdt-fab-count {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 11px;
  background: var(--rdt-ink);
  font: 600 12px/22px var(--rdt-font);
  box-shadow: 0 0 0 2px #ffffff;
}

/* The popup: a modal dialog, in the top layer of the page */
.rdt-popup {
  box-sizing: border-box;
  width: min(780px, calc(100vw - 32px));
  max-width: none;
  max-height: min(86vh, 900px);
  margin: auto;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--rdt-border);
  border-radius: 14px;
  background: var(--rdt-bg);
  color: var(--rdt-text);
  box-shadow: var(--rdt-shadow);
  font: inherit;
  pointer-events: auto;
  animation: rdt-popup-in 0.25s var(--rdt-ease);
}

.rdt-popup[open] {
  display: flex;
  flex-direction: column;
}

.rdt-popup::backdrop {
  background: rgba(9, 18, 36, 0.58);
}

.rdt-popup-header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 52px;
  padding: 0 10px 0 20px;
  border-bottom: 1px solid var(--rdt-border);
}

.rdt-popup-logo {
  display: block;
  flex: none;
  width: 18px;
  height: 20px;
  color: var(--rdt-blue);
}

/* The kind of the error, a chip */
.rdt-kind {
  height: 24px;
  padding: 0 9px;
  border-radius: 6px;
  background: var(--rdt-raised);
  color: var(--rdt-text-muted);
  font: 600 12px/24px var(--rdt-font);
  white-space: nowrap;
}

.rdt-kind[data-blocking] {
  background: var(--rdt-error-bg);
  color: var(--rdt-error-text);
}

.rdt-pager-text {
  color: var(--rdt-text-muted);
  font-size: 12.5px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.rdt-divider {
  width: 1px;
  height: 20px;
  background: var(--rdt-border);
}

.rdt-popup-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.rdt-error-message {
  margin: 0;
  color: var(--rdt-error-text);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.rdt-error-context {
  margin: -8px 0 2px;
  color: var(--rdt-text-muted);
  font-size: 13.5px;
}

.rdt-error-rest {
  margin: 0;
  max-height: 160px;
  overflow: auto;
  color: var(--rdt-text-muted);
  font: 12.5px/1.6 var(--rdt-font-mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* The code frame */
.rdt-code-lines {
  overflow-x: auto;
  padding: 4px 0;
  font-family: var(--rdt-font-mono);
  font-size: 12.5px;
}

.rdt-code-line {
  display: flex;
  gap: 16px;
  min-width: max-content;
  padding: 0 14px;
  line-height: 25px;
  white-space: pre;
}

.rdt-code-line[data-marked] {
  background: var(--rdt-error-bg);
}

.rdt-code-caret {
  line-height: 16px;
  color: var(--rdt-error-text);
}

.rdt-code-number {
  flex: none;
  width: 28px;
  color: var(--rdt-text-muted);
  text-align: right;
  user-select: none;
}

/* The call stack */
.rdt-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rdt-stack-header {
  display: flex;
  align-items: center;
  height: 32px;
}

.rdt-stack-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
}

.rdt-frame {
  display: flex;
  gap: 12px;
  align-items: baseline;
  padding: 3px 6px;
  margin: 0 -6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font: 12.5px/1.6 var(--rdt-font-mono);
  text-align: left;
}

.rdt-frame:hover {
  background: var(--rdt-raised);
}

.rdt-frame[data-framework] {
  opacity: 0.6;
}

.rdt-frame-name {
  flex: none;
  color: var(--rdt-text);
}

.rdt-frame-file {
  min-width: 0;
  color: var(--rdt-text-muted);
  overflow-wrap: anywhere;
}

.rdt-disclosure > summary {
  width: max-content;
  padding: 4px 0;
  color: var(--rdt-link);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.rdt-disclosure .rdt-pre {
  margin-top: 6px;
  border-radius: 9px;
  background: var(--rdt-surface);
  color: var(--rdt-text-muted);
}

.rdt-popup-footer {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid var(--rdt-border);
  background: var(--rdt-surface);
}

@keyframes rdt-spin {
  to {
    transform: rotate(-360deg);
  }
}

@keyframes rdt-popup-in {
  from {
    opacity: 0;
    transform: scale(0.97);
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

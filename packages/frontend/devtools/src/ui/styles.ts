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

.rdt-error-head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.rdt-error-head-text {
  flex: 1;
  min-width: 0;
}

.rdt-error-head-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.rdt-error-context {
  margin: 6px 0 2px;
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

/* The button "On hover": seen under the pointer, with the focus, or with errors */
.rdt-fab[data-visibility='hover']:not([data-state='errors']):not(:hover):not(:focus-visible):not([data-dragging]) {
  opacity: 0;
}

.rdt-fab[data-visibility='hover'] {
  transition:
    opacity 0.2s,
    transform 0.2s var(--rdt-ease),
    background 0.2s,
    width 0.2s var(--rdt-ease);
}

/* The panel, docked at the bottom or at the top of the page */
.rdt-panel {
  position: fixed;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  background: var(--rdt-bg);
  color: var(--rdt-text);
  box-shadow: 0 -8px 28px rgba(6, 20, 48, 0.18);
  pointer-events: auto;
  animation: rdt-panel-in 0.2s var(--rdt-ease);
}

.rdt-panel[data-position='bottom'] {
  bottom: 0;
  border-top: 1px solid var(--rdt-border);
}

.rdt-panel[data-position='top'] {
  top: 0;
  border-bottom: 1px solid var(--rdt-border);
  box-shadow: 0 8px 28px rgba(6, 20, 48, 0.18);
}

/* The edge that changes the height: on the side of the page */
.rdt-panel-edge {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  height: 12px;
  cursor: ns-resize;
  touch-action: none;
}

.rdt-panel[data-position='bottom'] > .rdt-panel-edge {
  top: -6px;
}

.rdt-panel[data-position='top'] > .rdt-panel-edge {
  bottom: -6px;
}

.rdt-panel-grip {
  width: 44px;
  height: 5px;
  border-radius: 3px;
  background: var(--rdt-border);
  transition: background 0.15s;
}

.rdt-panel-edge:hover .rdt-panel-grip,
.rdt-panel-edge:focus-visible .rdt-panel-grip,
.rdt-panel[data-dragging] .rdt-panel-grip {
  background: var(--rdt-blue);
}

.rdt-panel[data-dragging] {
  animation: none;
  user-select: none;
}

.rdt-panel-header {
  flex: none;
  display: flex;
  align-items: center;
  height: 44px;
  padding: 0 8px 0 16px;
  border-bottom: 1px solid var(--rdt-border);
}

.rdt-panel-logo {
  display: block;
  flex: none;
  width: 18px;
  height: 20px;
  margin-right: 12px;
  color: var(--rdt-blue);
}

.rdt-tabs {
  display: flex;
  align-self: stretch;
}

.rdt-tab {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 100%;
  padding: 0 13px;
  border: 0;
  background: transparent;
  color: var(--rdt-text-muted);
  font: 500 13px var(--rdt-font);
}

.rdt-tab[aria-selected='true'] {
  color: var(--rdt-text);
  box-shadow: inset 0 -2px 0 var(--rdt-blue);
}

.rdt-tab:hover {
  color: var(--rdt-text);
}

.rdt-tab:focus-visible {
  outline-offset: -2px;
}

.rdt-panel-version {
  margin-right: 12px;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
  white-space: nowrap;
}

.rdt-icon-button[aria-pressed='true'] {
  background: var(--rdt-raised);
  color: var(--rdt-text);
}

.rdt-panel-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

/* A tab with nothing to show */
.rdt-empty {
  display: grid;
  place-content: center;
  gap: 4px;
  height: 100%;
  padding: 20px;
  text-align: center;
}

.rdt-empty-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

/* The Errors tab: the list at the left, the selected error at the right */
.rdt-errors {
  display: grid;
  grid-template-columns: minmax(220px, 300px) minmax(0, 1fr);
  height: 100%;
}

.rdt-error-list {
  margin: 0;
  padding: 12px 10px;
  overflow: auto;
  list-style: none;
  border-right: 1px solid var(--rdt-border);
}

.rdt-error-item {
  display: block;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  font: 500 13px/1.4 var(--rdt-font);
}

.rdt-error-item:hover {
  background: var(--rdt-surface);
}

.rdt-error-item[aria-pressed='true'] {
  background: var(--rdt-active);
}

.rdt-error-item-title {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-error-item-meta {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--rdt-text-muted);
  font-size: 12px;
  font-weight: 400;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-error-item-count {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 9px;
  background: var(--rdt-error-bg);
  color: var(--rdt-error-text);
  font-weight: 600;
}

.rdt-error-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 14px 20px;
  overflow: auto;
}

/* The detail scrolls as a whole: its parts keep their height, or the code
   frame, which hides its overflow, would be cut */
.rdt-error-detail > * {
  flex-shrink: 0;
}

.rdt-error-detail .rdt-error-message {
  font-size: 16px;
}

.rdt-error-detail .rdt-error-context {
  margin-top: 4px;
  font-size: 12.5px;
}

/* The Route tab: the tree, the matched branch, the selected route */
.rdt-route {
  /* The width the person chose, never more than the tab leaves to the branch */
  --rdt-tree-column: max(200px, min(var(--rdt-tree-width, 340px), calc(100% - 320px)));
  position: relative;
  display: grid;
  grid-template-columns: var(--rdt-tree-column) minmax(0, 1fr);
  height: 100%;
}

.rdt-route[data-details] {
  /* The details of a route take 380 pixels more, before the branch */
  --rdt-tree-column: max(200px, min(var(--rdt-tree-width, 340px), calc(100% - 700px)));
  grid-template-columns: var(--rdt-tree-column) minmax(0, 1fr) minmax(280px, 380px);
}

/* The edge between the tree and the branch, over the border of the tree */
.rdt-route-edge {
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(var(--rdt-tree-column) - 4px);
  z-index: 1;
  width: 8px;
  cursor: ew-resize;
  touch-action: none;
}

.rdt-route-edge::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 3px;
  width: 2px;
  background: transparent;
  transition: background 0.15s;
}

.rdt-route-edge:hover::after,
.rdt-route-edge:focus-visible::after,
.rdt-route[data-dragging] > .rdt-route-edge::after {
  background: var(--rdt-blue);
}

.rdt-route-edge:focus-visible {
  outline: none;
}

.rdt-route[data-dragging] {
  user-select: none;
}

.rdt-route-side {
  min-width: 0;
  padding: 12px 6px 12px 10px;
  overflow: auto;
  border-right: 1px solid var(--rdt-border);
}

.rdt-route-test {
  width: 100%;
  height: 32px;
  margin: 0 0 8px;
  padding: 0 10px;
  border: 1px solid var(--rdt-border);
  border-radius: 8px;
  background: var(--rdt-surface);
  color: var(--rdt-text);
  font: 400 12.5px var(--rdt-font-mono);
  pointer-events: auto;
}

.rdt-route-test::placeholder {
  color: var(--rdt-text-muted);
}

.rdt-route-test-result {
  margin: -2px 4px 10px;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
}

.rdt-route-test-result code,
.rdt-route-error code {
  color: var(--rdt-text);
  font-family: var(--rdt-font-mono);
  font-size: 12px;
}

.rdt-route-tree {
  margin: 0;
  padding: 0;
  list-style: none;
}

.rdt-route-row {
  display: flex;
  align-items: center;
}

.rdt-route-name {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 28px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--rdt-text-muted);
  text-align: left;
  font: 400 12.5px var(--rdt-font-mono);
}

button.rdt-route-name {
  color: var(--rdt-text);
}

button.rdt-route-name:hover {
  background: var(--rdt-surface);
}

button.rdt-route-name[aria-pressed='true'] {
  background: var(--rdt-active);
}

.rdt-route-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.rdt-route-dot[data-matched] {
  background: var(--rdt-link);
}

/* The branch of the URL in the field: a ring */
.rdt-route-dot[data-tested] {
  box-shadow: 0 0 0 1.5px var(--rdt-tk-keyword);
}

.rdt-route-id {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-route-path {
  flex: none;
  color: var(--rdt-text-muted);
  font-size: 11.5px;
}

.rdt-route-go {
  flex: none;
  width: 28px;
  height: 28px;
  color: var(--rdt-link);
}

.rdt-branch {
  min-width: 0;
  padding: 12px 18px;
  overflow: auto;
}

.rdt-branch-path,
.rdt-route-details-title {
  margin: 0;
  overflow: hidden;
  font: 500 13px var(--rdt-font-mono);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-branch-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rdt-branch-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 11px 14px;
  border: 1px solid var(--rdt-border);
  border-radius: 9px;
  background: var(--rdt-surface);
  text-align: left;
  font: 400 13px var(--rdt-font);
}

.rdt-branch-item:hover {
  border-color: var(--rdt-text-muted);
}

.rdt-branch-item[aria-pressed='true'] {
  border-color: var(--rdt-link);
}

.rdt-branch-item[data-outcome='error'] .rdt-branch-summary {
  color: var(--rdt-error-text);
}

.rdt-branch-text {
  flex: 1;
  min-width: 0;
}

.rdt-branch-id {
  display: block;
  overflow: hidden;
  font: 13px var(--rdt-font-mono);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-branch-summary {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--rdt-text-muted);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-route-place {
  flex: none;
  color: var(--rdt-text-muted);
  font: 11.5px var(--rdt-font-mono);
  white-space: nowrap;
}

.rdt-route-place[data-place='server'] {
  color: var(--rdt-tk-keyword);
}

.rdt-route-place[data-place='browser'] {
  color: var(--rdt-tk-string);
}

.rdt-route-place[data-place='prefetch'] {
  color: var(--rdt-tk-number);
}

.rdt-branch-duration {
  flex: none;
  width: 56px;
  font: 12.5px var(--rdt-font-mono);
  text-align: right;
}

.rdt-branch-visit {
  margin: 12px 0 0;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
}

.rdt-route-details {
  min-width: 0;
  padding: 12px 10px 12px 18px;
  overflow: auto;
  border-left: 1px solid var(--rdt-border);
}

.rdt-route-details-line {
  margin: 0 0 12px;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
}

/* The data viewer: text, one level at a time */
.rdt-data {
  font: 12.5px/1.65 var(--rdt-font-mono);
}

.rdt-data-children {
  margin: 0;
  padding: 0;
  list-style: none;
}

.rdt-data-children .rdt-data-children {
  padding-left: 16px;
}

.rdt-data-toggle,
.rdt-data-leaf {
  display: block;
  width: 100%;
  padding: 0 0 0 14px;
  border: 0;
  background: transparent;
  text-align: left;
  font: inherit;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.rdt-data-toggle {
  position: relative;
}

.rdt-data-toggle::before {
  content: '';
  position: absolute;
  top: 0.62em;
  left: 2px;
  border: 4px solid transparent;
  border-left-color: var(--rdt-text-muted);
  border-right-width: 0;
  transition: transform 120ms var(--rdt-ease);
}

.rdt-data-toggle[aria-expanded='true']::before {
  transform: rotate(90deg);
}

.rdt-data-toggle:hover {
  background: var(--rdt-surface);
}

.rdt-data-key {
  color: var(--rdt-tk-property);
}

.rdt-data-value[data-kind='string'] {
  color: var(--rdt-tk-string);
}

.rdt-data-value[data-kind='number'] {
  color: var(--rdt-tk-number);
}

.rdt-data-value[data-kind='literal'] {
  color: var(--rdt-tk-keyword);
}

.rdt-data-note,
.rdt-data-empty,
.rdt-data-none {
  color: var(--rdt-text-muted);
  font-style: italic;
}

.rdt-data-empty {
  padding-left: 30px;
}

.rdt-data-none {
  margin: 0;
  font: 12.5px var(--rdt-font);
}

.rdt-data-more {
  margin: 2px 0 2px 14px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--rdt-link);
  font: 12px var(--rdt-font);
}

.rdt-data-more:hover {
  text-decoration: underline;
}

/* The preferences */
.rdt-preferences {
  padding: 12px 20px;
}

/* The count of the SEO tab: amber, never red, never on the button */
.rdt-badge.rdt-badge-warning {
  background: var(--rdt-tk-number);
  color: var(--rdt-bg);
}

/* The SEO tab (ticket 14) */
.rdt-seo {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 440px);
  height: 100%;
}

.rdt-seo-empty {
  margin: 0;
  padding: 16px 20px;
}

.rdt-seo-main {
  min-width: 0;
  padding: 12px 20px;
  overflow: auto;
}

.rdt-seo-title {
  margin: 0;
  overflow: hidden;
  font: 600 13px var(--rdt-font);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-seo-warnings {
  color: var(--rdt-tk-number);
  font-size: 13px;
  font-weight: 500;
}

.rdt-seo-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
}

.rdt-seo-table th,
.rdt-seo-table td {
  padding: 8px 12px 8px 0;
  border-bottom: 1px solid var(--rdt-border);
  text-align: left;
  vertical-align: top;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.rdt-seo-table thead th {
  height: 28px;
  padding-top: 0;
  padding-bottom: 0;
  color: var(--rdt-text-muted);
  font-size: 12px;
  font-weight: 400;
  vertical-align: middle;
}

.rdt-seo-table thead th:nth-child(1) {
  width: 22%;
}

.rdt-seo-table thead th:nth-child(2) {
  width: 50%;
}

.rdt-seo-table tbody th {
  font: 400 12.5px var(--rdt-font-mono);
}

.rdt-seo-value {
  display: block;
}

.rdt-seo-missing,
.rdt-seo-head {
  display: block;
  color: var(--rdt-tk-number);
}

.rdt-seo-table tr[data-missing='note'] .rdt-seo-missing {
  color: var(--rdt-text-muted);
}

.rdt-seo-head {
  margin-top: 2px;
  font-size: 12px;
}

.rdt-seo-hidden {
  display: block;
  margin-top: 2px;
  color: var(--rdt-text-muted);
  font-size: 12px;
  text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, var(--rdt-text-muted) 60%, transparent);
}

.rdt-seo-by {
  color: var(--rdt-text-muted);
  font: 400 12.5px var(--rdt-font-mono);
}

.rdt-seo-table td.rdt-seo-by {
  overflow-wrap: normal;
}

.rdt-seo-route,
.rdt-seo-origin {
  display: block;
}

.rdt-seo-route {
  color: var(--rdt-text);
}

.rdt-seo-extra {
  margin-top: 14px;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
}

.rdt-seo-extra h4,
.rdt-seo-previews h4 {
  margin: 0 0 8px;
  color: var(--rdt-text);
  font: 600 13px var(--rdt-font);
}

.rdt-seo-extra ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.rdt-seo-extra li {
  padding: 2px 0;
  overflow-wrap: anywhere;
}

.rdt-seo-extra code {
  color: var(--rdt-text);
  font: 400 12px var(--rdt-font-mono);
}

.rdt-seo-stale {
  color: var(--rdt-tk-number);
}

.rdt-seo-previews {
  min-width: 0;
  padding: 12px 20px;
  overflow: auto;
  border-left: 1px solid var(--rdt-border);
}

.rdt-seo-previews h4 {
  display: flex;
  align-items: center;
  height: 32px;
  margin-bottom: 8px;
}

/* A search result, in the colors of the theme, as the shared link */
.rdt-seo-search {
  margin-bottom: 18px;
  padding: 14px 16px;
  border: 1px solid var(--rdt-border);
  border-radius: 10px;
  background: var(--rdt-surface);
  color: var(--rdt-text);
  font-family: var(--rdt-font);
}

.rdt-seo-search-address {
  overflow: hidden;
  color: var(--rdt-text-muted);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-seo-search-title {
  margin: 4px 0 3px;
  overflow: hidden;
  color: var(--rdt-link);
  font-size: 18px;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-seo-search-text {
  display: -webkit-box;
  overflow: hidden;
  color: var(--rdt-text-muted);
  font-size: 13px;
  line-height: 1.5;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.rdt-seo-card {
  display: flex;
  overflow: hidden;
  border: 1px solid var(--rdt-border);
  border-radius: 10px;
  background: var(--rdt-surface);
}

.rdt-seo-card-image {
  flex: none;
  width: 104px;
  min-height: 104px;
  object-fit: cover;
}

.rdt-seo-card-image[data-empty] {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--rdt-raised);
  color: var(--rdt-tk-number);
  font-size: 12px;
  text-align: center;
}

.rdt-seo-card-text {
  min-width: 0;
  padding: 12px 14px;
}

.rdt-seo-card-title {
  overflow: hidden;
  font: 600 13px var(--rdt-font);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-seo-card-description {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.rdt-seo-card-host {
  margin-top: 6px;
  color: var(--rdt-text-muted);
  font-size: 12px;
}

/* The Timeline tab (ticket 13) */
.rdt-timeline {
  display: grid;
  grid-template-columns: minmax(220px, 270px) minmax(0, 1fr);
  height: 100%;
}

.rdt-timeline-side {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--rdt-border);
}

.rdt-timeline-tools {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 8px 10px 0;
}

.rdt-timeline-status {
  margin-left: 6px;
  color: var(--rdt-text-muted);
  font-size: 12px;
}

.rdt-timeline-empty {
  margin: 0;
  padding: 12px 20px;
}

.rdt-timeline-list {
  flex: 1;
  margin: 0;
  padding: 6px 10px 12px;
  overflow: auto;
  list-style: none;
}

.rdt-timeline-item {
  display: block;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  font: 400 12px/1.4 var(--rdt-font);
}

.rdt-timeline-item:hover {
  background: var(--rdt-surface);
}

.rdt-timeline-item[aria-pressed='true'] {
  background: var(--rdt-active);
}

.rdt-timeline-item-path {
  display: block;
  overflow: hidden;
  font: 400 12.5px var(--rdt-font-mono);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-timeline-item[data-kind='prefetch'] .rdt-timeline-item-path {
  color: var(--rdt-text-muted);
}

.rdt-timeline-item-meta {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--rdt-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-timeline-detail {
  min-width: 0;
  padding: 12px 20px;
  overflow: auto;
}

.rdt-timeline-title {
  margin: 0;
  overflow: hidden;
  font: 600 13px var(--rdt-font);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-timeline-bars {
  margin: 0;
  padding: 0;
  list-style: none;
}

.rdt-timeline-row {
  display: grid;
  grid-template-columns: minmax(120px, 250px) minmax(0, 1fr);
  align-items: center;
  min-height: 36px;
  border-bottom: 1px solid var(--rdt-border);
}

.rdt-timeline-label {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding-right: 12px;
  overflow: hidden;
  font: 400 12.5px var(--rdt-font-mono);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rdt-timeline-label-method {
  flex: none;
}

.rdt-timeline-label-text {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* The ellipsis at the start: the text runs right to left, its content left to right */
.rdt-timeline-label-text[data-cut='start'] {
  direction: rtl;
  text-align: left;
}

.rdt-timeline-label-text[data-cut='start'] > span {
  direction: ltr;
  unicode-bidi: isolate;
}

.rdt-timeline-label-button {
  height: 28px;
  margin-left: -6px;
  padding-left: 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--rdt-link);
  text-align: left;
}

.rdt-timeline-label-button:hover {
  background: var(--rdt-surface);
}

.rdt-timeline-label-button svg {
  flex: none;
  width: 14px;
  height: 14px;
}

.rdt-timeline-track {
  position: relative;
  height: 18px;
}

.rdt-timeline-bar {
  position: absolute;
  left: var(--rdt-bar-left);
  width: var(--rdt-bar-width);
  height: 18px;
  border-radius: 4px;
  background: var(--rdt-bar-color, var(--rdt-text-muted));
}

/* A loader of the server: its place inside the request is not known */
.rdt-timeline-bar[data-inexact] {
  background: repeating-linear-gradient(
    135deg,
    var(--rdt-bar-color) 0 6px,
    color-mix(in srgb, var(--rdt-bar-color) 70%, transparent) 6px 12px
  );
}

.rdt-timeline-bar-note {
  position: absolute;
  left: calc(var(--rdt-bar-left) + var(--rdt-bar-width) + 1%);
  color: var(--rdt-text-muted);
  font: 400 12px/18px var(--rdt-font-mono);
  white-space: nowrap;
}

.rdt-timeline-row[data-kind='request'] {
  --rdt-bar-color: var(--rdt-blue);
}

.rdt-timeline-row[data-kind='server'] {
  --rdt-bar-color: var(--rdt-tk-keyword);
}

.rdt-timeline-row[data-kind='browser'] {
  --rdt-bar-color: var(--rdt-tk-string);
}

.rdt-timeline-row[data-kind='render'] {
  /* Teal, as everything that runs in the browser */
  --rdt-bar-color: var(--rdt-tk-string);
}

.rdt-timeline-row[data-kind='modules'] {
  --rdt-bar-color: var(--rdt-text-muted);
}

.rdt-timeline-note,
.rdt-timeline-summary {
  margin: 12px 0 0;
  color: var(--rdt-text-muted);
  font-size: 12.5px;
}

.rdt-timeline-note code {
  color: var(--rdt-text);
  font: 400 12px var(--rdt-font-mono);
  word-break: break-all;
}

.rdt-timeline-response {
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid var(--rdt-border);
  border-radius: 8px;
  background: var(--rdt-surface);
}

.rdt-timeline-response-line {
  margin: 0 0 8px;
  font-size: 12.5px;
}

.rdt-timeline-headers {
  margin-bottom: 8px;
  font-size: 12.5px;
}

.rdt-timeline-headers summary {
  color: var(--rdt-link);
  cursor: pointer;
}

.rdt-timeline-headers dl {
  margin: 6px 0 0;
  font: 400 12px var(--rdt-font-mono);
}

.rdt-timeline-headers dl > div {
  display: grid;
  grid-template-columns: minmax(120px, 220px) minmax(0, 1fr);
  gap: 12px;
  padding: 2px 0;
}

.rdt-timeline-headers dt {
  color: var(--rdt-text-muted);
}

.rdt-timeline-headers dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.rdt-tab-header {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  margin-bottom: 8px;
}

.rdt-tab-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

.rdt-preferences-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
  column-gap: 48px;
}

.rdt-preference {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  min-height: 58px;
  padding: 8px 0;
  border-bottom: 1px solid var(--rdt-border);
}

.rdt-preference-text {
  flex: 1;
  min-width: 160px;
}

.rdt-preference-title {
  font-size: 13px;
  font-weight: 500;
}

.rdt-preference .rdt-muted {
  margin-top: 2px;
}

/* A choice among a few: pressed buttons side by side */
.rdt-segmented {
  display: flex;
  flex-wrap: wrap;
  padding: 3px;
  border-radius: 9px;
  background: var(--rdt-raised);
}

.rdt-segmented > button {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--rdt-text-muted);
  font: 500 12.5px var(--rdt-font);
  white-space: nowrap;
}

.rdt-segmented > button:hover {
  color: var(--rdt-text);
}

.rdt-segmented > button[aria-pressed='true'] {
  background: var(--rdt-active);
  color: var(--rdt-text);
}

.rdt-shortcut {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.rdt-shortcut-button {
  font-family: var(--rdt-font-mono);
}

.rdt-shortcut-button[aria-pressed='true'] {
  border-color: var(--rdt-blue);
  color: var(--rdt-link);
}

.rdt-shortcut-hint {
  flex-basis: 100%;
  margin: 2px 0 0;
  color: var(--rdt-error-text);
  font-size: 12px;
  text-align: right;
}

@keyframes rdt-panel-in {
  from {
    opacity: 0;
  }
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

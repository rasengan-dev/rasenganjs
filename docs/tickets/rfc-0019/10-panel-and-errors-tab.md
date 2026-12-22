# 10: The panel, the Errors tab and the preferences

|            |                                   |
| ---------- | --------------------------------- |
| Depends on | 07                                |
| Where      | `packages/frontend/devtools/src/` |
| RFC-0019   | Section 5, section 6              |

## Context

The panel is docked at the bottom of the page. Its first tab is the one that gives back a closed error.

## Read before starting

- Sections 5 and 6.

## To do

- The panel: docked at the bottom, height changed by dragging or with the keyboard and kept, tabs, and a close button.
- A click on the button opens it on Errors when there are errors, on the last tab otherwise.
- The Errors tab: the list with source, file and number of occurrences; the details of the selected one; "Open file",
  "Show over the page", and "Clear" for `runtime` and `hydration` errors.
- "Open in panel" in the popup, which closes it and selects the error.
- Preferences: theme, position, and hiding the button, for this tab or always. Hiding it always asks for a shortcut
  first. There is no shortcut by default.
- The shortcut does nothing while the person types in a field.
- Follow the design of the devtools (the boards "A. Dock", "B. Popover" and "C. Side inspector" of the design canvas),
  with the colors of `styles.ts`. Code and data (the details of an error, and later the data of the loaders) are
  colored with `Code` and `CodeBlock` of `components.tsx`, which use `ui/highlight.ts`, as the popup does.

## Out of scope

- The Route tab: ticket 11.

## Finished when

- Popup, close, button, Errors tab, "Show over the page": the whole path works with the mouse and with the keyboard.
- A hidden button comes back with the shortcut, or in a new tab when it was hidden for this one.

## Documentation to update

- `packages/frontend/devtools/README.md`.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The design is the board "A. Dock"**, as drawn in the board "Error popup" of the design canvas: a panel docked at
  the side of the page, the tabs in its header with the version of `rasengan`, a button for the preferences and a
  close button. The boards "B. Popover" and "C. Side inspector" are not used.
- **Hiding the button merges the design and the proposal**, as decided on 2026-12-22: Show, On hover, Hide in this
  tab, Hide always. "On hover" comes from the design and is not in section 6 of RFC-0019: the button shows under the
  pointer, with the focus, and when there are errors. "Hide always" records a shortcut first, then hides the button.
  Removing the shortcut brings the button back, and a preference "hidden" without a shortcut reads as "show".
- **No shortcut by default**, as in the proposal: the design showed "Ctrl + .". A shortcut needs Ctrl, Alt or Cmd,
  or a function key: a key alone would take a letter from the fields of the page.
- **Two preferences of the design are added**, as decided: "Panel position" (bottom or top) and "Reopen on load" (on
  by default, as in the design). "Outline the selected route" waits for the Route tab (ticket 11) and the experiment of
  ticket 15. "Detach into a window" is not done.
- **The button hides while the panel is open**, as in the design.
- **The panel takes the focus when the person opens it**, on its tab, after the popup gives its own back. Opened again
  on load, it leaves the focus in the page. Closed, it gives the focus back where it was, or to the button.
- **What the popup and the panel show of an error is shared** (`ErrorView.tsx`). The panel puts the actions next to
  the message, the popup in its footer. The popup gains "Open in panel", and its close button says "Close, keep in the
  panel".
- **"Show over the page" opens the popup on any error**, blocking or not: it then pages through every error.
- **"Try again"** is in the Errors tab too, for a loader error.
- **The frames resolved through a source map are cached** (`resolveFrame()`), by raw frame: the popup, the list and the
  stack ask for the same ones.
- **The preferences are a pressed button in the header**, not a tab: the tablist has Errors alone until ticket 11.

Checks:

- Tests: `panel.test.tsx` (the panel from the button, the empty state, the arrow keys in the list, "Show over the page",
  "Clear", "Open in panel", `Escape` and the focus, the height with the keyboard, reopen on load; the theme and the
  side, "Hide always" and the shortcut, `Escape` while recording, the shortcut in a field, "Hide in this tab" and a new
  tab, "On hover", removing the shortcut, a hidden button without a shortcut). 71 tests of the devtools pass.
- In `rasengan-router-demo`: `/trials/loader` and an error from a timer; "Open in panel" from the popup selects the
  loader error. In the dark theme, the preferences match the design. "Hide always" records `Ctrl + Shift + K`, the
  button hides, the shortcut closes and opens the panel. Dragging the edge gives 580 pixels, kept. "Top" docks the panel
  at the top; after a reload it opens again there, on the preferences, at 580 pixels, without taking the focus.

## Commit

`feat(devtools): add the panel, the errors tab and the preferences`

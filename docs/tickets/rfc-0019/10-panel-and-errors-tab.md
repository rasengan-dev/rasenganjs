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

## Commit

`feat(devtools): add the panel, the errors tab and the preferences`

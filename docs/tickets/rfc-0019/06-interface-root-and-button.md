# 06: The interface root and the floating button

|            |                                           |
| ---------- | ----------------------------------------- |
| Depends on | 03                                        |
| Where      | `packages/frontend/devtools/src/`         |
| RFC-0019   | Section 6 (button), section 9 (interface) |

## Context

The first thing to see: a Shadow DOM root of our own, and the button.

## Read before starting

- Sections 6 and 9.
- The current button in `ErrorOverlay.tsx` (`rasengan-error-fab`).

## To do

- `mountDevtools(bridge)`: an element at the end of `<body>`, a Shadow DOM, a React root of its own with an
  `identifierPrefix`, and an error boundary that writes to the console.
- The styles, colors (light and dark) and basic components shared by the next tickets, inside the Shadow DOM.
- The button with the Rasengan.js logo: at rest, loading (a navigation or an update runs), errors (red, with the
  count). It can be dragged to another corner.
- Preferences in `localStorage` (position, theme), read with care: a blocked or broken storage gives the defaults.
- Keyboard access, a label for screen readers that says the count, and `prefers-reduced-motion`.

## Out of scope

- What the button opens: tickets 07 and 10.
- Hiding the button and the shortcut: ticket 10.

## Finished when

- The button is there in `rasengan-router-demo` in the three rendering modes, and on the error page of the server.
- A global style of the application (`* { all: unset }`, `button { display: none }`) does not change it.
- It stays in place after a navigation and after an update.

## Documentation to update

- `packages/frontend/devtools/README.md`.

## Commit

`feat(devtools): add the interface root and the floating button`

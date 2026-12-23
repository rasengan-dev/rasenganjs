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

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **"An update runs" means a revalidation of the router**, such as the one the bridge starts when a file of the
  server changes. The bridge does not give the hot module context to the devtools, and an update of Vite in the
  browser lasts a few milliseconds: the logo would only flicker. The button turns when `router.state.navigation` or
  `router.state.revalidation` is not idle.
- **The button sits in the bottom right corner by default**, not in the bottom left where the current overlay puts
  its own button. Ticket 07 removes that one and can move the default.
- **The button also moves with the arrow keys**, for people who cannot drag it.
- **The host element is styled in its `style` attribute, with `!important`**, from `all: initial`: a rule of the
  application, `!important` included, cannot hide or move it. Inside, the base rules use `:where()`, so that the
  classes of each component win over them.
- **The pointer is captured on the press**, not once the drag starts: a quick move leaves the button before the
  first `pointermove`.
- **The element goes back to `<body>`** when the application replaces its content, or `<body>` itself
  (`MutationObserver`).
- **The interface has its own `onUncaughtError`**: the default, `reportError()`, would make the bridge record a
  failure of the devtools as an error of the application.

Checks, in `rasengan-router-demo`:

- Server rendering: the button is there, turns during a navigation to `/squad`, stays after it, and turns red with
  the count after two errors thrown from a timer (label "Rasengan.js devtools, 2 errors").
- The error page of the server (`main.tsx` made to throw on the server, then put back): the button is there, red.
- Single-page application (`ssr: false`): the button is there, `bridge.app.mode` is `single-page`.
- Static: with `prerender: true`, the development server renders on the server as before, and `bridge.app.mode` is
  `server`. A static build is a production build, without devtools.
- A style `* { all: unset !important } button { display: none !important } rasengan-devtools { display: none
!important }` added to the page changes nothing: the button keeps its place, its size and its colors.
- Dragged to the top left, the button stays there after a reload. The arrow keys move it while it has the focus.

## Commit

`feat(devtools): add the interface root and the floating button`

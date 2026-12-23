# 07: The error popup replaces the overlay

|            |                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Depends on | 04, 05, 06                                                                                                                    |
| Where      | `packages/frontend/devtools/src/`, `packages/frontend/rasengan/src/error-overlay/`, `packages/frontend/rasengan/src/entries/` |
| RFC-0019   | Section 7, section 9, [Decision 0032]                                                                                         |

## Context

A blocking error opens a popup over the page. Once closed, the button keeps the count. The overlay of `rasengan` can
then go.

## Read before starting

- [Decision 0032].
- `error-overlay/ErrorOverlay.tsx` and `stack-utils.ts`: the code frame and the stack.
- `entries/tree-position.tsx` and `hydrate-document.test.tsx`.

## To do

- The popup: the kind of error, its message, the code frame with the line marked, the stack with the frames of the
  framework folded, and "1 of 2" with previous and next.
- A thrown `Response` has no stack of its own: `toError()` makes an `Error` in the router (seen in ticket 01). Show its
  status, its data and the file of its route instead of a code frame of the framework.
- Actions: "Open file" (`/__open-in-editor`), "Try again" for a loader error, and "Copy for an agent", which copies
  the error, the file, the code frame and the route as text.
- It opens for a new blocking error, stays closed for one the person already closed, and closes when the last blocking
  error leaves.
- Until the panel exists (ticket 10), a click on the button shows the popup again.
- A modal dialog: focus kept inside and given back, `Escape` closes it.
- Move `stack-utils.ts` to the devtools. Delete `ErrorOverlay`, `ErrorOverlayProvider`, `error-overlay.css` and the
  script that copies it. Keep `ErrorBoundaryFallback`.
- **In the same commit**, go back to one child in `TemplateLayout` and in `render.tsx`.

## Out of scope

- The list of errors: ticket 10.

## Finished when

- Each row of the table of section 7 behaves as written in `rasengan-router-demo`.
- The popup shows when the application did not start.
- `useId()` gives the same identifiers on the server and in the browser, and hydration reports nothing.
- No file of `rasengan` refers to the old overlay.

## Documentation to update

- `docs/architecture.md` and `docs/code-tour.md`: the overlay is gone, and the note on the two children too.
- `CHANGELOG.md` of `rasengan` and `@rasenganjs/devtools`.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The code frame follows the source map of the module.** A stack of the browser gives places in the module Vite
  served, after its transforms: the old overlay marked the wrong line. The devtools read the source map Vite inlines in
  the module, then the source with `?raw`. A frame of the server is not mapped again.
- **The response a loader threw is read from `router.state.errors`**, under the route of the error boundary, not from
  the bridge: the contract of the bridge does not change. The popup shows the file of that route.
- **"Try again" calls `router.revalidate()` from the devtools**, for the route of the error boundary and the routes
  below it, as `retryLoaders()` of the bridge does: the contract does not give `retryLoaders()`.
- **A click on the button opens the popup on every error when none is blocking**, until the panel lists them
  (ticket 10). With blocking errors, it shows the blocking ones.
- **A modal `<dialog>`** (`showModal()`): the browser keeps the focus inside and makes the page inert. The devtools
  give the focus back themselves, inside Shadow DOMs too.
- **Vite writes paths from the root of the project in its messages** (`src/components/Stamp.tsx:18:24`): the stack
  reader takes them, so a build error has "Open file".
- **The button and the popup follow the design of the devtools** (the design canvas of RFC-0019: "Floating button
  states" and "Error popup"). The dark theme takes its colors, the light theme the colors of its pages. The button is
  48 pixels, its logo turns the other way, its count is dark with a white ring, and it sits in the bottom left corner
  by default, as in the design. A load that lasts 300 milliseconds widens it into a dark pill that names the path it
  goes to. The popup has the kind of the error as a chip in its header, the first line of the message as a title,
  one sentence on where it happened, the code, the call stack ("Show framework frames"), and a footer with the
  actions, "Open file" the primary one. The sentence of the design in that footer ("Closes by itself once fixed")
  is left out.
- **The code is colored** by `ui/highlight.ts`, a small tokenizer for JavaScript, TypeScript, JSX and JSON, without
  a dependency. The code frame and the data of a thrown `Response` use it; the panel (ticket 10) will use it for the
  data of the loaders, through `Code` and `CodeBlock` of `components.tsx`.
- **The fonts are those of the system**, Geist first when the person has it installed: the devtools load nothing from
  outside the development server.
- **Not done from the design**: the warning state of the button (no warnings yet), the button "tucked away" at the
  edge of the page, and "Open in panel" (the panel is ticket 10).

To follow up:

- **The stack of a loader error that comes from the server is wrong**: it gives
  `[kind].page.tsx:5:1` for a `throw` on line 11. It already arrives this way in the bridge, so the stack is probably
  mapped twice on the server (the module runner maps it, then `ssrFixStacktrace()`). The popup then marks a wrong
  line. A navigation in the browser gives the right one.
- **A component that throws while the server renders it is a `loader` error** when the page comes from the server: it
  reaches the browser as a route error, without `errorInfo` (ticket 04). Reached by a navigation, it is a `render`
  error.
- **A `startup` error has the stack of the bridge**, which made it: one frame of the framework, nothing more.

Checks, in `rasengan-router-demo`:

- `/trials/loader` from the server: the popup opens on "Loader error", route `trials/[kind]`. "Try again" asks
  `/trials/loader.data?_routes=trials%2F%5Bkind%5D` and the count goes to 2.
- `/trials/render` reached by a navigation: "Render error", the code frame marks line 34, the `throw`. `Escape`
  closes it, the button keeps the count.
- An error thrown from a timer: no popup, the count goes up.
- `/trials/nothing` (`notFound()`): no popup, no error, one `not-found` event, the not-found page.
- A syntax error added to `src/components/Stamp.tsx`: "Build error" with Vite's message and "Open file". Removed, it
  leaves.
- A syntax error added to `src/main.tsx`, then a reload: "The application did not start" and the build error, while
  `bridge.app` is not set. Fixed, the page reloads by itself and has no error.
- `main.tsx` made to throw on the server: "Server error", and no hydration error any more.
- A page loaded without error (`/squad`): no error in the bridge. `hydrate-document.test.tsx` passes: `useId()` gives
  the same identifiers with one child.
- In the dark and in the light theme, the popup of `/trials/render` matches the design. A navigation with slow
  loaders keeps the button blue for 300 milliseconds, then shows the dark pill with `/missions`.
- A hydration error was not caused in the demo: the tests of the bridge cover that it is not blocking.

## Commit

`feat(devtools): show blocking errors in a popup, and remove the overlay of rasengan`

[Decision 0032]: ../../decisions/0032-only-blocking-errors-open-the-popup.md

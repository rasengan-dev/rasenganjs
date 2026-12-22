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

## Commit

`feat(devtools): show blocking errors in a popup, and remove the overlay of rasengan`

[Decision 0032]: ../../decisions/0032-only-blocking-errors-open-the-popup.md

# 01: Reproduce the gaps of the current error overlay

|            |                                             |
| ---------- | ------------------------------------------- |
| Depends on | None                                        |
| Where      | `packages/frontend/rasengan/src/__tests__/` |
| RFC-0019   | Problem                                     |

## Context

The seven gaps listed in the proposal were found by reading the code. Each one has to be seen before it is fixed, so
that the next tickets know what they repair.

## Read before starting

- RFC-0019, the section on the problem.
- `packages/frontend/rasengan/src/error-overlay/`, `entries/client/render.tsx`, `entries/client/router.tsx`,
  `entries/server/error-template.tsx`.
- `__tests__/unit/error-overlay/error-overlay-provider.test.tsx`, for the style of the tests.

## To do

- One test per gap that describes the **expected** behavior, marked with `test.fails` and the number of the ticket
  that fixes it (03, 04 or 05).
- Gap 7: an error whose message contains `</script>`, given to `renderErrorPage()`.
- Look at two more points in a playground. Does the default `ErrorBoundary` leave a blank page in development on
  `notFound()`? Does the server render something else than the browser there (it has no `onError`)?
- Record in this ticket, under "Differences from the plan", any gap that does not exist, and correct the tickets that
  rely on it.

## Out of scope

- Fixing anything.

## Finished when

- Each of the seven gaps has a test that fails for the expected reason, or a note that says why it is not a gap.
- The tests of `rasengan` pass.

## Documentation to update

- None.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The seven gaps exist.** Each one has a test in `__tests__/integration/error-overlay-gaps.test.tsx`. Each test was
  run once without `fails`, to check that it stops on the behavior it describes and not on something else.
- **An eighth test passes**: an error thrown once the page is there is kept. The others rely on it.
- **`notFound()` leaves a blank page.** In `rasengan-router-demo`, on a temporary route without an `ErrorBoundary` of
  its own, `<main>` is empty once the overlay is closed.
- **The server renders the same blank page**, with status 404: contrary to what this ticket says, it does have an
  `onError` (`reportedInBrowser`, in `server/pages/render.tsx`). No hydration error is reported. Before the browser
  starts, or without JavaScript, nothing says what happened.
- **The overlay shows the framework instead of the application** for a thrown `Response`: `toError()` makes a new
  `Error`, so the stack and the code frame point to the router. It matters for `Response` errors other than
  `notFound()`: written in ticket 07.

## Commit

`test(rasengan): describe the gaps of the error overlay`

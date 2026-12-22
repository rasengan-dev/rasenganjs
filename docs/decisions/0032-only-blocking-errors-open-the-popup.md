# Decision 0032: Only blocking errors open the popup

|            |                                               |
| ---------- | --------------------------------------------- |
| State      | Accepted                                      |
| Date       | 2026-12-22                                    |
| Replaces   | None                                          |
| Comes from | [RFC-0019](../proposals/RFC-0019-Devtools.md) |

## Context

The current overlay covers the page for every error, a rejected promise included, and never removes an error that was
fixed.

## Decision

- A **blocking error** leaves the person without the page they asked for: a module that Vite cannot transform, an
  application that fails to start, a component that throws while rendering, a loader that throws, a page the server
  cannot render. It opens the popup.
- Any other error (event handlers, timers, rejected promises, hydration) only raises the count of the button.
- A loader error opens the popup even when the route has its own `ErrorBoundary`.
- `notFound()` and `redirect()` are not errors: neither the popup nor the count changes.
- Closing the popup keeps the errors in the panel. The same error does not open it again.
- An error leaves by itself once it is fixed. When the last blocking error leaves, the popup closes.
- With `devtools: false`, there is no button and no panel, but the popup still opens.

## Options set aside

- **A popup for every error.** It interrupts the work for errors that do not block the page.
- **No popup at all when `devtools` is `false`.** An application would fail without a word.

## Consequences

- Each error needs a precise source. Server rendering errors and rejected promises can no longer share one.
- The default error boundary of the router shows a short message in development, where it showed nothing.

## Revisit when

People miss errors that only raise the count.

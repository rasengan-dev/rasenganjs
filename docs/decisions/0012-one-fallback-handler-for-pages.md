# Decision 0012: Pages are served by one fallback handler, not by one HTTP route per page

|            |                                                            |
| ---------- | ---------------------------------------------------------- |
| State      | Accepted                                                   |
| Date       | 2026-08-06                                                 |
| Replaces   | None                                                       |
| Comes from | [RFC-0007](../proposals/RFC-0007-Futon-Vite8-Migration.md) |

## Context

With Futon as the HTTP layer, the framework had to decide how page requests reach React Router. Futon's router
answers 405 when a path exists under another method, but a React Router action can arrive as POST on the same path
a GET page uses. Futon's existing `app.notFound(handler)` was considered for the catch-all, but it turns every 200
response into 404 on purpose.

## Decision

- The framework registers no per-page route on Futon. A single catch-all receives every page request.
- Futon gains `app.fallback(handler)`: called when no route matches, with no change to the status the handler
  returns. If both are registered, `fallback()` wins over `notFound()`.
- A middleware placed before the fallback calls React Router's own `matchRoutes()` and answers 404 right away for
  addresses that match no page, without running loaders or rendering.
- A page that matches but whose content does not exist answers 404 from its loader.

## Options set aside

- **One Futon route per page.** Form submissions on page paths would get 405.
- **Mirror the page tree in Futon's router.** Two matching engines could disagree on edge cases, such as nested
  optional segments.
- **`app.notFound(ssrHandler)`.** Every successful page would be sent with status 404.

## Consequences

- React Router remains the only page matcher.
- API routes are mounted before the fallback ([Decision 0013](0013-api-routes-build-a-futon-router.md)).
- `fallback()` is a general Futon feature, available to any Futon application.

## Revisit when

Futon's router can fall through on a method mismatch, or page matching moves into Futon.

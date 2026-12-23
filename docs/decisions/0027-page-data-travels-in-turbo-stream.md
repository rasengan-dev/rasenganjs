# Decision 0027: Page data travels in turbo-stream, through one data request per navigation

|            |                                                      |
| ---------- | ---------------------------------------------------- |
| State      | Accepted                                             |
| Date       | 2026-12-21                                           |
| Replaces   | None                                                 |
| Comes from | [RFC-0018](../proposals/RFC-0018-Rasengan-Router.md) |

## Context

Once loaders run on the server only ([#196]), the browser must fetch their data on each client navigation. The
server already answers `.data` requests, but without a defined protocol, and hydration data is written as plain
JSON, where a `Date` becomes a string and a promise cannot be sent.

[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196

## Decision

- A client navigation sends **one** data request: `GET <path>.data?_routes=<route identifiers>`. A path that ends
  in `/` becomes `<path>/_.data`. Without `_routes`, every loader of the branch runs. `_routes` is removed before
  loaders see the URL.
- The response maps each route identifier to `{ data }` or `{ error }`. A redirect answers **202** with the target
  in the body, never a 3xx, and without a `Location` header. Every response of the router carries
  `X-Rasengan-Data: yes`, so that errors from a content delivery network or a proxy are recognized.
- Data is only read with GET: there are no actions ([Decision 0028]).
- Both data responses and hydration data are encoded with **turbo-stream** version 2. It keeps `Date`, `Map`,
  `Set`, `BigInt`, `URL`, `RegExp`, errors and promises, and streams promises as they settle.
- turbo-stream is **vendored** in `@rasenganjs/router/turbo-stream`, copied from React Router's vendored copy (MIT),
  with its notice. Our own plugins encode route errors and sanitize errors in production, including errors of
  promises that reject after the response started.
- Static generation writes one `.data` file next to each HTML file.

## Options set aside

- **JSON.** A `Date` would become a string, and streaming promises would need a second format later.
- **One request per loader.** More round trips on each navigation, and no single place to handle a redirect.
- **The `turbo-stream` npm package.** One more dependency for about 950 lines we must be able to patch for our
  plugins and error handling.

## Consequences

- `Serialize<T>`, the type of loader data in the browser, is modeled on turbo-stream, not on JSON.
- The data protocol is reachable by anyone: a loader checks authentication itself, like an API route. The public
  documentation says so.
- Streaming hydration data must stay in step with React's streaming render.

## Revisit when

React Server Components ([#195]) carry page data in their own payload, or the vendored copy falls behind a fix that
matters.

[#195]: https://github.com/rasengan-dev/rasenganjs/issues/195
[Decision 0028]: 0028-no-fetchers-in-the-first-router.md

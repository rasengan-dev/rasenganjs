# Decision 0036: A single-page application refuses server loaders at build time

|            |                                                        |
| ---------- | ------------------------------------------------------ |
| State      | Accepted                                               |
| Date       | 2026-12-23                                             |
| Replaces   | None                                                   |
| Comes from | [RFC-0020](../proposals/RFC-0020-Loaders-One-Model.md) |

## Context

With `ssr: false` and `prerender` off, there is no server. An `export const loader` is still removed from the client
build and marked as a server loader, so the browser asks for `<path>.data`. The development shell or the static host
answers HTML without `X-Rasengan-Data`, and the route shows an error at run time, with nothing pointing to the cause.

## Decision

- In a single-page application, a page or layout module that exports `loader` fails the build. In development, the
  error overlay shows the same message.
- The message names the file and gives three ways out: rename the export to `clientLoader`, turn on `ssr`, or turn
  on `prerender`.
- The check lives in `removeServerExports()` of `@rasenganjs/router`, behind an option
  `serverLoaders: 'allowed' | 'refused'`. `rasengan` sets it from its configuration: the router still knows nothing
  of `rasengan.config.js` ([Decision 0025]).
- `Page.loader` keeps working in a single-page application, with its deprecation warning, which points to
  `clientLoader`.

[Decision 0025]: 0025-rasengan-owns-its-router.md

## Options set aside

- **Running server loaders at build time in a single-page application.** That is static generation; `prerender`
  already does it.
- **A warning instead of an error.** The page would still fail, later, in front of the user.

## Consequences

- A single-page application with an `export const loader` stops building. It did not work before; the error moves
  from run time to build time. The changelog announces it.
- Client loaders are the only non-deprecated loaders of a single-page application.

## Revisit when

A single-page application gets a server of its own (API routes served next to it), and a loader could reach it.

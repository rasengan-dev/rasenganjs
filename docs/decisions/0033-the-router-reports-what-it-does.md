# Decision 0033: The router reports what it does, without knowing who listens

|            |                                               |
| ---------- | --------------------------------------------- |
| State      | Accepted                                      |
| Date       | 2026-12-22                                    |
| Replaces   | None                                          |
| Comes from | [RFC-0019](../proposals/RFC-0019-Devtools.md) |

## Context

The panel shows how long each loader took, where it ran, and what each navigation did. The state of the router does not
say it. The router knows nothing of the application around it ([Decision 0025]), and the data protocol is used in
production ([Decision 0027]).

## Decision

- `pages()` takes a `timing` option, off by default. When it is on, each loader is measured and the durations go in the
  standard `Server-Timing` header of documents and data responses. The development server turns it on.
- `hydrate()` and `createRouter()` take an optional `observe` function, called for each navigation and each loader.
- Neither names the devtools: any tool can use them.
- The data protocol does not change.

## Options set aside

- **Durations inside the data response.** A change of a wire format that production uses, for a need of development.
- **Reading the internals of the engine from the devtools.** Each change of the engine would break the panel.

## Consequences

- The network tab of the browser shows the durations too.
- `Server-Timing` gives durations, not dates: a server loader has no exact place on a timeline.
- Promises that stream after the response started are not measured.

## Revisit when

Applications want these measures in production: `timing` then needs a rule about who may read them.

[Decision 0025]: 0025-rasengan-owns-its-router.md
[Decision 0027]: 0027-page-data-travels-in-turbo-stream.md

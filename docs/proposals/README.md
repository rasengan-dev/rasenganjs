# Proposals

A proposal (a "Request for Comments", identified as `RFC-NNNN`) is written **before** an important piece of work, or
before a decision that commits several parts of the framework. It is a place to think things through and to decide
with full knowledge. Once accepted, it produces one or more [decisions](../decisions/README.md), then
[tickets](../tickets/README.md), and the code follows.

## Life cycle

```
Draft ──► Under discussion ──► Accepted ──► (decisions, tickets, code) ──► Implemented
                   └─────────► Rejected  (kept, so we know why)
```

## List

States were checked against the code and the release tags on 2026-12-10. The status line at the top of some
proposals is older and may still say "Draft".

| Number                                                                     | Subject                                                           | State                                   | Date       | Decisions                                                                                                                                                                     |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [RFC-0001](RFC-0001-Runtime-Agnostic-WebSocket-Architecture.md)            | Runtime-independent WebSocket architecture                        | Implemented                             | 2026-07-08 | [0001](../decisions/0001-futon-stays-http-only.md)                                                                                                                            |
| [RFC-0002](RFC-0002-File-Upload-Middleware.md)                             | File upload middleware for Futon                                  | Implemented                             | 2026-07-11 | [0002](../decisions/0002-file-uploads-in-futon.md)                                                                                                                            |
| [RFC-0003](RFC-0003-Module-Scoped-Dependency-Injection.md)                 | Module-scoped dependency injection                                | Implemented                             | 2026-07-13 | [0003](../decisions/0003-modules-are-encapsulation-boundaries.md), [0004](../decisions/0004-every-provider-resolved-at-start.md)                                              |
| [RFC-0004](RFC-0004-Background-Job-Queues.md)                              | Background job queues (`@rasenganjs/queue`)                       | Implemented, in beta                    | 2026-07-14 | [0005](../decisions/0005-callers-supply-driver-clients.md), [0006](../decisions/0006-repeatable-jobs-replace-a-scheduler.md)                                                  |
| [RFC-0005](RFC-0005-HTTP-Hot-Path-Performance.md)                          | HTTP speed for Futon and the Node.js adapter                      | Implemented, lazy request behind a flag | 2026-07-19 | [0009](../decisions/0009-faster-http-without-interface-change.md)                                                                                                             |
| [RFC-0006](RFC-0006-Drizzle-ORM-Integration.md)                            | Drizzle ORM integration (`@rasenganjs/drizzle`)                   | Implemented, in beta                    | 2026-07-21 | [0005](../decisions/0005-callers-supply-driver-clients.md)                                                                                                                    |
| [RFC-0007](RFC-0007-Futon-Vite8-Migration.md)                              | Moving `rasengan` from Express and Vite 7 to Futon and Vite 8     | Implemented, sections 6 to 8 still open | 2026-08-06 | [0010](../decisions/0010-futon-replaces-express.md), [0011](../decisions/0011-rendering-returns-a-web-stream.md), [0012](../decisions/0012-one-fallback-handler-for-pages.md) |
| [RFC-0008](RFC-0008-Api-Routes.md)                                         | File-based API routes (`_api`)                                    | Implemented                             | 2026-08-07 | [0013](../decisions/0013-api-routes-build-a-futon-router.md)                                                                                                                  |
| [RFC-0009](RFC-0009-Cloudflare-Workers-Adapter.md)                         | Cloudflare Workers deployment adapter                             | Implemented, in beta                    | 2026-08-08 | [0014](../decisions/0014-request-handling-from-preloaded-modules.md)                                                                                                          |
| [RFC-0010](RFC-0010-Environment-Variable-Loading.md)                       | Automatic loading of server environment variables                 | Implemented                             | 2026-08-10 | [0015](../decisions/0015-environment-files-load-before-user-code.md)                                                                                                          |
| [RFC-0011](RFC-0011-Sitemap-Generation.md)                                 | Sitemap generation (`@rasenganjs/sitemap`)                        | Implemented, in beta                    | 2026-08-14 | [0017](../decisions/0017-sitemap-is-a-separate-command.md)                                                                                                                    |
| [RFC-0012](RFC-0012-DI-Value-Provider-Lifecycle.md)                        | Lifecycle hooks for value providers                               | Implemented                             | 2026-08-15 | [0018](../decisions/0018-value-providers-get-lifecycle-hooks.md)                                                                                                              |
| [RFC-0013](RFC-0013-Futon-Workerd-Bindings-ExecutionContext.md)            | workerd bindings and execution context in Futon                   | Implemented                             | 2026-08-15 | [0019](../decisions/0019-workerd-bindings-reach-handlers-per-request.md)                                                                                                      |
| [RFC-0014](RFC-0014-Drizzle-Futon-Native-And-D1-Adapter.md)                | Drizzle for Futon, a D1 adapter, and a shared connection core     | Implemented, in beta                    | 2026-08-21 | [0020](../decisions/0020-one-core-two-entry-points.md)                                                                                                                        |
| [RFC-0015](RFC-0015-OpenAPI-Documentation-Futon-First.md)                  | OpenAPI documentation, Futon first (`@rasenganjs/openapi`)        | Implemented, not released               | 2026-09-19 | [0020](../decisions/0020-one-core-two-entry-points.md)                                                                                                                        |
| [RFC-0016](RFC-0016-Queue-Instance-Level-Worker-Opt-Out.md)                | Turning off the worker for one queue                              | Draft, not implemented                  | 2026-09-25 | None yet                                                                                                                                                                      |
| [RFC-0017](RFC-0017-Queue-Capacity-Gated-Reservation-And-Lease-Renewal.md) | Queue reservation by capacity, lease renewal, release on shutdown | Implemented                             | 2026-09-29 | [0021](../decisions/0021-queue-workers-reserve-only-what-they-can-run.md)                                                                                                     |

## Template

Copy into `RFC-NNNN-Short-Title.md`:

```markdown
# RFC-NNNN: Title

|                   |                                                              |
| ----------------- | ------------------------------------------------------------ |
| State             | Draft · Under discussion · Accepted · Implemented · Rejected |
| Date              | YYYY-MM-DD                                                   |
| Replaces          | None                                                         |
| Decision expected | What has to be decided                                       |

## Problem

What is wrong, or what is missing. For whom.

## Goals

## Non-goals

What this proposal does not try to do, said explicitly.

## Proposal

The design: diagrams, flows, data, interfaces.

## Options set aside

## Risks and open questions

## Plan

The steps, and how we will know it is finished.
```

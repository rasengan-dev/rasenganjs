# Proposals

A proposal (a "Request for Comments", identified as `RFC-NNNN`) is written **before** an important piece of work, or
before a decision that commits several parts of the framework. It is a place to think things through and to decide
with full knowledge. Once accepted, it produces one or more [decisions](../decisions/README.md), then
[tickets](../tickets/README.md), and the code follows.

**No implementation starts before the tickets exist.** Once a proposal is accepted, its decisions are written, then
the work is split into [tickets](../tickets/README.md) in `tickets/rfc-NNNN/`. Code is written ticket by ticket,
never directly from the proposal.

## Life cycle

```
Draft ──► Under discussion ──► Accepted ──► (decisions, tickets, code) ──► Implemented
                   └─────────► Rejected  (kept, so we know why)
```

## List

States were checked against the code and the release tags on 2026-12-18. The status line at the top of each
proposal says the same thing.

- [RFC-0001]: Runtime-independent WebSocket architecture.
  Implemented (2026-07-08). Decisions: [Decision 0001].
- [RFC-0002]: File upload middleware for Futon.
  Implemented (2026-07-11). Decisions: [Decision 0002].
- [RFC-0003]: Module-scoped dependency injection.
  Implemented (2026-07-13). Decisions: [Decision 0003], [Decision 0004].
- [RFC-0004]: Background job queues (`@rasenganjs/queue`).
  Implemented, in beta (2026-07-14). Decisions: [Decision 0005], [Decision 0006].
- [RFC-0005]: HTTP speed for Futon and the Node.js adapter.
  Implemented, lazy request behind a flag (2026-07-19). Decisions: [Decision 0009].
- [RFC-0006]: Drizzle ORM integration (`@rasenganjs/drizzle`).
  Implemented, in beta (2026-07-21). Decisions: [Decision 0005].
- [RFC-0007]: Moving `rasengan` from Express and Vite 7 to Futon and Vite 8.
  Implemented, sections 6 to 8 still open (2026-08-06). Decisions: [Decision 0010], [Decision 0011],
  [Decision 0012].
- [RFC-0008]: File-based API routes (`_api`).
  Implemented (2026-08-07). Decisions: [Decision 0013].
- [RFC-0009]: Cloudflare Workers deployment adapter.
  Implemented, in beta (2026-08-08). Decisions: [Decision 0014].
- [RFC-0010]: Automatic loading of server environment variables.
  Implemented (2026-08-10). Decisions: [Decision 0015].
- [RFC-0011]: Sitemap generation (`@rasenganjs/sitemap`).
  Implemented, in beta (2026-08-14). Decisions: [Decision 0017].
- [RFC-0012]: Lifecycle hooks for value providers.
  Implemented (2026-08-15). Decisions: [Decision 0018].
- [RFC-0013]: workerd bindings and execution context in Futon.
  Implemented (2026-08-15). Decisions: [Decision 0019].
- [RFC-0014]: Drizzle for Futon, a D1 adapter, and a shared connection core.
  Implemented, in beta (2026-08-21). Decisions: [Decision 0020].
- [RFC-0015]: OpenAPI documentation, Futon first (`@rasenganjs/openapi`).
  Implemented, not released (2026-09-19). Decisions: [Decision 0020].
- [RFC-0016]: Turning off the worker for one queue.
  Draft, not implemented (2026-09-25). Decisions: none yet.
- [RFC-0017]: Queue reservation by capacity, lease renewal, release on shutdown.
  Implemented (2026-09-29). Decisions: [Decision 0021].
- [RFC-0018]: A router of our own (`@rasenganjs/router`) to replace React Router.
  Implemented, not released (2026-12-22). Decisions: [Decision 0025], [Decision 0026], [Decision 0027],
  [Decision 0028], [Decision 0029].
- [RFC-0019]: Developer tools in the browser (`@rasenganjs/devtools`).
  Accepted, not implemented (2026-12-22). Decisions: [Decision 0030], [Decision 0031], [Decision 0032],
  [Decision 0033].
- [RFC-0020]: Loaders, one model across rendering modes: `clientLoader`, server modules, generated types.
  Accepted, not implemented (2026-12-23). Decisions: [Decision 0035], [Decision 0036], [Decision 0037],
  [Decision 0038], [Decision 0039].

[RFC-0001]: RFC-0001-Runtime-Agnostic-WebSocket-Architecture.md
[RFC-0002]: RFC-0002-File-Upload-Middleware.md
[RFC-0003]: RFC-0003-Module-Scoped-Dependency-Injection.md
[RFC-0004]: RFC-0004-Background-Job-Queues.md
[RFC-0005]: RFC-0005-HTTP-Hot-Path-Performance.md
[RFC-0006]: RFC-0006-Drizzle-ORM-Integration.md
[RFC-0007]: RFC-0007-Futon-Vite8-Migration.md
[RFC-0008]: RFC-0008-Api-Routes.md
[RFC-0009]: RFC-0009-Cloudflare-Workers-Adapter.md
[RFC-0010]: RFC-0010-Environment-Variable-Loading.md
[RFC-0011]: RFC-0011-Sitemap-Generation.md
[RFC-0012]: RFC-0012-DI-Value-Provider-Lifecycle.md
[RFC-0013]: RFC-0013-Futon-Workerd-Bindings-ExecutionContext.md
[RFC-0014]: RFC-0014-Drizzle-Futon-Native-And-D1-Adapter.md
[RFC-0015]: RFC-0015-OpenAPI-Documentation-Futon-First.md
[RFC-0016]: RFC-0016-Queue-Instance-Level-Worker-Opt-Out.md
[RFC-0017]: RFC-0017-Queue-Capacity-Gated-Reservation-And-Lease-Renewal.md
[RFC-0018]: RFC-0018-Rasengan-Router.md
[RFC-0019]: RFC-0019-Devtools.md
[RFC-0020]: RFC-0020-Loaders-One-Model.md
[Decision 0001]: ../decisions/0001-futon-stays-http-only.md
[Decision 0002]: ../decisions/0002-file-uploads-in-futon.md
[Decision 0003]: ../decisions/0003-modules-are-encapsulation-boundaries.md
[Decision 0004]: ../decisions/0004-every-provider-resolved-at-start.md
[Decision 0005]: ../decisions/0005-callers-supply-driver-clients.md
[Decision 0006]: ../decisions/0006-repeatable-jobs-replace-a-scheduler.md
[Decision 0009]: ../decisions/0009-faster-http-without-interface-change.md
[Decision 0010]: ../decisions/0010-futon-replaces-express.md
[Decision 0011]: ../decisions/0011-rendering-returns-a-web-stream.md
[Decision 0012]: ../decisions/0012-one-fallback-handler-for-pages.md
[Decision 0013]: ../decisions/0013-api-routes-build-a-futon-router.md
[Decision 0014]: ../decisions/0014-request-handling-from-preloaded-modules.md
[Decision 0015]: ../decisions/0015-environment-files-load-before-user-code.md
[Decision 0017]: ../decisions/0017-sitemap-is-a-separate-command.md
[Decision 0018]: ../decisions/0018-value-providers-get-lifecycle-hooks.md
[Decision 0019]: ../decisions/0019-workerd-bindings-reach-handlers-per-request.md
[Decision 0020]: ../decisions/0020-one-core-two-entry-points.md
[Decision 0021]: ../decisions/0021-queue-workers-reserve-only-what-they-can-run.md
[Decision 0025]: ../decisions/0025-rasengan-owns-its-router.md
[Decision 0026]: ../decisions/0026-pages-have-their-own-matcher.md
[Decision 0027]: ../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0028]: ../decisions/0028-no-fetchers-in-the-first-router.md
[Decision 0029]: ../decisions/0029-route-modules-keep-rasengan-conventions.md
[Decision 0030]: ../decisions/0030-rasengan-records-devtools-show.md
[Decision 0031]: ../decisions/0031-devtools-load-on-their-own-in-development.md
[Decision 0032]: ../decisions/0032-only-blocking-errors-open-the-popup.md
[Decision 0033]: ../decisions/0033-the-router-reports-what-it-does.md
[Decision 0035]: ../decisions/0035-client-loaders-run-in-the-browser.md
[Decision 0036]: ../decisions/0036-single-page-applications-refuse-server-loaders.md
[Decision 0037]: ../decisions/0037-server-modules-carry-server-loaders.md
[Decision 0038]: ../decisions/0038-a-generated-register-types-routes.md
[Decision 0039]: ../decisions/0039-loaders-under-react-server-components.md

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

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

| Number                                                                     | Subject          | State             | Date |
| -------------------------------------------------------------------------- | ---------------- | ----------------- | ---- |
| [RFC-0001](RFC-0001-Runtime-Agnostic-WebSocket-Architecture.md)            | _To be written._ | _To be reviewed._ |      |
| [RFC-0002](RFC-0002-File-Upload-Middleware.md)                             | _To be written._ | _To be reviewed._ |      |
| [RFC-0003](RFC-0003-Module-Scoped-Dependency-Injection.md)                 | _To be written._ | _To be reviewed._ |      |
| [RFC-0004](RFC-0004-Background-Job-Queues.md)                              | _To be written._ | _To be reviewed._ |      |
| [RFC-0005](RFC-0005-HTTP-Hot-Path-Performance.md)                          | _To be written._ | _To be reviewed._ |      |
| [RFC-0006](RFC-0006-Drizzle-ORM-Integration.md)                            | _To be written._ | _To be reviewed._ |      |
| [RFC-0007](RFC-0007-Futon-Vite8-Migration.md)                              | _To be written._ | _To be reviewed._ |      |
| [RFC-0008](RFC-0008-Api-Routes.md)                                         | _To be written._ | _To be reviewed._ |      |
| [RFC-0009](RFC-0009-Cloudflare-Workers-Adapter.md)                         | _To be written._ | _To be reviewed._ |      |
| [RFC-0010](RFC-0010-Environment-Variable-Loading.md)                       | _To be written._ | _To be reviewed._ |      |
| [RFC-0011](RFC-0011-Sitemap-Generation.md)                                 | _To be written._ | _To be reviewed._ |      |
| [RFC-0012](RFC-0012-DI-Value-Provider-Lifecycle.md)                        | _To be written._ | _To be reviewed._ |      |
| [RFC-0013](RFC-0013-Futon-Workerd-Bindings-ExecutionContext.md)            | _To be written._ | _To be reviewed._ |      |
| [RFC-0014](RFC-0014-Drizzle-Futon-Native-And-D1-Adapter.md)                | _To be written._ | _To be reviewed._ |      |
| [RFC-0015](RFC-0015-OpenAPI-Documentation-Futon-First.md)                  | _To be written._ | _To be reviewed._ |      |
| [RFC-0016](RFC-0016-Queue-Instance-Level-Worker-Opt-Out.md)                | _To be written._ | _To be reviewed._ |      |
| [RFC-0017](RFC-0017-Queue-Capacity-Gated-Reservation-And-Lease-Renewal.md) | _To be written._ | _To be reviewed._ |      |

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

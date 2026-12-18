# Decision 0006: Repeatable jobs replace a separate scheduler module

|            |                                                            |
| ---------- | ---------------------------------------------------------- |
| State      | Accepted                                                   |
| Date       | 2026-07-14                                                 |
| Replaces   | None                                                       |
| Comes from | [RFC-0004](../proposals/RFC-0004-Background-Job-Queues.md) |

## Context

The server framework needed both background jobs and timed tasks. A timed task written as `setInterval` inside
`onInit()` runs once per process, so it runs several times when the application scales out, and it is lost when the
process stops.

## Decision

There is no scheduler module. A job can be added with a repeat option (`every`), and the queue stores and runs it
like any other job. Repeats are a job option, not a second primitive.

Version 1 supports `every` only, with no cron expressions.

## Options set aside

- **A dedicated scheduler or cron module.** Two primitives for one need, and the scheduler would still need the
  queue's storage to be safe across several processes.
- **Cron expressions in version 1.** They need a parser dependency and opinions about time zones.

## Consequences

- Timed work is durable and safe with several processes.
- Applications that need calendar-style schedules (every Monday at nine) have to compute an interval or wait for
  cron support.
- Delivery is at least once, like every job in the queue.

## Revisit when

Applications ask for calendar-style schedules often enough to justify a parser dependency.

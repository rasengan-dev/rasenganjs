# Decision 0021: A queue worker reserves only what it can run, and renews what it holds

|            |                                                                                         |
| ---------- | --------------------------------------------------------------------------------------- |
| State      | Accepted                                                                                |
| Date       | 2026-10-09                                                                              |
| Replaces   | None                                                                                    |
| Comes from | [RFC-0017](../proposals/RFC-0017-Queue-Capacity-Gated-Reservation-And-Lease-Renewal.md) |

## Context

A production review of an application built on the server framework found that the queue worker loop was unsafe
under load. It reserved a job every 25 milliseconds whether or not it had room, so the first worker took the whole
queue. A job's stall deadline started at reservation and was never pushed back, so a long wait or a long job made
the sweeper hand it to another worker: the job ran twice. Buffered jobs ran newest first. A stopping worker left its
reserved jobs stuck until the deadline. And an adapter error inside the loop crashed the Node.js process.

## Decision

- **Reserve only with room.** A worker reserves only while running, buffered and pending reservations are below its
  total concurrency.
- **Renew the lease.** While a job is buffered or running, its deadline is extended every third of `stallTimeout`,
  through a new optional `QueueAdapter.extend()`. `stallTimeout` now means how long a dead worker's jobs stay stuck,
  not the longest a job may run.
- **First in, first out.** The buffer drains from the front.
- **Release on shutdown.** On `onDestroy`, reserved jobs that never started go back to the head of the waiting list,
  in order and with their attempt count unchanged, through a new optional `QueueAdapter.release()`.
- **Contain adapter errors.** Every adapter call in the loop is caught and logged at a bounded rate. A failed
  acknowledgement is never treated as a failed job.

## Options set aside

- **Start the deadline when a job runs.** Fixes buffered jobs, not long ones, and needs a new adapter method anyway.
- **A fixed buffer size limit.** Either reserves too much or starves queues with several job names.
- **Fencing tokens alone.** Safer acknowledgements, but scaling stays broken. Worth adding later as a second layer.
- **Recommend BullMQ.** The problem is in the loop above the adapter, so a BullMQ adapter would behave the same.

## Consequences

- No type-level break: both new adapter methods are optional, and the plugin warns once when one is missing.
- Less prefetch: a freed slot waits up to one tick for its next job.
- Job names with very different durations should use separate queues.
- Applications that close their Redis clients themselves must do it after `app.close()` resolves.

## Revisit when

Fencing tokens, a cancellation signal on jobs, or counting crashes against `attempts` are taken up (open questions of
RFC-0017).

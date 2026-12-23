# 15: Experiment: link a route to the elements it renders

|            |                                            |
| ---------- | ------------------------------------------ |
| Depends on | 12                                         |
| Where      | `docs/experiments/`, a branch for the code |
| RFC-0019   | Open question, section 10                  |

## Context

Second version. Outlines need the elements of each route. The lead is React's internal tree, read in development only
from `RenderErrorBoundary`.

## Read before starting

- The open question of RFC-0019, Q11 in the roadmap.
- `RenderErrorBoundary` in `packages/frontend/router/src/react/router-provider.tsx`.
- `docs/experiments/README.md`.
- The state of `ref` on `Fragment` in the version of React installed that day: if it is stable, try it first.

## To do

- Try to get the rectangles of each matched route: a page with one element, several, only text, a portal, a `Pending`,
  and a layout around a page.
- Try it on each minor version of React 19 that `rasengan` accepts, and see what happens when the internal tree is not
  what we expect.
- Measure the cost while the page scrolls and changes size.
- Write the experiment, then the decision: this way, another one, or no outlines. Write the ticket of the outlines if
  the answer is yes.

## Out of scope

- Shipping the outlines.

## Finished when

- The experiment and the decision record are written, and Q11 leaves the roadmap.

## Documentation to update

- `docs/experiments/README.md`, `docs/decisions/README.md`, `docs/roadmap.md`.

## Commit

`docs(experiments): link routes to the elements they render`

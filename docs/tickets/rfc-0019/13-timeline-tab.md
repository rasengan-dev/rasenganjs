# 13: The Timeline tab

|            |                                                                           |
| ---------- | ------------------------------------------------------------------------- |
| Depends on | 12                                                                        |
| Where      | `packages/frontend/devtools/src/`, `packages/frontend/router/src/client/` |
| RFC-0019   | Section 10                                                                |

## Context

Second version. What happened over time: navigations, loaders, redirects and prefetches.

## Read before starting

- Section 10 and the risk on two clocks.
- `packages/frontend/router/src/turbo-stream/`: `decode()`.

## To do

- Add prefetches to the events of `observe`.
- The list of navigations with their duration and how they ended, and the loaders of the selected one as bars. A
  server loader is placed inside its request, without an exact start.
- The data response of a navigation, decoded, with its status, its headers and its size. Choose how to read it without
  sending the request twice, and write it here.
- `notFound()` and `redirect()`, with the route that threw them. Pause and clear.

## Out of scope

- Recording across a reload of the document.

## Finished when

- In `rasengan-router-demo`, a redirect, an interrupted navigation, a prefetch then a click, and a revalidation can
  each be read from the tab.
- Two hundred events do not slow the page down.

## Documentation to update

- `packages/frontend/devtools/README.md` and the page of the public site.

## Commit

`feat(devtools): add the timeline tab`

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **How the data response is read without a second request**: the data strategy reports it. `createDataStrategy()`
  takes an `observe` option (`hydrate()` passes its own) and sends a `data-request` event once it has decoded the
  response: URL, status, headers, duration and decoded value, with `data`, `redirect` or `error` (a response that is
  not the router's, its text as the value). The size comes from the performance entry of the request, found by its
  URL. Reading the body twice (cloning the response) was set aside: it doubles the decoding of a stream that may hold
  pending promises.
- **The whole design, beyond the list of the ticket**: a bar by route module (`modules` on the navigation event, one
  span by lazy module the engine loaded, with the identifier of its route), named `GET` and the address the browser
  asked for: the file of the route, as Vite serves it in development, found among the resource entries; the file
  itself when no entry has it; the route identifier in configuration-based routing. A long path loses its start, so
  that the file name stays, and the whole address shows on hover. The design had one "Route modules" bar; the bars
  by module were asked for after a first look. Then the "Render" bar (`render`, from the state that holds the new
  page to the commit of React), the moment a `Pending` showed (`pending`), and Replay. `RouterProvider` takes an
  `observe` prop for the last two, given by `rasengan` in development.
- **The contract of the bridge stays at version 1**: the events are added to `DevtoolsEvent`, and a type the devtools
  do not know is ignored. Its comment now says so.
- **Events are grouped by time**: the router sends the data request and the loaders of a navigation before the
  navigation, which carries its start and its duration. Everything inside that window (50 ms of slack) belongs to it.
  A `render` belongs to the last navigation that reached the same path.
- **A link asks for one prefetch twice** (the hover, then the focus): the list shows one line for two prefetches of the
  same URL within 2 seconds.
- **Pause and Clear do not touch the event log**, which the Route tab also reads: Pause freezes a copy, Clear keeps a
  time before which the tab shows nothing. Both last while the panel is closed, not across a reload.
- **The tab order is the design's**: Route, Timeline, Errors. The arrow keys go round.

To follow up:

- **A prefetch that gets no answer**: in the browser pane used for the checks, the `<link rel="prefetch">` of a data
  request ends at once with status 0, and the navigation asks the server again. The tab says so ("got no answer").
  To check in Chrome and Firefox, where the prefetch should be read from the cache (`Cache-Control: private,
max-age=5`).

## Checks

- **`rasengan-router-demo`, server rendering**, each read from the tab:
  - a redirect: `/vault` says "Redirected to /gate", its loader "asked for a redirect to /gate", and `/gate` follows;
  - an interrupted navigation (`/missions`, then `/cargo` at once): "Interrupted after 28 ms";
  - a prefetch then a click (hover on a member of a mission, then click): one "Prefetch" line, which gives its data
    request and says the navigation asked the server again (see above);
  - a revalidation: "Revalidation, 183 ms";
  - a navigation from one member to another: the request (2.1 s), `squad/[name]` inside it (its `Server-Timing`
    duration), the render (35 ms), the data kept from `layout` and `squad/layout`, and "The Pending of squad/[name]
    showed after 161 ms" (its `pendingDelay` is 120 ms; the rest is the navigation before the timer started);
  - the response opens on `200 OK`, its size, its 8 headers and its data;
  - Replay navigates to the same path, which adds a line;
  - the first page: the document request, and `layout` from the `Server-Timing` of the document.
- **Two hundred events** (40 navigations of 5 events, recorded with the tab open): one frame per navigation, a median
  of 17 ms and at most 33 ms, the frame included.
- Tests: router 844 (+7), devtools 122 (+12), rasengan 256. `pnpm run typecheck` is clean.

# Rasengan Devtools

[![GitHub license](https://img.shields.io/github/license/rasengan-dev/rasenganjs)](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE)

The developer tools of [Rasengan.js](https://rasengan.dev) in the browser: a floating button, a panel and an error
popup, in development only.

`rasengan` loads it by itself in development, following
[RFC-0019](https://github.com/rasengan-dev/rasenganjs/blob/main/docs/proposals/RFC-0019-Devtools.md): there is nothing
to install. A production build has none of it. The user documentation is at
[rasengan.dev/docs/configuring/devtools](https://rasengan.dev/docs/configuring/devtools).

## How it works

`rasengan` records errors and router activity in a **bridge**, an object on `globalThis`. This package reads the
bridge and shows what it holds. It never imports `rasengan`.

```ts
import { getBridge, mountDevtools } from '@rasenganjs/devtools';

const bridge = getBridge();
if (bridge) mountDevtools(bridge);
```

`getBridge()` gives nothing when the bridge has a version it does not know, and says so in the console.

`mountDevtools(bridge, { panel: false })` shows the error popup alone, without the floating button and the panel:
`rasengan` does so for `devtools: false` in `rasengan.config.js`. An application never fails in silence.

## The floating button

`mountDevtools()` adds a `<rasengan-devtools>` element at the end of `<body>`, with a Shadow DOM and a React root of
its own. The styles of the application do not reach inside it. A failure of the devtools is written to the console
and never reaches the application.

The button carries the Rasengan.js logo:

- blue at rest;
- turning while a navigation or a revalidation runs (with reduced motion, a still ring around it), and after 300
  milliseconds, widened to show the path it goes to;
- red with the number of errors when there are some.

Drag it, or focus it and press an arrow key, to move it to another corner. A click opens the panel: on Errors when
there are errors, on the last tab otherwise. The button hides while the panel is open.

## The error popup

An error that leaves the page without content opens a popup over the page: a module that Vite cannot transform, an
application that fails to start, a component that throws while rendering, a loader that throws, a page the server
cannot render. Other errors (an event handler, a timer, a rejected promise, a hydration mismatch) only raise the count
of the button. `notFound()` and `redirect()` are not errors.

The popup shows the kind of the error, its message and where it happened, the code around it with its colors, and
its call stack, the frames of the framework hidden until asked. For a `Response` thrown by a loader, it shows the response and the file of the route. Its actions:

- **Open file**: opens the file in the editor, through `/__open-in-editor` of the Vite development server.
- **Try again**: for a loader error, loads the route again.
- **Copy for an agent**: copies the error, the file, the code and the route as text.

Closing it (`Escape` or the close button) keeps the errors: the same error does not open it again, a new one does. It
closes by itself once the errors it shows are fixed. **Open in panel** closes it and shows the error in the panel.

## The panel

The panel docks at the bottom of the page, or at the top. Drag its edge to change its height, or focus the edge and
press the arrow keys (with Shift, four times as far; Home and End for the smallest and the largest). `Escape` or the
close button closes it, and the focus goes back where it was. The left and right arrow keys move between its tabs
(Route, Timeline, Errors, SEO), round.

**Route** answers what matched, what each loader returned, how long it took and where it ran:

- At the left, the route tree, the matched branch marked. A static page has an arrow that opens it. The field above
  takes a URL and says which route would answer it, with its parameters, using the matcher of the router (base path
  included).
  Drag the edge between the tree and the branch to change the width of the tree, or focus it and press the left
  and right arrow keys (with Shift, four times as far; Home and End for the smallest and the largest). A double
  click gives back the default width. The width is kept with the preferences.
- In the middle, the matched branch from the root to the leaf: the parameters of each route, where its loader ran
  (`server` or `browser`), how long it took, or `cached` and 0 ms when its data comes from the previous page. **Revalidate**
  loads the data of the page again.
- At the right, the route selected: its data, **Revalidate** for this route alone, and **Open file** when the route
  has a file (not in configuration-based routing).

A loader in the browser is timed there. A loader on the server is timed by the server, which writes the
`Server-Timing` header on the document and on the data request of a navigation; the panel reads it from the
performance entries of the browser. Data read from a prefetch says so (`prefetch`) instead of giving the time of the
prefetch, which did not happen in this navigation.

The data is shown as text, never as HTML, one level at a time: a level is read when it is opened, a hundred entries at
once. Dates, `Map`, `Set`, `BigInt`, errors, cycles and promises (pending, resolved or rejected, as React read them)
show as such. A getter is never called, and neither is the `then()` of a promise, which would hide its rejection from
the application.

**Timeline** answers what happened over time. At the left, the navigations, the prefetches and the first page, the
newest first, with how each ended: its duration, `Interrupted`, `Redirected to` the path it went to, `Failed` with the
status of its data request, or `Not found`. At the right, the bars of the one selected, on one scale: one `GET`
bar by route module (`modules` of the navigation event, named by the address the browser asked for, or the file of the
route; a long path loses its start, the whole shows on hover), the data request, the server loaders inside it (placed at its start and
striped, their exact start unknown; their duration from `Server-Timing`), the browser loaders, and the render of the
page (the `render` event of `RouterProvider`). A sentence names what set the length of the navigation, and when its
`Pending` showed (the `pending` event). The request opens on its response as the router decoded it (the
`data-request` event, sent by the data strategy): status, headers, size (from the performance entry) and data, in the
data viewer. The devtools never send it again. **Replay** navigates to the same path again, or revalidates. **Pause**
freezes the list; **Clear** hides what came before, the event log of the bridge being shared with the other tabs. A
prefetch says what it asked for, whether the browser got an answer, and whether the navigation that followed read it
from the cache.

**SEO** shows the metadata of the page, computed with `resolveMetadata()` of the router, the rule the server and
`MetadataProvider` follow: for each tag, the value of the route closest to the page. Each tag names its route and
where the value comes from (`metadata` when the module of the route declares that value, `loader` otherwise, `default`
for the `og:type` and `twitter:card` that `generateMetadata()` adds), and the routes it hides. It is compared with
the `<head>` of the document, watched with a `MutationObserver` while the panel is open: a tag missing from the head,
with another value, or written twice, and the tags of the head no route set (the template's, or one a previous page
left). A missing title, description or `og:image` is a warning, counted in amber on the tab, never on the button; a
missing `twitter:image` is a note. A search result and a shared link show what the metadata gives, Open Graph first.

**Errors** lists the errors, the newest first, with their kind, their file and how many times they happened. The
arrow keys move through the list. The error selected shows as in the popup, with its actions:

- **Show over the page**: opens the popup on this error.
- **Try again**: for a loader error, loads the route again.
- **Clear**: for an error of an event handler, a timer, a promise or the hydration, which does not leave by itself.
- **Open file**.

## Preferences

The button with the sliders, in the header of the panel. They are kept in `localStorage` under
`rasengan:devtools`; when the storage is blocked, the defaults apply.

| Preference      | Choices                                                  | Default |
| --------------- | -------------------------------------------------------- | ------- |
| Theme           | System, Dark, Light                                      | System  |
| Panel position  | Bottom, Top                                              | Bottom  |
| Reopen on load  | On (the panel opens again on load when it was open), Off | On      |
| Floating button | Show, On hover, Hide in this tab, Hide always            | Show    |
| Open or close   | A shortcut: click, then press the keys                   | None    |

- **On hover**: the button shows under the pointer, with the focus, and when there are errors.
- **Hide in this tab**: the button comes back in a new tab (it is kept in `sessionStorage`).
- **Hide always** asks for a shortcut first, so that the panel can always be opened. Removing the shortcut brings the
  button back.
- **The shortcut** needs Ctrl, Alt or Cmd (or a function key), and does nothing while the person types in a field.
  There is none by default: the devtools take no key from the application unless asked.

## Working on this package

The application loads the built package (`dist/`), optimized by Vite. After `pnpm build`, delete the cache of the
optimized dependencies of the application (`.rasengan/deps`) and restart its development server, or it keeps the
previous build.

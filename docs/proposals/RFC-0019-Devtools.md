# RFC-0019: Developer tools in the browser (`@rasenganjs/devtools`)

|                   |                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------- |
| State             | Accepted                                                                              |
| Date              | 2026-12-22                                                                            |
| Replaces          | None                                                                                  |
| Decision expected | Add `@rasenganjs/devtools` to `rasengan` in development, and move the overlay into it |

Accepted on 2026-12-22. Decisions: [Decision 0030], [Decision 0031], [Decision 0032], [Decision 0033]. Tickets:
[`tickets/rfc-0019/`](../tickets/rfc-0019/README.md).

Tracked in issue [#200]. Builds on [RFC-0018] (the router).

[#200]: https://github.com/rasengan-dev/rasenganjs/issues/200
[RFC-0018]: RFC-0018-Rasengan-Router.md
[Decision 0016]: ../decisions/0016-only-prefixed-variables-reach-the-browser.md
[Decision 0022]: ../decisions/0022-library-package-outputs.md
[Decision 0025]: ../decisions/0025-rasengan-owns-its-router.md
[Decision 0027]: ../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0030]: ../decisions/0030-rasengan-records-devtools-show.md
[Decision 0031]: ../decisions/0031-devtools-load-on-their-own-in-development.md
[Decision 0032]: ../decisions/0032-only-blocking-errors-open-the-popup.md
[Decision 0033]: ../decisions/0033-the-router-reports-what-it-does.md

## Problem

A person who builds an application with `rasengan` cannot see what the framework does for a page. To answer simple
questions, they read the code, the terminal and the network tab of the browser side by side:

- Which layouts and which page matched this URL, and with which params?
- What did each loader return, how long did it take, and did it run on the server or in the browser?
- Why did this layout keep its data on this navigation?

Data requests (`<path>.data`) make it harder: they travel in turbo-stream ([Decision 0027]), which nobody reads by
eye.

The only tool in the page today is the error overlay (`packages/frontend/rasengan/src/error-overlay/`). Reading its
code shows these gaps. They have not been reproduced one by one yet, the first ticket does it:

1. **Errors are never cleared.** Nothing outside the tests calls `errorStore.clearAll()`: a fixed error stays until
   the page reloads.
2. **Early errors are missed.** The listeners start in a `useEffect` of `ErrorOverlayProvider`, after the first
   render. When a module of the application fails to load, React never renders and the overlay never shows.
3. **Hydration errors only reach the console**, through `onRecoverableError` in `entries/client/render.tsx`.
4. **Repeated errors pile up.** The same error thrown ten times makes ten entries.
5. **Server rendering errors have no source of their own.** They are stored as `global`, like a rejected promise.
6. **`notFound()` is shown as an error.** `RouterProvider` gives every loader error to `onError`, and
   `createClientRouter()` stores all of them.
7. **The error page can break.** `renderErrorPage()` writes the error with `JSON.stringify()` in an inline script. A
   message that contains `</script>` closes the script early.

## Goals

- A floating button with the Rasengan.js logo, and a panel docked at the bottom of the page, in development only.
- The panel shows the route tree, the matched branch, the params, the data of each loader, its duration and where it
  ran.
- A blocking error opens a popup over the page. Once closed, the error stays in the panel and can be shown again.
- Every error of the session is in the panel, and leaves it once fixed.
- Works in the three rendering modes, and when the application itself fails to start.
- No code of the devtools in a production build, and no change in what a production page sends.
- No setup: the devtools are there after an upgrade of `rasengan`.

## Non-goals

- **A tool for production.** No remote inspection, no error reporting service.
- **Replacing the React developer tools.** No component tree, no props or state of components.
- **The server framework.** Modules, providers and queues of `@rasenganjs/server` are not covered.
- **A public plugin interface in this version.** The ecosystem packages may need one later. It is easier to design
  once two or three panels of our own exist.
- **Server logs and a server for coding agents** (Model Context Protocol). Each deserves a proposal.
- **Build analysis** (module graph, bundle size). Vite DevTools covers it.

## Proposal

### 1. Packages and layers

```
rasengan
  ├─ error-overlay/   keeps ErrorBoundaryFallback and the production error screen
  ├─ dev bridge       new: records errors and the router, without any interface
  └─ depends on ──►  @rasenganjs/devtools     the interface: button, panel, popup
                        └─ depends on ──►  @rasenganjs/router     compileRouter(), matcher, types
```

`@rasenganjs/devtools` lives in `packages/frontend/devtools` and is published like every library
([Decision 0022]). It is a normal dependency of `rasengan`, so there is nothing to install. A production server
installs it too, but never loads it. It never imports `rasengan`: it reads the bridge, whose type it exports.

The line is this one: **`rasengan` records, `@rasenganjs/devtools` shows.** [Decision 0025] says that the
development error overlay stays in `rasengan`. [Decision 0030] changes that point only.

### 2. Loading, in development only

The devtools must work when the application does not start. They cannot be a component of the application, nor an
import of its entry. The document loads them on its own:

1. In development, `TemplateLayout` adds one module script, `/@id/virtual:rasengan/devtools`, after the React refresh
   preamble and **before** `/src/index`. Module scripts run in document order, so the listeners are there before the
   first module of the application runs.
2. This virtual module is given by the Vite plugin of `rasengan`. It installs the bridge, then loads
   `@rasenganjs/devtools` with a dynamic import, so that the interface does not delay the page.
3. The virtual module reads `import.meta.hot` in its own code and gives it to the bridge. Vite sets it in every module
   that names it, and a virtual module is never part of the optimized dependencies.
4. The error page of the server (`renderErrorPage()`) goes through `TemplateLayout`, so it gets the same script.

The plugin applies to the development server only (`apply: 'serve'`), and `TemplateLayout` writes the script only when
`NODE_ENV` is `development`. A production build never resolves the module.

### 3. The bridge

The bridge is a small object on `globalThis`, under `Symbol.for('rasengan.devtools')`. A global is needed because the
application and the devtools can hold two copies of a module, once Vite has optimized the dependencies. The router
already shares its contexts this way.

```ts
interface DevtoolsBridge {
  /** Raised when the shape changes, so that a mismatch is reported instead of failing. */
  version: 1;
  errors: ErrorLog;
  events: EventLog;
  /** Set by the browser entry once the router has started. */
  app?: {
    router: Router<ReactRoute>;
    routes: CompiledRoute[];
    mode: 'server' | 'static' | 'single-page';
    version: string;
  };
  subscribe(listener: () => void): () => void;
}
```

- `entries/client/render.tsx` sets `app` after `hydrate()`. `routes` comes from `compileRouter()`, which knows what the
  browser engine does not keep: the type of a route, its full path and its source file.
- The event log keeps the last 200 events. Loader data is not copied: the panel reads it from `router.state`.
- In production, the bridge does not exist. Each place that uses it is behind the same development check.

### 4. What the router has to expose

Most of the panel is already available: `router.state` gives the location, the matches, the loader data, the errors
and the navigation in progress, and `router.subscribe()` says when they change. Two things are missing.

**Durations on the server.** `pages()` receives a new option, `timing`, off by default and on in the development
server. It measures each loader and writes the standard `Server-Timing` header on the document and on the data
response:

```
Server-Timing: loader;desc="squad%2Flayout";dur=250.1, loader;desc="squad%2F%5Bname%5D";dur=701.4
```

The browser reads it with `PerformanceResourceTiming.serverTiming`, and the network tab shows it too. The data
protocol does not change. Identifiers are percent-encoded, because a header only carries Latin characters. Loaders
finish before the headers are sent, so the value is known in time. The duration of a promise that streams after the
response started is not measured.

**What the engine did.** `hydrate()` and `createRouter()` receive an optional `observe` function, called with:

- `navigation`: from, to, how it started (link, back, `revalidate()`), and how it ended (committed, interrupted,
  redirected);
- `loader`: the route, where it ran, its duration, and its outcome (data, error, redirect, kept).

Without `observe`, the engine does one check and nothing else. The names say what happened in the router and nothing
about the devtools, so the rule of [Decision 0025] holds: the router does not know who listens.

### 5. The panel

The panel is docked at the bottom, its height can be changed, and it has four tabs in the end, two in the first
version.

**Route** (first version):

- At the left, the route tree, with the matched branch marked. A field takes a URL and shows which route would answer
  it, with its params, using the matcher of the router itself.
- In the middle, the matched branch from the root to the leaf: params, where each loader ran (`server` or `browser`),
  its duration, or `kept` when its data comes from the previous page.
- At the right, the details of the selected route: its data, "Open file", and "Revalidate", which calls
  `router.revalidate({ routes: [id] })`.

**Errors** (first version): the list of the errors at the left, the selected one at the right, with its code frame,
its stack, "Open file" and "Show over the page".

**Timeline** and **SEO** (second version) are described in section 10.

"Open file" calls `/__open-in-editor`, which the Vite development server already answers. In configuration-based
routing a route has no source file, so the button is not shown.

### 6. The floating button

- It carries the Rasengan.js logo. Blue at rest, animated while a navigation or an update runs, red with a count when
  there are errors.
- A click opens the panel on the last tab, or on Errors when there are errors.
- It can be dragged to another corner. The position, the theme and the shortcut are kept in `localStorage`.
- There is no shortcut by default. The button can be hidden for this tab, until it is closed, or always. Hiding it
  always asks the person to choose a shortcut first, so that nobody loses the way back to the panel.

### 7. Errors: what opens the popup

**A blocking error opens the popup. Any other error only raises the count.** A blocking error is one that leaves the
person without the page they asked for.

| Error                                        | Source      | Popup | Panel |
| -------------------------------------------- | ----------- | ----- | ----- |
| A module that Vite cannot transform          | `build`     | Yes   | Yes   |
| A module of the application fails to load    | `startup`   | Yes   | Yes   |
| A component throws while rendering           | `render`    | Yes   | Yes   |
| A loader throws, on the server or in browser | `loader`    | Yes   | Yes   |
| The server cannot render the page            | `server`    | Yes   | Yes   |
| An event handler or a timer throws           | `runtime`   | No    | Yes   |
| A promise is rejected and nobody handles it  | `runtime`   | No    | Yes   |
| The markup differs at hydration              | `hydration` | No    | Yes   |
| `notFound()` and `redirect()`                | None        | No    | No    |

Rules:

- A loader error opens the popup even when the route has its own `ErrorBoundary`: in development, the cause matters
  more than the fallback.
- `notFound()` is recognized with `isRouteErrorResponse()` and its status, **before** `toError()` turns it into a plain
  error. The bridge records it as an event. A loader that throws any other `Response` is a loader error.
- The default `ErrorBoundary` of the router shows nothing in development when `onError` is set, because the overlay
  covers the page. This has to change: once `notFound()` opens no popup, or once the popup is closed, the page would
  stay blank. The default boundary shows a short message instead, the not-found one for a 404.
- Closing the popup keeps the errors. A new blocking error opens it again, the same one does not.
- Two errors are the same when their source, message and first stack frame are equal. The entry then counts its
  occurrences instead of being added again.

### 8. Errors: when they leave

| Source                 | The error leaves when                                                      |
| ---------------------- | -------------------------------------------------------------------------- |
| `build`                | Vite sends its next successful update                                      |
| `loader`               | the loader of the same route succeeds, or the page moves to another branch |
| `render`               | the route renders again without throwing, after an update or a navigation  |
| `startup`, `server`    | the document reloads                                                       |
| `runtime`, `hydration` | the document reloads, or the person clears it                              |

When the last blocking error leaves, the popup closes by itself.

**A page that failed to start has to be reloaded by us.** Vite reloads a page whose first load failed only when its own
overlay is on screen, and `rasengan` turns that overlay off (`overlay: false`). When a `build` or `startup` error
prevented the application from starting (the bridge has no `app`), the bridge reloads the document on the next update.

A loader often fails because of a file that only the server imports. Vite does not tell the browser when such a file
changes. A plugin of `rasengan` does it: its `hotUpdate` hook, for the server environment, sends a
`rasengan:server-update` event to the browser. When a loader error is in the list, the bridge then revalidates its
route, and a fixed error leaves by itself. Without a loader error, nothing is reloaded: refreshing data on each edit is
another subject. The event has to reach the browser after the server has dropped the old module, or the route would
load with the old code.

The popup also offers "Try again" for loader errors, which revalidates the route. It covers causes outside the code,
such as a database that was stopped.

### 9. The interface

- **Its own React root, in a Shadow DOM.** The devtools render with the React of the application, in a second root
  attached to an element at the end of `<body>`. The Shadow DOM keeps the styles of the application out, and ours in.
- **Outside the tree of the application.** `ErrorOverlayProvider` renders two children today, and `TemplateLayout` as
  many on the server, so that `useId()` agrees (see `entries/tree-position.tsx`). Once the overlay is gone, both go
  back to one child **in the same commit**.
- **Accessible.** The popup is a modal dialog: it takes the focus, `Escape` closes it, and it gives the focus back.
  The panel and the button work with the keyboard, and animations follow `prefers-reduced-motion`.
- **Safe values.** Loader data is shown as text, never as HTML. Data can hold a `Map`, a promise or a cycle: the viewer
  renders a level only when it is opened.
- **No private variable.** The panel never shows environment variables that do not start with `RASENGAN_`
  ([Decision 0016]). Loader data is already in the browser, so showing it reveals nothing new.

### 10. After the first version

Each item is useful alone and can ship in any order:

- **Timeline**: navigations, loaders, redirects and prefetches over time, from the events of section 4, with data
  responses decoded.
- **SEO**: the metadata of the page, the route that set each tag, missing tags, and previews.
- **Page outlines**: the area of the selected route, drawn over the page. See the open question below.
- **API routes**: the list of the routes under `_api/`.
- **States of a route**: show its `Pending`, its `ErrorBoundary` or the not-found page on demand.

### 11. Configuration

One setting in `rasengan.config.js`, on by default:

```js
export default defineConfig({
  devtools: false, // no button, no panel
});
```

With `devtools: false`, **the popup still opens for blocking errors**. An application must never fail in silence
because a person dislikes the button. `defineConfig()` has to copy the new key: it builds its result from a fixed list
of keys, and drops the others.

## Options set aside

- **Improve the overlay inside `rasengan`, without a new package.** Less work at first. But recording and
  showing would stay mixed, as they are today, and each fix of the interface would need a release of the framework.
- **A plugin for TanStack Devtools.** It gives a panel and a button for free. Its interface is still marked alpha, and
  neither the button nor the error popup would be ours.
- **A dock in Vite DevTools.** A good place for build analysis. Its guide asks for Vite 8.3 or later, while `rasengan`
  accepts `^8.0.0`. The bridge knows nothing of our interface, so a dock can read it later.
- **A browser extension.** It keeps the page clean, but has to be installed and published for each browser, and cannot
  show an error over the page to a person who does not have it.
- **An interface written without React**, or with a smaller library. It would survive a broken React, but adds a second
  way of writing components to the repository. The bridge records errors without React in any case.
- **Durations inside the data response.** It would change a wire format that production uses, for a need of
  development.
- **A popup for every error**, as the overlay does today. It interrupts the work for errors that do not block the page.

## Risks and open questions

Risks:

- **The devtools break the page they inspect.** Every call from the application to the bridge is guarded: a failure of
  the devtools is written to the console and never reaches the application.
- **The first script of the document.** A script added before the entry can delay it. The bridge has to stay small and
  the interface has to load after it. The plan measures it.
- **Two clocks.** `Server-Timing` gives durations, not dates. The timeline places a server loader inside its request,
  not at an exact time.
- **Prefetched responses** are read from the browser cache, with the timing of the prefetch. The panel has to say so
  instead of showing a duration that did not happen in this navigation.

Questions answered at acceptance (2026-12-22):

1. **Default shortcut**: none (section 6).
2. **`import.meta.hot`**: read in the virtual module itself (section 2). A test on an application installed from npm
   confirms it.
3. **Errors of server-only files**: the development server tells the browser, and "Try again" stays (section 8).

Question left open, which the first version does not need:

- **How do we link a route to the elements it renders**, for the outlines? Elements or markers added to the page can
  break the layout or the hydration. A `ref` on a `Fragment` would be the clean answer, but React 19.2.8 does not have
  it. The lead to try is to read React's internal tree, in development only, starting from `RenderErrorBoundary`, the
  class component around each layout and each page. If React changes, the outlines disappear and nothing else breaks.
  An experiment decides before the second version.

## Plan

1. **Reproduce and record.** A test for each of the seven gaps of the overlay. Then the bridge and its virtual module,
   with the sources of section 7 and the rules of section 8. The current overlay reads the bridge. This step fixes the
   gaps without any new interface.
2. **The package and the popup.** Create `@rasenganjs/devtools` with the Shadow DOM root, the button and the error
   popup. Remove `ErrorOverlay` and its style sheet from `rasengan`, and go back to one child on both sides.
3. **The router.** The `timing` option of `pages()` and the `observe` function, with their tests.
4. **The panel.** The Errors tab, the Route tab, the preferences and the `devtools` setting. This is the first version.
5. **Documentation.** A page on the public site, the glossary, the architecture and the code tour.
6. **Second version.** Timeline and SEO, then the experiment on route elements and the outlines.

The first version is finished when:

- In `apps/playground/rasengan-router-demo` and `apps/playground/file-based-routing`, every row of the table of
  section 7 behaves as written, in server rendering. The rows that apply also behave so in a single-page application.
- A syntax error in a file imported by `src/index` shows the popup, and fixing it closes the popup.
- The production build of a playground contains no module of `@rasenganjs/devtools`, checked by a test, and its pages
  carry no `Server-Timing` header from `rasengan`.
- `useId()` gives the same identifiers on the server and in the browser, with the devtools on and off.
- The time to hydrate a playground in development is measured before and after, and written in the ticket.
- `pnpm run typecheck` is clean and the tests of `rasengan` and `@rasenganjs/router` pass.

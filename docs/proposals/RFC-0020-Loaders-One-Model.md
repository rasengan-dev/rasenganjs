# RFC-0020: Loaders, one model across server rendering, static generation and single-page applications

|                   |                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------- |
| State             | Accepted                                                                               |
| Date              | 2026-12-23                                                                             |
| Replaces          | None                                                                                   |
| Decision expected | Add `clientLoader`, server loaders in configuration-based routing, and generated types |

Accepted on 2026-12-23. Decisions: [Decision 0035], [Decision 0036], [Decision 0037], [Decision 0038],
[Decision 0039]. Tickets: [`tickets/rfc-0020/`](../tickets/rfc-0020/README.md).

Tracked in issue [#196]. Builds on [RFC-0018] (the router). Related: [#195] (React Server Components).

[#195]: https://github.com/rasengan-dev/rasenganjs/issues/195
[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[RFC-0018]: RFC-0018-Rasengan-Router.md
[Decision 0025]: ../decisions/0025-rasengan-owns-its-router.md
[Decision 0026]: ../decisions/0026-pages-have-their-own-matcher.md
[Decision 0027]: ../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0028]: ../decisions/0028-no-fetchers-in-the-first-router.md
[Decision 0029]: ../decisions/0029-route-modules-keep-rasengan-conventions.md
[Decision 0035]: ../decisions/0035-client-loaders-run-in-the-browser.md
[Decision 0036]: ../decisions/0036-single-page-applications-refuse-server-loaders.md
[Decision 0037]: ../decisions/0037-server-modules-carry-server-loaders.md
[Decision 0038]: ../decisions/0038-a-generated-register-types-routes.md
[Decision 0039]: ../decisions/0039-loaders-under-react-server-components.md

## Problem

Issue [#196] asked for one rule: **where a loader runs depends on how it is declared, never on the kind of
navigation**. [RFC-0018] delivered the first half of it. What is already true in `@rasenganjs/router`:

- `export const loader` in a page or layout module runs on the server, or at build time, and never in the browser.
  `removeServerExports()` (`packages/frontend/router/src/vite/remove-server-exports.ts`) removes it, with
  `generatePaths` and the imports only they used, from the client build.
- A client navigation sends one data request, `GET <path>.data?_routes=<route identifiers>`, encoded in
  turbo-stream ([Decision 0027]). Static generation writes a `.data` file next to each HTML file.
- `defineLoader()` and `PageProps<typeof loader>` link what a loader returns to what the page receives.
- A loader returns `{ props, meta }`, and may `throw redirect()` or `throw notFound()`. `Page.loader` is deprecated,
  isomorphic, with a warning in development ([Decision 0029]).
- Mutations go through API routes, followed by `revalidate({ routes })` ([Decision 0028]).

These points of #196 are settled and this proposal does not reopen them. Five gaps remain.

1. **Single-page applications have no supported way to load data.** With `ssr: false` and no `prerender`, there is
   no server. An `export const loader` is still removed from the client build and marked as a server loader, so the
   browser asks for `<path>.data`: in development the shell answers it (`handleSpaModeRequest` in
   `rasengan/src/server/dev/server.ts`), in production the static host answers the HTML fallback. Neither carries
   `X-Rasengan-Data`, so the route shows an error, at run time, with nothing pointing to the cause. The only loader
   that works there is `Page.loader`, which is deprecated.
2. **There is no loader that runs in the browser on purpose.** An application cannot keep a cache in the browser,
   combine server data with browser state (local storage, a real-time connection), or work offline, without the
   deprecated `Page.loader`. The browser engine already reads `loader.hydrate` and shows `Pending` while a route has
   no data (`getHydrationLoads()` in `client/router.ts`), but nothing in a route module sets them.
3. **Configuration-based routing has no server loader.** A loader set as a property of a component cannot be
   removed from the client build. [RFC-0018], section 3, left the question to #196. Once `Page.loader` is removed in
   the next major version, configuration-based routing would have no loader at all.
4. **Types stop at the loader.** The shape of `Register` exists (`router/src/types/register.ts`), but nothing
   writes it: `href()`, `<Link to>` and `useParams()` accept anything unless the application writes `Register` by
   hand, and the params a loader receives are `Record<string, string | undefined>`.
5. **The rules for React Server Components are not written.** In a `'use client'` module, the default export becomes
   a client reference on the server, and a `loader` export next to it cannot run as a server loader. [#195] needs
   the rule before it starts.

## Goals

- One table says where each declaration runs, for each rendering mode, on the first load and on client navigation.
  Nothing in it depends on the kind of navigation.
- `export const clientLoader` runs in the browser, in every mode. It is the supported way to load data in a
  single-page application, and the way to add a browser cache or browser state in the other modes.
- A server loader in a single-page application is a build error that names the file and says what to do, not an
  error at run time.
- Configuration-based routing can declare a server loader that never reaches the browser.
- A generated `Register` types paths, links, params and loader data, kept up to date in development.
- The rules for loaders under React Server Components are fixed now, so that [#195] builds on them.

## Non-goals

- **Changing what a loader returns.** `{ props, meta }`, `throw redirect()` and `throw notFound()` stay
  ([Decision 0029]). `clientLoader` returns the same shape.
- **Actions, fetchers and forms.** [Decision 0028] stands.
- **A cache of our own.** `clientLoader` makes a cache possible; the cache belongs to the application or to a
  library.
- **Implementing React Server Components.** That is [#195]. This proposal only writes the rules it must follow.
- **Validated search parameters**, and **catch-all segments** in file names: deferred by [Decision 0029].

## Proposal

### 1. The model

A route module (a page or a layout) may export `loader`, `clientLoader`, both, or neither. Configuration-based
routing declares the same two loaders as properties of the component (section 5).

Where each one runs:

| Mode                    | `loader`, first load | `loader`, navigation       | `clientLoader`         |
| ----------------------- | -------------------- | -------------------------- | ---------------------- |
| Server rendering        | server               | server, `<path>.data`      | browser (see below)    |
| Static generation       | build                | static `<path>.data` file  | browser (see below)    |
| Single-page application | build error          | build error                | browser, every time    |
| React Server Components | `rsc` environment    | server, in the RSC payload | browser, client routes |

`clientLoader` in server rendering and static generation:

- **On a client navigation and on a revalidation**, it runs, and the route's `loader` does not run on its own: the
  client loader decides whether to call it, through `serverLoader()` (section 2).
- **On the first load**, it does not run when the server gave data for the route. The page hydrates with the
  server data. `clientLoader.hydrate = true` makes it run right after hydration, with the server data shown
  meanwhile.
- **A route with a `clientLoader` and no `loader`** has no server data. On the first load the server renders its
  `Pending` component, and the client loader runs after hydration, whatever `hydrate` says.

`Page.loader` (deprecated) keeps its current behavior: it runs on the server on the first load, and in the browser
on navigation. It is not part of the model above, and goes away in the next major version of `rasengan`
([Decision 0029]).

### 2. `clientLoader`

```tsx
// src/app/_routes/users/[id].page.tsx
import {
  defineLoader,
  defineClientLoader,
  notFound,
  type PageProps,
} from 'rasengan';
import { db } from '@/server/db'; // removed from the client build with the loader

export const loader = defineLoader(async ({ params }) => {
  const user = await db.user.find(params.id);
  if (!user) throw notFound();
  return { props: { user }, meta: { title: user.name } };
});

const cache = new Map<string, Awaited<ReturnType<typeof loader>>>();

export const clientLoader = defineClientLoader<typeof loader>(
  async ({ params, serverLoader }) => {
    const hit = cache.get(params.id!);
    if (hit) return hit;
    const result = await serverLoader();
    cache.set(params.id!, result);
    return result;
  }
);

export default function User({ user }: PageProps<typeof clientLoader>) {
  return <h1>{user.name}</h1>;
}
```

What `clientLoader` receives:

- `params`: the params of the matched path.
- `request`: a `Request` for the page URL, with the navigation's abort signal.
- `serverLoader()`: present when the module also exports `loader`. It returns the route's server data, typed as
  `Serialize<>` of what the loader returns. Calling it in a module without `loader` throws, with a message that
  names the file.

How `serverLoader()` gets the data:

- **During hydration** (`hydrate = true`): it returns the hydration data the server wrote. No request is sent.
- **In server rendering**: it sends `GET <path>.data?_routes=<this route>`. The routes of the same navigation that
  have a `loader` and no `clientLoader` keep sharing their single data request; each `serverLoader()` call sends
  its own (section "Options set aside" explains why).
- **In static generation**: it reads the page's static `.data` file. When several client loaders of one navigation
  call it, the file is fetched once for the navigation.

What `clientLoader` returns: `{ props, meta }`, like a loader. It may `throw redirect()` or `throw notFound()`. Its
`meta` replaces the `meta` of the route's `loader` in the browser. The document the server renders keeps the
`meta` of the `loader`, so search engines only see that one.

Types: `defineClientLoader<typeof loader>()` types `serverLoader()`. `PageProps<typeof clientLoader>` types the
props. When a module has both loaders, the page receives the server data on the first load and the client data
afterwards: the client loader should return the same shape. `defineClientLoader<typeof loader>()` checks it, by
requiring its result to be assignable to the loader's serialized result. A client loader that wants a different
shape declares the loader's type itself and loses that check.

Where it lives in the code:

- `defineClientLoader()` in `router/src/model/loader.ts`, next to `defineLoader()`.
- `readRouteModule()` reads the `clientLoader` export, and `hydrate` on it.
- The data strategy (`router/src/client/data-strategy.ts`) calls the client loader for routes that have one, and
  keeps the single data request for the others. `serverLoader()` is built from the same `askServer()`.
- The server ignores `clientLoader`, except to render `Pending` for a route that has no `loader`.

### 3. Single-page applications

With `ssr: false` and `prerender` off:

- **A route module that exports `loader` fails the build**. In development, the error overlay shows the same
  message. It names the file and gives the three ways out: rename the export to `clientLoader`, turn on `ssr`, or
  turn on `prerender`.
- **`clientLoader` runs on the first load and on every navigation.** The shell has no hydration data: each route
  shows its `Pending` component (or the router's `loaderComponent`) until its client loader ends.
- **`Page.loader` keeps working**, with its deprecation warning, which now points to `clientLoader`.

The check is part of `removeServerExports()`. The router knows nothing of `rasengan.config.js` ([Decision 0025]):
it receives an option, `serverLoaders: 'allowed' | 'refused'`, that `rasengan` sets from the configuration.

### 4. Static generation

Nothing changes from [RFC-0018]: loaders run at build time for each path, and a `.data` file is written next to each
HTML file. Two rules are written down:

- **A dynamic path that was not generated** answers 404, since its HTML and `.data` files do not exist.
- **Data is frozen at build time.** Fresh data in a statically generated page goes through `clientLoader`, which
  may call an API route.

### 5. Configuration-based routing: `.server` modules

A module whose file name ends in `.server.ts`, `.server.tsx`, `.server.js` or `.server.jsx` is a **server module**.
It is never sent to the browser, wherever it is imported from.

```ts
// src/app/users/user.server.ts
import { defineLoader } from 'rasengan';
import { db } from '@/server/db';

export const loader = defineLoader(async ({ params }) => {
  const user = await db.user.find(params.id);
  return { props: { user } };
});
```

```tsx
// src/app/users/user.page.tsx
import type { PageComponent, PageProps } from 'rasengan';
import { loader } from './user.server';

const User: PageComponent = ({ user }: PageProps<typeof loader>) => (
  <h1>{user.name}</h1>
);

User.path = '/users/:id';
User.loader = loader; // a server loader: runs on the server only

export default User;
```

How it works:

- **In the client environment**, a plugin replaces each server module with a stub. For each exported function, the
  stub exports a function marked with `markServerLoader()`, which throws "runs on the server only" if something
  calls it. A server module may only export functions and types: any other value export fails the client build,
  with a message that names the file and the export.
- **The router reads the mark.** `Page.loader` set to a marked function is a server loader: on navigation, the
  browser fetches it through the data request, with the page's route identifier ([Decision 0026]: its path, unless
  the page sets `id`). It gets no deprecation warning.
- **`Page.loader` set to a plain function** stays the deprecated isomorphic loader.
- **`Page.clientLoader`** works as the `clientLoader` export of section 2.
- **In file-based routing**, a route module may import from a server module too. Its own `export const loader`
  stays the simpler way.

This narrows what [Decision 0029] removes in the next major version: the **isomorphic** `Page.loader` goes away, the
property itself stays for server loaders and client loaders in configuration-based routing.

### 6. Generated types

`rasengan typegen` writes one declaration file that fills `Register` ([RFC-0018], section 10):

- `pages`: the full pattern of each page and its params, from the compiled route tree.
- `routeModules`: the module of each route, by route identifier.

The file is `.rasengan/types/register.d.ts`, included by the `tsconfig.json` of the starter templates. In
`rasengan dev`, the Vite plugin rewrites it when a route module is added, removed or renamed. `rasengan build` writes
it before building, so that continuous integration type-checks against the routes of the commit.

With it:

- `href()` and `<Link to>` accept only paths that exist.
- `useParams<'/users/:id'>()` and `useLoaderData<typeof loader>()` are typed.
- `defineLoader()` and `defineClientLoader()` accept a pattern to type their params:
  `defineLoader<'/users/:id'>(async ({ params }) => ...)` gives `params.id` the type `string`.

Configuration-based routing is covered when the router file can be compiled at type generation time. A router built
from values known only at run time falls back to the loose types.

### 7. Revalidation

One rule for every mode, already set by [RFC-0018] and [Decision 0028], with `clientLoader` added:

- **On navigation**, only the routes whose path or params change reload their data. `shouldRevalidate` overrides
  it. A route that reloads runs its `clientLoader` if it has one, its server `loader` otherwise.
- **After a mutation**, nothing reloads unless asked: `useRevalidator().revalidate()` or
  `revalidate({ routes })`. Under React Server Components, this is the `revalidate()` of [#195].

### 8. Security

The data protocol is public ([Decision 0027]). This proposal adds two rules:

- `serverLoader()` uses the same protocol: a loader checks authentication and permissions itself, whether a client
  loader calls it or not.
- A server module stays on the server even when a browser module imports it by mistake. Its stub throws instead of
  leaking code.

### 9. React Server Components

Under `sageMode.rsc` ([#195]), these rules apply. [#195] implements them.

- `export const loader` runs in the `rsc` environment. A server component receives its data as props; a client
  component below it reads it with `useLoaderData()`.
- Client navigations get the data and the rendered elements in one payload (`<path>.rsc`), instead of `.data`.
- **A `'use client'` route module cannot export `loader`**: the build fails, names the file, and says to move the
  loader into a server module (section 5) and set it with `Page.loader`, or to move `'use client'` to a component
  the page renders.
- `clientLoader` is allowed in `'use client'` route modules only, with the behavior of section 2.

### 10. Compatibility

For an application on `rasengan` 3 as [RFC-0018] leaves it:

- **No change**: `export const loader`, the data protocol, `{ props, meta }`, `Page.loader` in server rendering and
  static generation.
- **New**: `clientLoader`, `defineClientLoader()`, server modules, `rasengan typegen`.
- **Breaking, announced**: a single-page application with an `export const loader` stops building. It does not work
  today either; the build error replaces an error at run time.

## Options set aside

- **`serverLoader()` joins the single data request of the navigation.** The data strategy would have to know, before
  the client loaders run, which of them will call `serverLoader()`. Guessing sends requests that nobody reads;
  waiting delays every route. React Router made the same choice. A route that needs its server data on each
  navigation and has nothing to do in the browser should not have a `clientLoader`.
- **Running server loaders at build time in a single-page application.** That is static generation; `prerender`
  already does it, with the same files.
- **Removing `Page.loader` assignments from the syntax tree** instead of server modules. Possible for
  `Page.loader = async () => {...}`, fragile for anything else (a loader imported, wrapped or set in a loop), and it
  does not survive `'use client'`.
- **A `loaders` map in `defineRouter()`** (`loaders: { '/users/:id': () => import('./user.server') }`). It keeps the
  loader away from the page, repeats the path, and makes the route identifier a string the types must check.
- **A cache inside the router.** Every application wants a different one (time to live, invalidation on mutation,
  persistence). `clientLoader` lets it choose.
- **Generating one types file per route** (React Router's `+types` files). More precise, but hundreds of files and
  an import path in every route module. `Register` and a pattern argument cover the common case; per-route files can
  come later if they are asked for.

## Risks and open questions

Risks:

- **Two loaders, two shapes.** With both loaders, the page receives server data on the first load and client data
  afterwards. The type check of section 2 catches most mistakes; a page that receives a different shape is a bug
  the documentation must explain.
- **`hydrate = true` shows server data, then client data.** If they differ, the page changes right after loading.
  The documentation says when to use it (cached data newer than the HTML), and when not to.
- **Server modules rely on a file name.** A secret imported from a file without `.server` still reaches the browser
  if a route module imports it outside its loader. This is the same today; server modules only make the safe path
  easy. A later check could warn when a module that reads `process.env` reaches the client build.
- **Type generation in configuration-based routing** depends on compiling the router file at type generation time.
  A router that reads values at run time gets loose types.

Questions answered at acceptance (2026-12-23):

1. **Name of `serverLoader()`**: kept, as in React Router ([Decision 0035]).
2. **Server module suffix**: `.server.ts`, `.server.tsx`, `.server.js` and `.server.jsx` only, no `server/` folder
   for now ([Decision 0037]).
3. **Where the generated file lives**: `.rasengan/types/register.d.ts`, ignored by git, written by `rasengan dev`,
   `rasengan build` and `rasengan typegen` ([Decision 0038]).
4. **`'use client'` route modules under React Server Components**: they cannot export `loader`; a server module
   covers the case, without a new convention ([Decision 0039]).
5. **Type generation in this proposal**: kept here, as tickets of their own that do not depend on `clientLoader`
   ([Decision 0038]).

## Plan

The work is split into [tickets](../tickets/rfc-0020/README.md).

1. **`clientLoader` in navigations.** `defineClientLoader()`, the `clientLoader` export, the data strategy change,
   `serverLoader()` in server rendering and static generation. Single-page applications use it on every load.
2. **Single-page applications refuse server loaders.** The `serverLoaders` option of `removeServerExports()`, set by
   `rasengan`, with the message of section 3 in the build and in the overlay.
3. **Hydration.** `clientLoader.hydrate`, `serverLoader()` from the hydration data, `Pending` rendered by the
   server for a route with a client loader and no loader.
4. **Server modules.** The client stub plugin, the server mark read from `Page.loader`, `Page.clientLoader`, and the
   narrowed deprecation of `Page.loader`.
5. **Generated types.** `rasengan typegen`, its watch mode in `rasengan dev`, its call in `rasengan build`, the
   pattern argument of `defineLoader()` and `defineClientLoader()`, the starter templates.
6. **React Server Components**: the rules of section 9, implemented with [#195].

Phases 1 to 5 do not depend on React Server Components.

The work is finished when:

- In `apps/playground/rasengan-router-demo` (server rendering), a page with a `clientLoader` that caches
  `serverLoader()` sends no data request when the user comes back to it, and the devtools timeline shows the loader
  running in the browser.
- In `apps/playground/file-based-routing` switched to `ssr: false`, an `export const loader` fails the build with the
  message of section 3, and a `clientLoader` loads the page on the first load and on navigation.
- A configuration-based route whose `Page.loader` comes from a `.server.ts` module is absent from the client build
  and runs on the server on navigation.
- With the generated `Register`, `<Link to="/user/42">` is a type error when the route is `/users/:id`.
- The public documentation (`apps/docs-v2`) explains the table of section 1, `clientLoader`, server modules, and
  that the data protocol is public.
- The tests of `@rasenganjs/router` and `rasengan` pass, and `pnpm run typecheck` is clean.

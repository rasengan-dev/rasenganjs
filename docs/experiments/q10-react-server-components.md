# Q10: React Server Components behind `sageMode.rsc`

|          |                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| Question | [Q10](../roadmap.md#open-questions): can server components be added behind `sageMode.rsc` without changing Futon? |
| Date     | 2026-12-19                                                                                                        |
| Ticket   | Outside a ticket                                                                                                  |

## Answer

Yes, on Node.js. `@vitejs/plugin-rsc` 0.5.41, Vite 8.4.4, React 19.2.8 and React Router 8.5.5 (its RSC API) render,
stream, hydrate, navigate and run server actions together, in development and after a production build. The built
handler is a plain `(Request) => Promise<Response>`, and Futon serves it through `fallback()` without any change.
Four points must be settled by the proposal (see "What we take from it").

## What was tried

A playground outside the framework, `apps/playground/rsc-spike`, so that the result does not depend on how Rasengan
is built today:

- `vite.config.ts`: `@vitejs/plugin-react` and `@vitejs/plugin-rsc`, with one entry per Vite environment.
- `src/framework/entry.rsc.tsx`: `unstable_matchRSCServerRequest` matches the route, runs loaders and actions, and
  answers with a Flight stream. Its default export is the request handler.
- `src/framework/entry.ssr.tsx`: `unstable_routeRSCServerRequest` and `RSCStaticRouter` turn the Flight stream into
  HTML and inline the payload in the document.
- `src/framework/entry.browser.tsx`: `RSCHydratedRouter` hydrates; `createCallServer` sends server actions.
- `src/routes/`: a root layout that renders the document, an async server component page with a `Suspense`
  boundary, a client component with a server action, a loader and client component page (the shape of a page in a
  Rasengan application today), and a page whose loader redirects or answers 404.
- `server.prod.js`: the built handler mounted behind Futon (`staticFiles` and `fallback`) and `NodeProdAdapter`,
  the way `@rasenganjs/serve` mounts `createRequestHandler`.

Each behavior was checked in the browser pane and with `curl`, in development (`vite`) and in production
(`vite build`, then `node server.prod.js`).

## Results

| Check                                                                        | Development                      | Production     |
| ---------------------------------------------------------------------------- | -------------------------------- | -------------- |
| Async server component renders on the server                                 | Yes                              | Yes            |
| `Suspense`: fallback sent first, content streamed later in the same response | Yes                              | Yes            |
| Client component hydrates and keeps its state                                | Yes                              | Yes            |
| Server action called from a client component                                 | Yes                              | Yes            |
| Client navigation fetches `<path>.rsc` (`text/x-component`), no reload       | Yes                              | Yes            |
| Loader and client component page (`useLoaderData`)                           | Yes                              | Yes            |
| Redirect from a loader: 302 on a document, client redirect on navigation     | Yes                              | Yes            |
| `data(null, { status: 404 })` from a loader: 404 status, error boundary      | Yes                              | Yes            |
| Unknown path: 404                                                            | Yes                              | Yes            |
| CSS imported by a server component reaches the page                          | Yes                              | Yes            |
| `<title>` rendered by a server component is hoisted into `<head>`            | Yes                              | Yes            |
| `meta` export, once moved to a client module and `<Meta />` rendered         | Yes                              | Yes            |
| Editing a server component updates the page and keeps client state           | Yes, with a listener (see below) | Not applicable |
| `pnpm typecheck` of the playground                                           | Clean                            |                |

The production build runs five steps and writes `dist/rsc` (the handler, 688 kB before compression), `dist/ssr`
(1.5 MB) and `dist/client` (329 kB for React DOM and the router, before compression).

Problems found along the way:

1. **A `meta` function exported from a server module breaks the render.** React Router puts the route's `meta`
   export into the Flight payload as it is, and a plain function cannot be serialized ("Functions cannot be passed
   directly to Client Components"). It works when `meta` lives in a `'use client'` module that the route module
   re-exports, and only when the root layout renders `<Meta />`.
2. **Editing a server component does nothing in the browser by default.** The plugin fires `rsc:update`, but
   `RSCHydratedRouter` does not listen to it. The playground listens and calls `revalidate()` on
   `window.__reactRouterDataRouter`, an internal global of React Router.
3. **Without `NODE_ENV=production`, the production server leaks file paths.** The `rsc` and `ssr` bundles keep
   React's runtime check of `process.env.NODE_ENV`. Unset, React runs its development build, and every `.rsc`
   response carries component stacks with absolute paths of the server's files (44 in one payload). Setting the
   variable before importing the bundles removes them; client references then use hashed identifiers.
4. **Every React Router RSC export is still `unstable_`** in 8.5.5 (`matchRSCServerRequest`,
   `routeRSCServerRequest`, `RSCStaticRouter`, `RSCHydratedRouter`, `createCallServer`, `getRSCStream`).

**Re-rendering after a server action.** React Router answers every action with `{ type: "action", actionResult,
rerender }`, where `rerender` renders every matched route again, the root layout included. Its only opt-out,
`$SKIP_REVALIDATION`, works for actions called with a `FormData` only. The playground therefore handles action
requests (`rsc-action-id` header) itself in `entry.rsc.tsx`: it runs the action in an `AsyncLocalStorage` scope
(`src/framework/revalidate.ts`), and re-renders only what the action asked for with `revalidate()`, by asking React
Router for the render payload of the current page with `_routes`. Measured on the production build:

| Action                    | Root layout rendered again | Page rendered again | Response size |
| ------------------------- | -------------------------- | ------------------- | ------------- |
| No call to `revalidate()` | No                         | No                  | 69 bytes      |
| `revalidate('home')`      | No                         | Yes                 | 3.2 kB        |
| `revalidate()`            | Yes                        | Yes                 | 3.9 kB        |

The client state is kept in all three cases. Two limits: React Router still serializes the `errorElement` of skipped
parent routes, so the root `Layout` function still runs on the server; and handling actions outside React Router
means doing its cross-origin check, which the playground only does in a simplified form (the `Origin` header).

Not tried: prerendering, workerd, the React Compiler together with the plugin, Rasengan's file-based router,
`AsyncLocalStorage` request context, forms that post a server action without JavaScript.

## What we take from it

- The rendering stack Rasengan already has (Vite environments, Web stream rendering from
  [Decision 0011](../decisions/0011-rendering-returns-a-web-stream.md), Futon returning a `Response`) is enough:
  `sageMode.rsc` can be a second request handler, not a rewrite of Futon or of the runtime adapters.
- The proposal has to cover four points: where `meta` goes (a client module, or `<title>` rendered by the page);
  how development updates reach the browser without React Router's internal global; who guarantees
  `NODE_ENV=production` in every adapter, since forgetting it leaks the server's paths; and how much of an
  `unstable_` API Rasengan accepts to depend on, which argues for an option documented as experimental.
- The loader and client component page works unchanged, so existing pages can keep their shape when the option is
  turned on, and move to server components one at a time.

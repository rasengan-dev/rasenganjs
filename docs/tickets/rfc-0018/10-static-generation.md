# 10: Static generation from the router, with `.data` files

|            |                                                                                       |
| ---------- | ------------------------------------------------------------------------------------- |
| Depends on | 09                                                                                    |
| Where      | `packages/frontend/router/src/server/`, `packages/frontend/rasengan/src/server/node/` |
| RFC-0018   | Section 6 (static generation), section 12, plan phase 4                               |

## Context

With `prerender`, `rasengan` lists every path and renders each one to HTML. After this ticket, the list and the
page data come from the router, and a `.data` file is written next to each HTML file, so that client navigation on
a static site needs no server.

## Read before starting

- `server/node/pre-render.tsx` and `filterRoutesForPrerender()` in `server/node/utils.ts`.
- `generatePaths` in the route model.

## To do

- In the router: `listPaths()` with `generatePaths()` for dynamic segments, and a function that renders a path
  through `pages()` and returns both the document and the data response.
- `rasengan` writes `<path>/index.html` and `<path>.data` (`<path>/_.data` for a trailing slash), and the
  `404.html` page. Writing files stays in `rasengan`.
- The browser data strategy fetches the static `.data` file without `_routes` when the build is static.
- Delete `filterRoutesForPrerender()` from `rasengan` if nothing else uses it.

## Out of scope

- Incremental regeneration.

## Finished when

- `rasengan build` with `prerender` on `apps/playground/file-based-routing` writes the HTML and `.data` files, and
  the site served by a static file server navigates by link without errors.

## Documentation to update

- `docs/architecture.md`, section 3.2.

## Commit

`feat(router): generate static pages and their data files from the router`

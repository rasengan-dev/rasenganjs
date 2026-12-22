# 14: `Register`, `href()` and typed links

|            |                                       |
| ---------- | ------------------------------------- |
| Depends on | 13                                    |
| Where      | `packages/frontend/router/src/types/` |
| RFC-0018   | Section 10 (types), [Decision 0029]   |

## Context

Types come from one `Register` interface, filled by a generated file through module augmentation. This ticket fixes
the shape of `Register` and makes the router read it. The generator itself belongs to the type work that [#196]
depends on.

## Read before starting

- RFC-0018, section 10.
- React Router 8.5.5: `lib/types/register.ts`, `lib/types/route-data.ts`, `lib/href.ts`, and the `PathParam` type
  in `lib/router/utils.ts`.

## To do

- `interface Register { pages; routeModules }`, loose when nothing is registered.
- `href(path, params?)`, typed from `Register['pages']`: no params argument for static paths, optional when all
  params are optional.
- `<Link to>`, `<NavLink to>`, `<Navigate to>` and `navigate()` accept only registered paths, checked with
  template literal types (`"/users/42"` accepted for `/users/:id`), and any string when nothing is registered.
- `useParams()` typed when given a route path; `useLoaderData<typeof loader>()` and `PageProps<typeof loader>`
  through `Serialize<T>`.
- Type tests for every case.

## Out of scope

- The generator (`rasengan typegen`), validated search parameters ([Decision 0029]).

## Finished when

- Type tests pass; a hand-written `Register` in a test project rejects a wrong path in `<Link to>`.
- `pnpm run typecheck` stays fast on a 1,000-route `Register` (measure and note it in the router's README).

## Documentation to update

- The router's README: how `Register` is filled.

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **`<Link to>` accepts more than registered paths**: a relative path written with its dots (`./edit`, `..`), a
  search or a hash alone, and, for links only, an address outside the application (`https:`, `mailto:`, `tel:`,
  `sms:`). A relative path without dots (`edit`) is refused, because it cannot be told from a mistyped path. A value
  of type `string` is refused too: build it with `href()`, or convert it.
- **A dynamic segment accepts any text, "/" included.** `/users/${string}` accepts `/users/42/anything`: a template
  literal type cannot exclude a character. A page at `/:locale?` makes every absolute path valid.
- **`useLoaderData<typeof loader>()` gives the whole result of the loader** (`{ props, meta }`), and not its props as
  RFC-0018, section 10 says: this is what the hook returns today, and what applications read. `PageProps` gives the
  props.
- **`useRouteLoaderData(id)` is typed from `Register['routeModules']`**, which the ticket did not ask for.
- **`useHref()`, `useResolvedPath()` and the engine's `navigate()` stay loose**: they take any destination.
- **The test project** is `packages/frontend/router/type-tests/`, checked by the package's `typecheck` script. It
  fills `Register` through a module that re-exports it, as `rasengan` will.

## Commit

`feat(router): type paths, links and loader data through Register`

[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md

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

## Commit

`feat(router): type paths, links and loader data through Register`

[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md

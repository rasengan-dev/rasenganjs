# 11: Public documentation

|            |                                                                 |
| ---------- | --------------------------------------------------------------- |
| Depends on | 04, 06, 08, 10                                                  |
| Where      | `apps/docs-v2/src/app/_routes/(documentation)/docs/(rasengan)/` |
| RFC-0020   | Plan, "The work is finished when"                               |

## Context

Users learn the model of RFC-0020 from the public site: where each loader runs, and why the data protocol is a
public interface.

## Read before starting

- RFC-0020, sections 1 to 8.
- The pages under `(core)/routing/` and `(core)/rendering/`, and `api-reference/components/page-component.page.mdx`.

## To do

- A page "Loading data", under `(core)/routing/`: the table of section 1, `loader`, `clientLoader`,
  `serverLoader()`, `hydrate`, `Pending`, and a client cache example.
- A section on security: the data protocol answers anyone, a loader checks authentication itself, like an API
  route.
- Server modules, in the page on router configuration.
- Single-page applications: in `(core)/rendering/csr.page.mdx`, client loaders only, and the build error.
- Static generation: data is frozen at build time, fresh data through a client loader.
- Generated types: the command, the file, the pattern argument.
- API reference: `defineLoader`, `defineClientLoader`, `PageProps`, `ClientLoaderArgs`.
- `Page.loader`: deprecated in its isomorphic form, with how to move.

## Out of scope

- React Server Components, documented with [#195].

## Finished when

- The pages build in `apps/docs-v2` and contain no em dash.
- Every example of the pages type-checks when copied into `apps/playground/rasengan-router-demo`.

## Documentation to update

- `docs/roadmap.md`: RFC-0020 implemented.
- `docs/proposals/README.md` and the state line of RFC-0020: Implemented.
- `docs/tickets/README.md`: the line of RFC-0020.

## Commit

`docs(rasengan): document loaders across rendering modes`

[#195]: https://github.com/rasengan-dev/rasenganjs/issues/195

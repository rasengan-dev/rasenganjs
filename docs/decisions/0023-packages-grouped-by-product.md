# Decision 0023: Packages are grouped by product, in one repository

|            |                                                                  |
| ---------- | ---------------------------------------------------------------- |
| State      | Accepted                                                         |
| Date       | 2026-12-19                                                       |
| Replaces   | None                                                             |
| Comes from | A discussion on splitting the repository, and the commit history |

## Context

The repository holds two products, the frontend framework (`rasengan`) and the server framework
(`@rasenganjs/server`), and the base they share: Futon (`@rasenganjs/futon`) and the runtime platform
(`@rasenganjs/runtime`).

Until this decision, `packages/` was grouped by kind of package: `framework/` held both frameworks and Futon,
`ecosystem/` held frontend packages (`i18n`, `image`, `theme`) next to server packages (`ws`, `queue`, `drizzle`),
and `platform/` held the runtime. Nothing in the tree showed which product a package belongs to.

Splitting the repository in two was considered. Over the 328 commits from 2026-06-01 to 2026-12-19:

- 43 touched the frontend framework and the server framework at once;
- 19 changed Futon or the runtime platform together with one of the two frameworks (for example the migration
  from Express to Futon, RFC-0007, or the workerd bindings, RFC-0013).

## Decision

Keep one repository, and group `packages/` by product:

- `packages/core/`: what both frameworks depend on (`futon`, `runtime`);
- `packages/frontend/`: the frontend framework and the packages that extend it, with the deployment adapters
  under `packages/frontend/adapters/`;
- `packages/server/`: the server framework and the packages that extend it;
- `packages/cli/`: the tools that create or generate projects of both kinds.

A package's folder changes neither its npm name nor its release tag. The map from release tag to folder stays in
one place, `scripts/pkg-path.ts`, used by the release script, the publication script and the GitHub release
workflow.

## Options set aside

- **Two repositories, one per framework.** Futon and the runtime platform belong to neither: a split would need a
  third repository, or would tie the shared base to one product. Every change that crosses the boundary would
  need several pull requests, and a publication of the base before the framework that needs it can be tested.
- **Keep the folders by kind, and show the products only in tools** (an editor workspace, labels, continuous
  integration jobs). Cheaper, but the source tree itself would keep mixing the two products.

## Consequences

- Moving a package changes its path in `scripts/pkg-path.ts`, `pnpm-workspace.yaml`, the `repository.directory`
  field of its `package.json`, and the documentation. Nothing else refers to the folders.
- Links to files on GitHub that point at the old folders (in READMEs already published on npm, for example) are
  broken: GitHub does not redirect moved files.
- A maintenance branch cut before this change has the old layout, so a fix ported between that branch and `main`
  crosses the move. Git follows renames in cherry-picks, but the move is best done before cutting such a branch.

## Revisit when

- The two frameworks get separate maintainers or release rules that one repository cannot hold.
- Futon and the runtime platform stop changing together with the frameworks, so that they could live on their own
  and be consumed from npm.

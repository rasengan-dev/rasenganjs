# Releasing

> **Living document.** How a merged change becomes a published npm package. Updated in the same commit as any change
> to the release scripts, the workflows or the package list.
>
> Last updated: 2026-12-23.

## The packages and their tags

Every package is released on its own, with its own version and its own git tag. There is no version shared by the
whole repository: "version 2" means `rasengan` 2.x.

| Tag                             | npm package              | Folder                                  |
| ------------------------------- | ------------------------ | --------------------------------------- |
| `v<version>`                    | `rasengan`               | `packages/frontend/rasengan`            |
| `rasengan-futon@<version>`      | `@rasenganjs/futon`      | `packages/core/futon`                   |
| `rasengan-mdx@<version>`        | `@rasenganjs/mdx`        | `packages/frontend/mdx`                 |
| `rasengan-server@<version>`     | `@rasenganjs/server`     | `packages/server/rasengan-server`       |
| `rasengan-runtime@<version>`    | `@rasenganjs/runtime`    | `packages/core/runtime`                 |
| `rasengan-image@<version>`      | `@rasenganjs/image`      | `packages/frontend/image`               |
| `rasengan-i18n@<version>`       | `@rasenganjs/i18n`       | `packages/frontend/i18n`                |
| `rasengan-theme@<version>`      | `@rasenganjs/theme`      | `packages/frontend/theme`               |
| `rasengan-kurama@<version>`     | `@rasenganjs/kurama`     | `packages/frontend/kurama`              |
| `rasengan-kage-demo@<version>`  | `@rasenganjs/kage-demo`  | `packages/frontend/kage-demo`           |
| `rasengan-io@<version>`         | `@rasenganjs/io`         | `packages/server/io`                    |
| `rasengan-ws@<version>`         | `@rasenganjs/ws`         | `packages/server/ws`                    |
| `rasengan-validators@<version>` | `@rasenganjs/validators` | `packages/server/validators`            |
| `rasengan-drizzle@<version>`    | `@rasenganjs/drizzle`    | `packages/server/drizzle`               |
| `rasengan-queue@<version>`      | `@rasenganjs/queue`      | `packages/server/queue`                 |
| `rasengan-sitemap@<version>`    | `@rasenganjs/sitemap`    | `packages/frontend/sitemap`             |
| `rasengan-router@<version>`     | `@rasenganjs/router`     | `packages/frontend/router`              |
| `rasengan-devtools@<version>`   | `@rasenganjs/devtools`   | `packages/frontend/devtools`            |
| `rasengan-serve@<version>`      | `@rasenganjs/serve`      | `packages/frontend/adapters/serve`      |
| `rasengan-vercel@<version>`     | `@rasenganjs/vercel`     | `packages/frontend/adapters/vercel`     |
| `rasengan-netlify@<version>`    | `@rasenganjs/netlify`    | `packages/frontend/adapters/netlify`    |
| `rasengan-cloudflare@<version>` | `@rasenganjs/cloudflare` | `packages/frontend/adapters/cloudflare` |
| `rasengan-shuriken@<version>`   | `@rasenganjs/shuriken`   | `packages/cli/shuriken`                 |
| `create-rasengan@<version>`     | `create-rasengan`        | `packages/cli/create-rasengan`          |

The tag name is independent of the folder name and of the npm name. The mapping lives in one place,
`scripts/pkg-path.ts`, and is used by `scripts/release.ts`, `scripts/publishCI.ts` and both workflows.

`@rasenganjs/openapi` is not in the release script's list yet. Add it to `scripts/release.ts` and
`scripts/pkg-path.ts` before its first release from this repository.

## Find what needs a release

For each package, compare the version in its `package.json` with the version on npm:

```bash
npm view <npm package> version
```

- **Same version, but commits since the package's last tag** (`git log <last tag>..HEAD -- <package folder>`): the
  package needs a new version. npm refuses to publish a version twice.
- **Same version, no commit since the last tag**: nothing to release.
- **Nothing on npm**: a first publication, with the version already in `package.json`.

## The release order

A package can only be released once every workspace package it depends on is published at the version it expects.
Otherwise its `workspace:*` dependencies resolve to whatever was published last. Release from the bottom up:

```
Level 0, no workspace dependency
  @rasenganjs/futon, @rasenganjs/mdx, @rasenganjs/vercel, @rasenganjs/netlify,
  @rasenganjs/cloudflare, @rasenganjs/shuriken, @rasenganjs/i18n,
  @rasenganjs/image, @rasenganjs/kage-demo, @rasenganjs/kurama, @rasenganjs/theme

Level 1
  @rasenganjs/runtime      needs futon
  @rasenganjs/validators   needs futon
  @rasenganjs/router       needs futon

Level 2
  @rasenganjs/devtools     needs router
  @rasenganjs/serve        needs futon, runtime
  @rasenganjs/server       needs futon, runtime (validators only as a peer dependency)

Level 3
  rasengan                 needs futon, runtime, router, devtools
  @rasenganjs/drizzle      needs futon, server
  @rasenganjs/openapi      needs futon, server, validators
  @rasenganjs/queue        needs server
  @rasenganjs/ws           needs server, runtime

Level 4
  @rasenganjs/sitemap      needs rasengan
  @rasenganjs/io           needs runtime, server, ws

Last
  create-rasengan
```

The order inside a level does not matter. Re-derive these levels from the `workspace:` references in each
`package.json` whenever a package adds or drops a workspace dependency.

- At publication, pnpm replaces each `workspace:*` or `workspace:^` range with the version that the dependency has
  in the repository at that moment. This is why the dependency must already be on npm at that version.
- `@rasenganjs/server` declares `@rasenganjs/validators` as a peer dependency only. The server framework can
  therefore go stable while `validators` stays a beta, and applications that do not validate requests never install
  it.
- The `packages` list in `scripts/release.ts` is not in release order (for example, `rasengan-server` comes before
  `rasengan-runtime`). Follow the levels above, not that list.

`create-rasengan` has no workspace dependency, but it goes last: its templates, in the `rasenganjs-starter`
repository, name package versions, and a new user would otherwise get a project pointing at versions that are not
published yet.

## Branches

[Decision 0034](../decisions/0034-main-is-the-next-major-version.md) explains these choices.

- **`main`**: the next major version of `rasengan` (version 3) and the development of every other package. Releases
  `rasengan` 3.x (alpha, beta, then stable) and every other package.
- **`v2`**: maintenance of `rasengan` 2.x, meaning fixes and features that break nothing. Releases `rasengan` 2.x
  only.
- **`v1`**: the first version, no longer maintained. Releases nothing.
- **Work branches** (`feat/*`, `fix/*`, `chore/*`): merged through a pull request. Release nothing.

`v2` was cut from `main` on 2026-12-23, before the router of RFC-0018 replaced React Router.

- **Only `rasengan` is released from `v2`.** Futon, the runtime platform, the server framework, the router, the
  devtools, the ecosystem packages, the adapters and `create-rasengan` are released from `main` only. Each of them
  has its own version, and releasing one from two branches would publish two competing lines of the same package.
  An adapter that `rasengan` 2.x truly needs fixed is the exception: write it in the release commit.
- **A fix that concerns both versions lands on `main` first**, then is copied to `v2` with
  `git cherry-pick -x <commit>` in a pull request that targets `v2`. The `-x` option writes the original commit in
  the message, so both branches show where the fix came from. A fix that only concerns 2.x goes straight to `v2`.
- **Release `rasengan` 2.x from `v2`**: `git switch v2` (which creates a local `v2` that tracks `origin/v2`), then
  follow "Releasing step by step" below. The release script pushes the tag, then runs a plain `git push`, so the
  release commit lands on the branch that the current one tracks: check it with `git status -sb` first. Before
  3.0.0 is stable, a 2.x version becomes `latest`; after it, `previous` (see "Versions").
- **The changelog of `rasengan` on `main` does not list the 2.x versions released from `v2`.** Their entries live in
  the `CHANGELOG.md` of `v2`.
- **Protect `v2` on GitHub** with the same rules as `main`, including the "CI result" check.

## Versions

- A version containing `beta` or `alpha` is published under that npm distribution tag.
- A version lower than the package's `latest` on npm is published under the `previous` distribution tag, so a
  maintenance release (for example `rasengan` 2.0.5 once 3.0.0 is out) never moves `latest` back. Users install it
  with `npm i rasengan@previous` or with an explicit range (`rasengan@^2`).
- Any other version becomes `latest`.

These rules come from `@vitejs/release-scripts`, which `scripts/publishCI.ts` calls: the repository does not choose
the distribution tag itself.

- Alpha tags get no GitHub release, but are still published.
- Going stable does not have to include every package. For `rasengan` 2.0.0, `rasengan`, `futon`, `runtime`,
  `server`, `serve`, `vercel`, `netlify` and `create-rasengan` went stable, and the ecosystem packages stayed in
  beta. Write that scope in the release commit when it happens again.

## Changelogs

Every package keeps a `## Unreleased` section at the top of its `CHANGELOG.md`, even when it is empty: the release
script refuses to run without it.

- When a user-facing change lands, add a line under `## Unreleased` in the same pull request.
- At release time, the script adds entries generated from the Conventional Commits since the package's last tag,
  renames `## Unreleased` to `## <version> (<date>)`, and adds a new empty `## Unreleased`. Do not edit this by hand
  during the release.

## Before releasing

- [ ] `pnpm run build` at the root succeeds.
- [ ] The tests of every package being released pass, and at least those of `rasengan`, `futon`,
      `rasengan-server`, `runtime`, `serve`, `vercel`, `netlify` and `create-rasengan`.
- [ ] A real project works in production: `rasengan build`, then `rasengan-serve ./dist`, and the rendered pages
      match what `rasengan dev` shows. Check a project created with `npx create-rasengan@latest` too, not only the
      monorepo's own applications: some bugs only appear outside the workspace. Type checks and unit tests are not
      enough: the production build goes through a real bundle, not Vite's development module runner. Before
      `rasengan` 2.0.0, production pages rendered an empty `<div id="root">` while every check was green, and only
      a real build, served and fetched, showed it.
- [ ] Every package being released has a non-empty `## Unreleased` section, or no commit since its last tag
      (`git log <last tag>..HEAD -- <package folder>`).
- [ ] For a stable release, the list of packages going stable is decided and written down.
- [ ] For a new major version of `rasengan`, the upgrade guide of the documentation site
      (`apps/docs-v2/src/app/_routes/(documentation)/docs/(rasengan)/getting-started/upgrading.page.mdx`) covers its
      breaking changes.

## Releasing step by step

1. **Run the checks above.** Fix or explicitly accept each failure first.
2. **Clean the working tree.** The script runs `git add -A` before its commit, so anything uncommitted ends up in
   the release commit.
3. **Write down the order** of the packages to release, from the levels above.
4. **Optionally, try a dry run** with `pnpm run release --dry`: same questions, same version and changelog changes,
   no commit, no tag, no push. Look at `git diff`, then discard it with `git checkout -- .`.
5. **Release each package, in order**, with `pnpm run release`. The script (a wrapper around
   `@vitejs/release-scripts`):
   - asks which package to release;
   - runs `publint` on it and asks whether to go on if it reports something;
   - asks for the version: choose `custom` and type it (`2.1.0`, `1.0.0-beta.4`);
   - asks to confirm the tag;
   - updates `package.json` and `CHANGELOG.md`, commits `release: <tag>`, creates the tag;
   - **pushes the branch and the tag right away**, which starts the publication. Confirming the tag is the last
     moment to stop.
6. **Watch the publication** of each tag (see below). If one package fails in the middle, the ones before it are
   already published: fix the failing one and tag it again, do not redo the whole round.
7. **After the release**: check that a GitHub release exists for each tag that is not an alpha, update the
   documentation site for user-facing changes, then announce.

## What happens after a tag is pushed

- **`publish.yml`** runs for tags matching `v*`, `create-rasengan*` and `rasengan-*`. It installs, builds, and runs
  `pnpm run ci-publish` (`scripts/publishCI.ts`), which publishes the package with the npm token of the right npm
  organization (`MAIN_NPM_TOKEN` or `SECONDARY_NPM_TOKEN`). It is the only thing that publishes to npm.
- **`release-tag.yml`** runs for the same tags and creates the GitHub release, except for alpha tags.

Both only run in `rasengan-dev/rasenganjs`, never in a fork.

## When something goes wrong

- **Wrong version published**: npm never lets a version be published twice. Publish a new patch version instead of
  removing the old one, unless the release is truly broken and still inside npm's removal window.
- **Tag pushed, publication failed**: fix the cause. If nothing reached npm, delete and recreate the tag; otherwise
  move to the next version.
- **Released out of order**: a package now depends on an old version of another workspace package. Release a patch
  of that package to pick up the right version.

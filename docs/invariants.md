# Invariants

> **Living document.** The rules that **nothing may break**, whatever the feature. A pull request that breaks one
> is refused. Changing an invariant takes a [decision](decisions/README.md), never a side effect of a pull request.
>
> Each rule links to the decision that set it. Rules 13, 16, 17 and 18 are project conventions, sourced from the
> file that states them. Last updated: 2026-12-21.

## Public interfaces and compatibility

1. **A stable package only breaks its interface in a new major version.** A package below version 1, or published as
   a beta, may break between versions, and says so in its changelog. Source: [releasing].
2. **A class that dependency injection finds by name keeps its name.** Applications ask for `DataSource` or any
   other provider through a constructor parameter named after the class, so renaming an exported provider class is a
   breaking change. Source: [Decision 0008], guarded by a test in `@rasenganjs/drizzle`.
3. **Applications import Futon's interface from `rasengan/server`**, not from `@rasenganjs/futon`. The re-export
   list in `rasengan/server` follows Futon's own exports. Source: [Decision 0010], [Decision 0013].

## Runtimes

4. **Futon has no runtime dependency and uses only Web standards.** Nothing in its main export imports `node:`
   modules or a platform global. Code that needs the file system lives behind a separate export path, such as
   `@rasenganjs/futon/upload/disk`. Source: [Decision 0002].
5. **A framework's core never imports a driver or a platform client.** The client package of a driver (PostgreSQL,
   D1, Redis) is an optional peer dependency, passed in by the application, and each driver lives behind its own
   export path when a package has several. Source: [Decision 0005].
6. **Rendering produces a `Response`.** Server rendering, data requests and API routes return Web `Response`
   objects, never write to a Node response, so the same code runs on every runtime. Source: [Decision 0011].
7. **Code that runs on workerd reads platform bindings from `ctx.runtime.env`**, given per request, never from a
   global. Source: [Decision 0019].

## Dependency injection

8. **Server framework builds never rename identifiers.** The container matches constructor parameters by name, read
   from the compiled class. Source: [Decision 0008], tested by `build-di.test.ts`.
9. **A provider is private to its module** unless the module exports it and the consumer imports that module, or the
   module is global. A provider's own dependencies resolve in the scope of the module that owns it. Source:
   [Decision 0003].
10. **One instance per provider class**, shared by everything that can see it. Source: [Decision 0003].
11. **Mistakes fail at start time with a message that names the module and the provider**: a circular dependency,
    the same class registered by two modules, two visible providers with the same name, a module key no plugin
    claims. Never a silent choice. Source: [Decision 0003], [Decision 0004].

## Packages and publishing

12. **A package that integrates with a framework declares it as a peer dependency**, never as a plain dependency.
    Two copies of `@rasenganjs/server` or `@rasenganjs/futon` in one application break `instanceof` checks and the
    provider lifecycle. Source: [Decision 0007].
13. **pnpm is the only package manager** of the repository. Source: the root `package.json` (`only-allow pnpm`).
14. **Every published library ships ECMAScript modules, CommonJS output and type declarations**, and keeps a
    `CHANGELOG.md`. Command line tools ship ECMAScript modules only. Source: [Decision 0022].

## Security

15. **Only environment variables that start with `RASENGAN_` reach browser code.** Every other variable stays on the
    server. Source: [Decision 0016].

## Writing and documentation

16. **Interface text never uses the em dash character.** This covers the documentation site, interface labels,
    README files and generated text. Use a comma, a period, a colon or parentheses instead. Source: `AGENTS.md`.
17. **The engineering documentation is written in clear English, without abbreviations.** Protocol and format names
    (HTML, HTTP, JSON, URL, CSS, MDX, SQL) and product or feature names (Drizzle ORM, "API routes") are kept as they
    are; framework terms are spelled out. Source: this documentation's [README].
18. **Commits and pull requests never carry an artificial intelligence co-author line.** Source: `AGENTS.md`.

## Frontend framework

19. **`rasengan` depends on `@rasenganjs/router`, never the reverse.** The router knows nothing of
    `rasengan.config.js`, Vite or the document template: it receives what it needs as arguments. Source:
    [Decision 0025].
20. **A production build has no code of the devtools**, and a production page sends nothing more because of them: no
    script of `virtual:rasengan/devtools`, no module of `@rasenganjs/devtools`, no `Server-Timing` header from
    `rasengan`. Code that runs in production reaches the devtools only through `withBridge()`, which finds no bridge
    there. Checked by `production-build.test.ts` of `rasengan`, in the three rendering modes. Source: [Decision 0031].

[Decision 0002]: decisions/0002-file-uploads-in-futon.md
[Decision 0003]: decisions/0003-modules-are-encapsulation-boundaries.md
[Decision 0004]: decisions/0004-every-provider-resolved-at-start.md
[Decision 0005]: decisions/0005-callers-supply-driver-clients.md
[Decision 0007]: decisions/0007-integrations-use-peer-dependencies.md
[Decision 0008]: decisions/0008-server-builds-keep-identifier-names.md
[Decision 0010]: decisions/0010-futon-replaces-express.md
[Decision 0011]: decisions/0011-rendering-returns-a-web-stream.md
[Decision 0013]: decisions/0013-api-routes-build-a-futon-router.md
[Decision 0016]: decisions/0016-only-prefixed-variables-reach-the-browser.md
[Decision 0019]: decisions/0019-workerd-bindings-reach-handlers-per-request.md
[Decision 0022]: decisions/0022-library-package-outputs.md
[Decision 0025]: decisions/0025-rasengan-owns-its-router.md
[Decision 0031]: decisions/0031-devtools-load-on-their-own-in-development.md
[README]: README.md
[releasing]: running/releasing.md

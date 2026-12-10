# Invariants

> **Living document.** The rules that **nothing may break**, whatever the feature. A pull request that breaks one
> is refused. Changing an invariant takes a [decision](decisions/README.md), never a side effect of a pull request.
>
> Each rule links to the document that decided it. Rules that only come from the code so far say so, until their
> decision is recorded. Last updated: 2026-12-10.

## Public interfaces and compatibility

1. **A stable package only breaks its interface in a new major version.** A package below version 1, or published
   as a beta, may break between versions, and says so in its changelog. Source: [releasing](running/releasing.md).
2. **A class that dependency injection finds by name keeps its name.** Applications ask for `DataSource` or any
   other provider through a constructor parameter named after the class, so renaming an exported provider class is
   a breaking change. Source: RFC-0006, guarded by a test in `@rasenganjs/drizzle`.
3. **Applications import Futon's interface from `rasengan/server`**, not from `@rasenganjs/futon`. The re-export
   list in `rasengan/server` follows Futon's own exports. Source: RFC-0007.

## Runtimes

4. **Futon has no runtime dependency and uses only Web standards.** Nothing in its main export imports `node:`
   modules or a platform global. Code that needs the file system lives behind a separate export path, such as
   `@rasenganjs/futon/upload/disk`. Source: RFC-0002, RFC-0007.
5. **A framework's core never imports a driver or a platform client.** Drivers and storage adapters (PostgreSQL, D1,
   Redis) live behind their own export path, and their client package is an optional peer dependency. Source:
   RFC-0004, RFC-0006, RFC-0014.
6. **Rendering produces a `Response`.** Server rendering, data requests and API routes return Web `Response`
   objects, never write to a Node response, so the same code runs on every runtime. Source: RFC-0007.
7. **Code that runs on workerd reads platform bindings from `ctx.runtime.env`**, given per request, never from a
   global. Source: RFC-0013.

## Dependency injection

8. **Server framework builds never rename identifiers.** The container matches constructor parameters by name,
   read from the compiled class. Source: the code (`cli/build.ts`, tested by `build-di.test.ts`); decision to record.
9. **A provider is private to its module** unless the module exports it and the consumer imports that module, or
   the module is global. A provider's own dependencies resolve in the scope of the module that owns it. Source:
   RFC-0003.
10. **One instance per provider class**, shared by everything that can see it. Source: RFC-0003.
11. **Mistakes fail at start time with a message that names the module and the provider**: a circular dependency,
    the same class registered by two modules, two visible providers with the same name, a module key no plugin
    claims. Never a silent choice. Source: RFC-0003.

## Packages and publishing

12. **A package that integrates with a framework declares it as a peer dependency**, never as a plain dependency.
    Two copies of `@rasenganjs/server` or `@rasenganjs/futon` in one application break `instanceof` checks and the
    provider lifecycle. Source: the code (commit `1ed0360`); decision to record.
13. **pnpm is the only package manager** of the repository. Source: the root `package.json` (`only-allow pnpm`).
14. **Every published package ships ECMAScript modules, CommonJS output and type declarations**, and keeps a
    `CHANGELOG.md`. Source: the code; decision to record.

## Security

15. **Only environment variables that start with `RASENGAN_` reach browser code.** Every other variable stays on
    the server. Source: the code (`core/config/vite/defaults.ts`); decision to record.

## Writing and documentation

16. **Interface text never uses the em dash character.** This covers the documentation site, interface labels,
    README files and generated text. Use a comma, a period, a colon or parentheses instead. Source:
    `CLAUDE.md`.
17. **The engineering documentation is written in clear English, without abbreviations.** Protocol and format
    names (HTML, HTTP, JSON, URL, CSS, MDX, SQL) and product or feature names (Drizzle ORM, "API routes") are kept
    as they are; framework terms are spelled out. Source: this
    documentation's [README](README.md).
18. **Commits and pull requests never carry an artificial intelligence co-author line.** Source: `CLAUDE.md`.

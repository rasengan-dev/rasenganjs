# Contributing to Rasengan.js

Thank you for your interest in Rasengan.js. Contributions of every size are welcome: bug fixes, new features,
documentation and tests.

This guide covers the steps every contribution follows. The details live in the engineering documentation, in
[`docs/`](docs/README.md).

## Before you start

- Read [how the repository is organized](docs/code-tour.md) and, for a deeper change,
  [the architecture](docs/architecture.md) and [the rules that must never be broken](docs/invariants.md).
- For an important change (a new package, a new public interface, a change that touches several packages), open an
  issue first. It may need a [proposal](docs/proposals/README.md) before any code is written.

## Set up the repository

1. Fork the repository on GitHub, then clone your fork.
2. Install the dependencies with pnpm, the only package manager the repository accepts:

   ```bash
   pnpm install
   pnpm run build
   ```

The requirements, the toolchain and how to try a change in a playground application are in
[docs/running/developing.md](docs/running/developing.md).

## Make your change

- Create a branch from `main`, with a descriptive name such as `fix/router-trailing-slash` or `feat/i18n-plurals`.
- Write commits in the [Conventional Commits](https://www.conventionalcommits.org) format:
  `type(scope): description`, for example `fix(futon): keep the query string on redirects`.
- Add a line under `## Unreleased` in the `CHANGELOG.md` of each package whose users will notice the change.
- Update the engineering documentation in the same pull request when your change makes it wrong
  ([what to update](docs/README.md#when-to-update-what)).

## Check your change

```bash
pnpm run typecheck
```

Then run the tests of each package you changed, from its folder, with `pnpm run test`. For a rendering change,
also check a production build of a playground application, not only the development server.

## Open a pull request

- Open it against `main` and fill in the pull request template.
- The title follows the Conventional Commits format too: it is checked automatically.
- Continuous integration type-checks every pull request. A maintainer reviews it and may ask for changes.

## Report a bug or ask for a feature

Use the [issue templates](https://github.com/rasengan-dev/rasenganjs/issues/new/choose), and give as much detail
as you can: versions, a minimal reproduction, what you expected and what happened.

## Code of conduct

Everyone taking part in the project follows the [Code of Conduct](CODE_OF_CONDUCT.md).

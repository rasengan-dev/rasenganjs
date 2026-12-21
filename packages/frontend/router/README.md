# Rasengan Router

[![GitHub license](https://img.shields.io/github/license/rasengan-dev/rasenganjs)](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE)

The router of [Rasengan.js](https://rasengan.dev): the route model, the matcher, page request handling, data loading
and the React bindings. It replaces React Router inside the `rasengan` package.

> **Work in progress.** This package is being built in steps, following
> [RFC-0018](https://github.com/rasengan-dev/rasenganjs/blob/main/docs/proposals/RFC-0018-Rasengan-Router.md). Some
> of its entry points are still empty. Applications keep importing routing from `rasengan`, which re-exports the
> router's public interface.

## Entry points

| Import path                       | What it will hold                                                 |
| --------------------------------- | ----------------------------------------------------------------- |
| `@rasenganjs/router`              | The route model, route building and the matcher                   |
| `@rasenganjs/router/react`        | The routing components, hooks and metadata                        |
| `@rasenganjs/router/client`       | The browser engine: history, navigation, loading and hydration    |
| `@rasenganjs/router/server`       | `pages()`, the page request handler built on `@rasenganjs/futon`  |
| `@rasenganjs/router/vite`         | The transform that removes server-only exports from route modules |
| `@rasenganjs/router/turbo-stream` | turbo-stream, vendored, with the plugins of the data protocol     |

## License

MIT. `@rasenganjs/router/turbo-stream` vendors turbo-stream version 2 (by Jacob Ebey, MIT) from React Router's copy
(React Router 8.5.5, MIT), and parts of the matcher are adapted from React Router. Their notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

[![Rasengan Logo](https://www.rasengan.dev/assets/images/metadata/home.png)](https://rasengan.dev)

[![npm version](https://badge.fury.io/js/rasengan.svg)](https://badge.fury.io/js/rasengan)
[![npm downloads](https://img.shields.io/npm/dm/rasengan)](https://www.npmjs.com/package/rasengan)
[![GitHub license](https://img.shields.io/github/license/rasengan-dev/rasenganjs)](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE)

## Getting Started

Rasengan.js is a family of packages for building web applications with React, from the interface to the server.
This repository holds three products, each in its own folder under [`packages/`](packages):

- **The frontend framework** ([`packages/frontend`](packages/frontend)): `rasengan`, a React framework built on
  Vite and its own router, with server rendering, static generation and file-based routing.
- **The server framework** ([`packages/server`](packages/server)): `@rasenganjs/server`, a modular backend
  framework with controllers, providers and dependency injection.
- **The core** ([`packages/core`](packages/core)): Futon, the HTTP layer both frameworks are built on, and the
  runtime adapters for Node.js, Bun and Cloudflare Workers.

Create a new project, frontend or server, with:

```bash
npx create-rasengan@latest
```

- Visit the [Rasengan.js Showcase](https://rasengan.dev/showcase) to see more sites built with Rasengan.js.
- Visit the [Rasengan.js Blog](https://rasengan.dev/blog) to get all news related to Rasengan.js.

## Packages

### Core

Used by both frameworks.

| Package                              | Folder                                 |
| ------------------------------------ | -------------------------------------- |
| [`@rasenganjs/futon`][npm-futon]     | [`packages/core/futon`][dir-futon]     |
| [`@rasenganjs/runtime`][npm-runtime] | [`packages/core/runtime`][dir-runtime] |

### Frontend

The frontend framework and the packages that extend it.

| Package                                  | Folder                                         |
| ---------------------------------------- | ---------------------------------------------- |
| [`rasengan`][npm-rasengan]               | [`packages/frontend/rasengan`][dir-rasengan]   |
| [`@rasenganjs/mdx`][npm-mdx]             | [`packages/frontend/mdx`][dir-mdx]             |
| [`@rasenganjs/image`][npm-image]         | [`packages/frontend/image`][dir-image]         |
| [`@rasenganjs/i18n`][npm-i18n]           | [`packages/frontend/i18n`][dir-i18n]           |
| [`@rasenganjs/theme`][npm-theme]         | [`packages/frontend/theme`][dir-theme]         |
| [`@rasenganjs/kurama`][npm-kurama]       | [`packages/frontend/kurama`][dir-kurama]       |
| [`@rasenganjs/kage-demo`][npm-kage-demo] | [`packages/frontend/kage-demo`][dir-kage-demo] |
| [`@rasenganjs/sitemap`][npm-sitemap]     | [`packages/frontend/sitemap`][dir-sitemap]     |

Deployment adapters, under [`packages/frontend/adapters`](packages/frontend/adapters):

| Package                                    | Folder                                                    |
| ------------------------------------------ | --------------------------------------------------------- |
| [`@rasenganjs/serve`][npm-serve]           | [`packages/frontend/adapters/serve`][dir-serve]           |
| [`@rasenganjs/vercel`][npm-vercel]         | [`packages/frontend/adapters/vercel`][dir-vercel]         |
| [`@rasenganjs/netlify`][npm-netlify]       | [`packages/frontend/adapters/netlify`][dir-netlify]       |
| [`@rasenganjs/cloudflare`][npm-cloudflare] | [`packages/frontend/adapters/cloudflare`][dir-cloudflare] |

### Server

The server framework and the packages that extend it.

| Package                                    | Folder                                          |
| ------------------------------------------ | ----------------------------------------------- |
| [`@rasenganjs/server`][npm-server]         | [`packages/server/rasengan-server`][dir-server] |
| [`@rasenganjs/validators`][npm-validators] | [`packages/server/validators`][dir-validators]  |
| [`@rasenganjs/drizzle`][npm-drizzle]       | [`packages/server/drizzle`][dir-drizzle]        |
| [`@rasenganjs/queue`][npm-queue]           | [`packages/server/queue`][dir-queue]            |
| [`@rasenganjs/ws`][npm-ws]                 | [`packages/server/ws`][dir-ws]                  |
| [`@rasenganjs/io`][npm-io]                 | [`packages/server/io`][dir-io]                  |
| [`@rasenganjs/openapi`][npm-openapi]       | [`packages/server/openapi`][dir-openapi]        |

### Command line tools

For both products.

| Package                                  | Folder                                       |
| ---------------------------------------- | -------------------------------------------- |
| [`create-rasengan`][npm-create-rasengan] | [`packages/cli/create-rasengan`][dir-create] |
| [`@rasenganjs/shuriken`][npm-shuriken]   | [`packages/cli/shuriken`][dir-shuriken]      |

[npm-futon]: https://www.npmjs.com/package/@rasenganjs/futon
[dir-futon]: packages/core/futon
[npm-runtime]: https://www.npmjs.com/package/@rasenganjs/runtime
[dir-runtime]: packages/core/runtime
[npm-rasengan]: https://www.npmjs.com/package/rasengan
[dir-rasengan]: packages/frontend/rasengan
[npm-mdx]: https://www.npmjs.com/package/@rasenganjs/mdx
[dir-mdx]: packages/frontend/mdx
[npm-image]: https://www.npmjs.com/package/@rasenganjs/image
[dir-image]: packages/frontend/image
[npm-i18n]: https://www.npmjs.com/package/@rasenganjs/i18n
[dir-i18n]: packages/frontend/i18n
[npm-theme]: https://www.npmjs.com/package/@rasenganjs/theme
[dir-theme]: packages/frontend/theme
[npm-kurama]: https://www.npmjs.com/package/@rasenganjs/kurama
[dir-kurama]: packages/frontend/kurama
[npm-kage-demo]: https://www.npmjs.com/package/@rasenganjs/kage-demo
[dir-kage-demo]: packages/frontend/kage-demo
[npm-sitemap]: https://www.npmjs.com/package/@rasenganjs/sitemap
[dir-sitemap]: packages/frontend/sitemap
[npm-serve]: https://www.npmjs.com/package/@rasenganjs/serve
[dir-serve]: packages/frontend/adapters/serve
[npm-vercel]: https://www.npmjs.com/package/@rasenganjs/vercel
[dir-vercel]: packages/frontend/adapters/vercel
[npm-netlify]: https://www.npmjs.com/package/@rasenganjs/netlify
[dir-netlify]: packages/frontend/adapters/netlify
[npm-cloudflare]: https://www.npmjs.com/package/@rasenganjs/cloudflare
[dir-cloudflare]: packages/frontend/adapters/cloudflare
[npm-server]: https://www.npmjs.com/package/@rasenganjs/server
[dir-server]: packages/server/rasengan-server
[npm-validators]: https://www.npmjs.com/package/@rasenganjs/validators
[dir-validators]: packages/server/validators
[npm-drizzle]: https://www.npmjs.com/package/@rasenganjs/drizzle
[dir-drizzle]: packages/server/drizzle
[npm-queue]: https://www.npmjs.com/package/@rasenganjs/queue
[dir-queue]: packages/server/queue
[npm-ws]: https://www.npmjs.com/package/@rasenganjs/ws
[dir-ws]: packages/server/ws
[npm-io]: https://www.npmjs.com/package/@rasenganjs/io
[dir-io]: packages/server/io
[npm-openapi]: https://www.npmjs.com/package/@rasenganjs/openapi
[dir-openapi]: packages/server/openapi
[npm-create-rasengan]: https://www.npmjs.com/package/create-rasengan
[dir-create]: packages/cli/create-rasengan
[npm-shuriken]: https://www.npmjs.com/package/@rasenganjs/shuriken
[dir-shuriken]: packages/cli/shuriken

## Documentation

Visit [https://rasengan.dev/docs](https://rasengan.dev/docs) to view the full documentation:

- [The frontend framework](https://rasengan.dev/docs/getting-started/introduction)
- [The server framework](https://rasengan.dev/docs/server/getting-started/introduction)
- [Futon](https://rasengan.dev/docs/futon/getting-started/introduction)

To work on the framework itself, start with the [engineering documentation](docs/README.md).

## Community

The Rasengan.js community can be found on [GitHub Discussions](https://github.com/rasengan-dev/rasenganjs/discussions) where you can ask questions, voice ideas, and share your projects with other people.

We also have a [Twitter](https://twitter.com/rasenganjs) account where you can follow us to get the latest news about Rasengan.js.

## License

Rasengan.js is [MIT licensed](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE).

## Contributing

We are open to all contributions. If you want to contribute to Rasengan.js, please read the [Contributing Guide](https://github.com/rasengan-dev/rasenganjs/blob/main/CONTRIBUTING.md) to get started.

## Authors

Here are the authors of Rasengan.js, the people who are at the origin of this great framework:

- Dilane Kombou ([**@dilanekombou**](https://twitter.com/dilanekombou))

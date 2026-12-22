# Rasengan Devtools

[![GitHub license](https://img.shields.io/github/license/rasengan-dev/rasenganjs)](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE)

The developer tools of [Rasengan.js](https://rasengan.dev) in the browser: a floating button, a panel and an error
popup, in development only.

> **Work in progress.** This package is being built in steps, following
> [RFC-0019](https://github.com/rasengan-dev/rasenganjs/blob/main/docs/proposals/RFC-0019-Devtools.md). For now it
> shows the floating button, which opens nothing yet.

## How it works

`rasengan` records errors and router activity in a **bridge**, an object on `globalThis`. This package reads the
bridge and shows what it holds. It never imports `rasengan`.

```ts
import { getBridge, mountDevtools } from '@rasenganjs/devtools';

const bridge = getBridge();
if (bridge) mountDevtools(bridge);
```

`getBridge()` gives nothing when the bridge has a version it does not know, and says so in the console.

## The floating button

`mountDevtools()` adds a `<rasengan-devtools>` element at the end of `<body>`, with a Shadow DOM and a React root of
its own. The styles of the application do not reach inside it. A failure of the devtools is written to the console
and never reaches the application.

The button carries the Rasengan.js logo:

- blue at rest;
- turning while a navigation or a revalidation runs (with reduced motion, a still ring around it);
- red with the number of errors when there are some.

Drag it, or focus it and press an arrow key, to move it to another corner. The corner and the theme (`system`,
`light` or `dark`) are kept in `localStorage` under `rasengan:devtools`. When the storage is blocked, the defaults
apply: the bottom right corner, and the theme of the system.

## Working on this package

The application loads the built package (`dist/`), optimized by Vite. After `pnpm build`, delete the cache of the
optimized dependencies of the application (`.rasengan/deps`) and restart its development server, or it keeps the
previous build.

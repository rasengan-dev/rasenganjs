# Rasengan Devtools

[![GitHub license](https://img.shields.io/github/license/rasengan-dev/rasenganjs)](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE)

The developer tools of [Rasengan.js](https://rasengan.dev) in the browser: a floating button, a panel and an error
popup, in development only.

> **Work in progress.** This package is being built in steps, following
> [RFC-0019](https://github.com/rasengan-dev/rasenganjs/blob/main/docs/proposals/RFC-0019-Devtools.md). It shows
> nothing yet, and `rasengan` does not load it yet.

## How it works

`rasengan` records errors and router activity in a **bridge**, an object on `globalThis`. This package reads the
bridge and shows what it holds. It never imports `rasengan`.

```ts
import { getBridge, mountDevtools } from '@rasenganjs/devtools';

const bridge = getBridge();
if (bridge) mountDevtools(bridge);
```

`getBridge()` gives nothing when the bridge has a version it does not know, and says so in the console.

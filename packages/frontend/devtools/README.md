# Rasengan Devtools

[![GitHub license](https://img.shields.io/github/license/rasengan-dev/rasenganjs)](https://github.com/rasengan-dev/rasenganjs/blob/main/LICENSE)

The developer tools of [Rasengan.js](https://rasengan.dev) in the browser: a floating button, a panel and an error
popup, in development only.

> **Work in progress.** This package is being built in steps, following
> [RFC-0019](https://github.com/rasengan-dev/rasenganjs/blob/main/docs/proposals/RFC-0019-Devtools.md). For now it
> shows the floating button and the popup of errors; the panel comes next.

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
- turning while a navigation or a revalidation runs (with reduced motion, a still ring around it), and after 300
  milliseconds, widened to show the path it goes to;
- red with the number of errors when there are some.

Drag it, or focus it and press an arrow key, to move it to another corner. The corner and the theme (`system`,
`light` or `dark`) are kept in `localStorage` under `rasengan:devtools`. When the storage is blocked, the defaults
apply: the bottom left corner, and the theme of the system.

## The error popup

An error that leaves the page without content opens a popup over the page: a module that Vite cannot transform, an
application that fails to start, a component that throws while rendering, a loader that throws, a page the server
cannot render. Other errors (an event handler, a timer, a rejected promise, a hydration mismatch) only raise the count
of the button. `notFound()` and `redirect()` are not errors.

The popup shows the kind of the error, its message and where it happened, the code around it with its colors, and
its call stack, the frames of the framework hidden until asked. For a `Response` thrown by a loader, it shows the response and the file of the route. Its actions:

- **Open file**: opens the file in the editor, through `/__open-in-editor` of the Vite development server.
- **Try again**: for a loader error, loads the route again.
- **Copy for an agent**: copies the error, the file, the code and the route as text.

Closing it (`Escape` or the close button) keeps the errors: the same error does not open it again, a new one does. It
closes by itself once the errors it shows are fixed. A click on the button opens it again.

## Working on this package

The application loads the built package (`dist/`), optimized by Vite. After `pnpm build`, delete the cache of the
optimized dependencies of the application (`.rasengan/deps`) and restart its development server, or it keeps the
previous build.

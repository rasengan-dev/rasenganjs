# Third-party notices

`@rasenganjs/router` adapts code and tests from the following projects.

## React Router

- Project: https://github.com/remix-run/react-router (version 8.5.5)
- Adapted in: `src/matcher/` (route matching, ranking and path resolution) and its tests in
  `src/__tests__/matcher/`; `src/turbo-stream/encode.ts`, `src/turbo-stream/decode.ts` and
  `src/turbo-stream/serialize.ts` (the turbo-stream plugins and the `Serialize` type of single fetch);
  `src/server/hydration.tsx` (the hydration scripts, from `StreamTransfer`); `src/client/data-strategy.ts` (the
  data strategy of single fetch); `src/client/history.ts` (the browser and memory histories) and
  `src/client/router.ts` (the browser engine: navigation state, loading, revalidation, redirects, scroll and
  blocking) and `src/client/scroll.ts` (the scroll of a committed navigation), with their tests in
  `src/__tests__/client/`; `src/react/` (the React bindings: contexts, `RouterProvider`, the hooks, `Link`,
  `NavLink`, `Navigate`, `Outlet`, `Await` and `ScrollRestoration`), with their tests in `src/__tests__/react/`.
- Vendored in: `src/turbo-stream/vendor/` (React Router's copy of turbo-stream version 2,
  `packages/react-router/vendor/turbo-stream-v2/`), with changes marked `Rasengan:`.

```
MIT License

Copyright (c) React Training LLC 2015-2019
Copyright (c) Remix Software Inc. 2020-2021
Copyright (c) Shopify Inc. 2022-2023

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## turbo-stream

- Project: https://github.com/jacob-ebey/turbo-stream (version 2, through React Router's vendored copy)
- Vendored in: `src/turbo-stream/vendor/`.

```
MIT License

Copyright (c) Jacob Ebey

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

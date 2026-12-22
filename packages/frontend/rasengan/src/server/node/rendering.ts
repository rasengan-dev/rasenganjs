import ReactDOM from 'react-dom/server';
import { renderToReadableStream } from 'react-dom/server.edge';
import { streamResponse } from '@rasenganjs/futon';

type StreamOptions = {
  statusCode?: number;
  responseHeaders?: Record<string, string>;
};

/**
 * Render a React component tree to a Web API `Response` whose body
 * streams via `renderToReadableStream` (Web Streams). Replaces the
 * previous Node-stream `renderToPipeableStream(...).pipe(res)` — the
 * caller now receives a `Response` directly (futon's own request
 * pipeline, no Express bridge involved).
 *
 * Cancellation mirrors the previous `ABORT_DELAY`/`abort()` pattern
 * using `AbortController` instead: the same 10s ceiling aborts any
 * render still in flight, and `onError` only logs (and aborts the
 * rest of the tree) once the shell has already been sent — errors
 * that happen before that point reject the returned promise instead
 * (see `onShellError` parity below), so logging them here too would
 * double-report them.
 *
 * The timer of that ceiling holds the controller, and through it the whole
 * finished render: it is cleared as soon as the render ends, or each page
 * would stay in memory for ten seconds after its response.
 *
 * @param Component
 * @param options
 * @returns
 */
export const renderToStream = async (
  Component: React.ReactNode,
  options?: StreamOptions
): Promise<Response> => {
  const ABORT_DELAY = 10_000;

  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), ABORT_DELAY);
  const clearAbortTimer = () => clearTimeout(abortTimer);

  let shellRendered = false;

  // A rejection here is the `onShellError` equivalent — thrown before
  // the shell is ready, so it propagates to the caller directly.
  const stream = await renderToReadableStream(Component, {
    signal: controller.signal,
    onError(error: unknown) {
      if (shellRendered) {
        console.error(error);
        controller.abort();
      }
    },
  }).catch((error) => {
    clearAbortTimer();
    throw error;
  });

  shellRendered = true;

  // Settles once everything is rendered, or once the render is aborted (the
  // browser left)
  stream.allReady.then(clearAbortTimer, clearAbortTimer);

  return streamResponse(stream, {
    status: options?.statusCode ?? 200,
    headers: options?.responseHeaders,
  });
};

export const renderToString = (Component: React.ReactNode) => {
  const html = ReactDOM.renderToString(Component);

  return `<!DOCTYPE html>\n${html}`;
};

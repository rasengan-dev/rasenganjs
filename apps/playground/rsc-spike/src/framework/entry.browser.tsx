import {
  createFromReadableStream,
  createTemporaryReferenceSet,
  encodeReply,
  setServerCallback,
} from '@vitejs/plugin-rsc/browser';
import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import {
  unstable_createCallServer as createCallServer,
  unstable_getRSCStream as getRSCStream,
  unstable_RSCHydratedRouter as RSCHydratedRouter,
  type unstable_RSCPayload as RSCPayload,
} from 'react-router/dom';

// Server actions called from client components go through this callback:
// encode the arguments, POST them, decode the Flight answer.
setServerCallback(
  createCallServer({
    createFromReadableStream,
    createTemporaryReferenceSet,
    encodeReply,
  })
);

// The Flight payload was inlined in the HTML by the ssr entry: read it
// back, then hydrate the whole document with the RSC-aware router.
createFromReadableStream<RSCPayload>(getRSCStream()).then((payload) => {
  startTransition(async () => {
    const formState =
      payload.type === 'render' ? await payload.formState : undefined;

    hydrateRoot(
      document,
      <StrictMode>
        <RSCHydratedRouter
          createFromReadableStream={createFromReadableStream}
          payload={payload}
        />
      </StrictMode>,
      { formState }
    );
  });
});

// Development only: when a server module changes, the plugin fires
// `rsc:update`. Revalidating re-fetches the Flight payload of the
// current URL, so the edit shows up while client state is kept.
// React Router stores its router on `window.__reactRouterDataRouter`
// (an internal global: rasengan would need a supported hook instead).
if (import.meta.hot) {
  import.meta.hot.on('rsc:update', () => {
    (
      window as unknown as {
        __reactRouterDataRouter?: { revalidate(): Promise<void> };
      }
    ).__reactRouterDataRouter?.revalidate();
  });
}

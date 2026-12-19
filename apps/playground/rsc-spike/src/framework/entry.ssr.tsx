import {
  createFromReadableStream,
  getClientEntryUrl,
} from '@vitejs/plugin-rsc/ssr';
import { renderToReadableStream } from 'react-dom/server.edge';
import {
  unstable_routeRSCServerRequest as routeRSCServerRequest,
  unstable_RSCStaticRouter as RSCStaticRouter,
} from 'react-router';

/**
 * Runs in the `ssr` environment. `routeRSCServerRequest` decides from
 * the request whether the caller wants HTML or the raw Flight stream,
 * and when HTML, injects the Flight payload into the document so the
 * browser hydrates without a second request.
 */
export async function generateHTML(
  request: Request,
  serverResponse: Response
): Promise<Response> {
  return routeRSCServerRequest({
    request,
    serverResponse,
    createFromReadableStream,
    async renderHTML(getPayload, options) {
      const payload = getPayload();
      const bootstrapScriptContent =
        await import.meta.viteRsc.loadBootstrapScriptContent('index');

      return renderToReadableStream(
        <RSCStaticRouter getPayload={getPayload} />,
        {
          ...options,
          bootstrapScriptContent,
          formState: await payload.formState,
        }
      );
    },
  });
}

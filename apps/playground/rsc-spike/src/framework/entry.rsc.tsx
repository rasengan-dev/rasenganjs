import {
  createTemporaryReferenceSet,
  decodeAction,
  decodeFormState,
  decodeReply,
  loadServerAction,
  renderToReadableStream,
} from '@vitejs/plugin-rsc/rsc';
import {
  unstable_matchRSCServerRequest as matchRSCServerRequest,
  type unstable_RSCPayload as RSCPayload,
} from 'react-router';

// What an action may carry as `rerender`: a page render or a redirect.
type RerenderPayload = Extract<RSCPayload, { type: 'render' | 'redirect' }>;
import { routes } from '../routes/config';
import { runInActionScope, type RevalidationScope } from './revalidate';

/**
 * Runs in the `rsc` environment. Matches the request against the route
 * config, runs loaders and actions, and answers with a Flight stream.
 * This is the part `createRequestHandler` would own in rasengan.
 */
function fetchServer(request: Request): Promise<Response> {
  return matchRSCServerRequest({
    createTemporaryReferenceSet,
    decodeAction,
    decodeFormState,
    decodeReply,
    loadServerAction,
    request,
    routes,
    generateResponse(match, options) {
      return new Response(renderToReadableStream(match.payload, options), {
        status: match.statusCode,
        headers: match.headers,
      });
    },
  });
}

/**
 * Builds the render payload of `pageUrl` as React Router would for a
 * client navigation, without serializing it: the payload object is
 * captured from `generateResponse`. With `routeIds`, only those routes
 * run their loader and render their element (React Router's `_routes`
 * parameter); the other matches come back with no element and the
 * browser keeps what it already shows for them.
 */
async function getRenderPayload(
  request: Request,
  routeIds: 'all' | Set<string>
): Promise<RerenderPayload> {
  const url = new URL(request.url);
  url.pathname = url.pathname.endsWith('/')
    ? `${url.pathname}_.rsc`
    : `${url.pathname}.rsc`;
  if (routeIds !== 'all')
    url.searchParams.set('_routes', [...routeIds].join(','));

  // Same cookies and authorization as the action, but a plain GET.
  const headers = new Headers(request.headers);
  headers.delete('content-type');
  headers.delete('content-length');
  headers.delete('rsc-action-id');

  let payload: RSCPayload | undefined;
  await matchRSCServerRequest({
    createTemporaryReferenceSet,
    request: new Request(url, { method: 'GET', headers }),
    routes,
    generateResponse(match) {
      payload = match.payload;
      return new Response(null);
    },
  });

  if (!payload || (payload.type !== 'render' && payload.type !== 'redirect')) {
    throw new Error('No render payload for the revalidation');
  }
  return payload;
}

/**
 * Server actions called from the browser (`rsc-action-id` header).
 * Unlike React Router, which always re-renders the whole page after an
 * action, nothing is re-rendered unless the action calls `revalidate()`.
 */
async function handleServerAction(
  request: Request,
  actionId: string
): Promise<Response> {
  // React Router refuses cross-origin actions; doing the action here
  // means doing that check here too.
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return new Response('Bad Request', { status: 400 });
  }

  const temporaryReferences = createTemporaryReferenceSet();
  const isForm = request.headers
    .get('content-type')
    ?.startsWith('multipart/form-data');
  const args = await decodeReply(
    isForm ? await request.formData() : await request.text(),
    { temporaryReferences }
  );
  const action = await loadServerAction(actionId);

  const scope: RevalidationScope = { routes: null };
  const actionResult = runInActionScope(scope, () =>
    Promise.resolve(action(...args))
  );

  try {
    await actionResult;
  } catch (error) {
    // A thrown redirect becomes a redirect payload, as in React Router.
    if (error instanceof Response && error.headers.has('location')) {
      const payload: RSCPayload = {
        type: 'redirect',
        status: error.status,
        location: error.headers.get('location')!,
        reload: false,
        replace: false,
        actionResult: undefined,
      };
      return flight(payload, temporaryReferences);
    }
    // Any other error rejects `actionResult` on the client.
  }

  const payload: RSCPayload = {
    type: 'action',
    actionResult,
    rerender: scope.routes
      ? getRenderPayload(request, scope.routes)
      : undefined,
  };
  return flight(payload, temporaryReferences);
}

function flight(payload: RSCPayload, temporaryReferences: unknown): Response {
  return new Response(
    renderToReadableStream(payload, { temporaryReferences }),
    {
      headers: { 'content-type': 'text/x-component' },
    }
  );
}

/**
 * The single request handler: `(Request) => Promise<Response>`, the
 * exact shape Futon's `fallback` expects. Server actions are handled
 * above; Flight requests (client navigations) are answered by
 * `fetchServer` alone; document requests go through ssr for HTML.
 */
export default async function handler(request: Request): Promise<Response> {
  const actionId = request.headers.get('rsc-action-id');
  if (request.method === 'POST' && actionId) {
    return handleServerAction(request, actionId);
  }

  const ssr = await import.meta.viteRsc.loadModule<
    typeof import('./entry.ssr')
  >('ssr', 'index');

  return ssr.generateHTML(request, await fetchServer(request));
}

if (import.meta.hot) {
  import.meta.hot.accept();
}

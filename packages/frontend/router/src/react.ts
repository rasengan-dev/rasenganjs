// The React bindings: the routing components, hooks and metadata (RFC-0018,
// section 9; ticket 13). The names are React Router's ([Decision 0029]).

// Routes and the provider
export type { ReactRoute } from './react/route.js';
export {
  mapRouteProperties,
  createBrowserRouter,
  createMemoryRouter,
} from './react/route.js';
export { createStaticRouter } from './react/static-router.js';
export type { StaticRouterInit } from './react/static-router.js';
export { createReactRoutes } from './react/rasengan/routes.js';
export {
  RouterProvider,
  DEFAULT_PENDING_DELAY,
} from './react/router-provider.js';
export type { RouterProviderProps } from './react/router-provider.js';
export type { RouterErrorHandler, RouterErrorInfo } from './react/context.js';

// Components
export { Link, NavLink, useLinkClickHandler } from './react/link.js';
export type {
  LinkProps,
  NavLinkProps,
  NavLinkRenderProps,
  PrefetchBehavior,
} from './react/link.js';
export {
  Navigate,
  Outlet,
  Await,
  ScrollRestoration,
} from './react/components.js';
export type {
  NavigateProps,
  AwaitProps,
  ScrollRestorationProps,
} from './react/components.js';

// Hooks
export {
  useLocation,
  useNavigationType,
  useNavigate,
  useParams,
  useSearchParams,
  createSearchParams,
  useMatch,
  useMatches,
  useHref,
  useResolvedPath,
  useOutlet,
  useOutletContext,
  useNavigation,
  useLoaderData,
  useRouteLoaderData,
  useRouteError,
  useRevalidator,
  useBlocker,
  useBeforeUnload,
  useAsyncValue,
  useAsyncError,
} from './react/hooks.js';
export type {
  NavigateFunction,
  NavigateOptions,
  RelativeRoutingType,
  SetURLSearchParams,
  UIMatch,
  URLSearchParamsInit,
} from './react/hooks.js';
export { isRouteErrorResponse } from './model/route-error-response.js';

// The components `rasengan` renders, moved from its `routing/` folder
export {
  ErrorBoundary,
  routeErrorMessage,
  toError,
} from './react/rasengan/error-boundary.js';
export {
  RasenganPageComponent,
  NotFoundPageComponent,
} from './react/rasengan/pages.js';
export { HydrationFallback } from './react/rasengan/fallback.js';
export { MetadataProvider } from './react/rasengan/metadata-provider.js';

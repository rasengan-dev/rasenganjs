// Imports
import { defineConfig } from './core/config/utils/define-config.js';

// Exports
export { defineConfig };

// The router: applications import it from `rasengan` ([Decision 0025])
export {
  RouterComponent,
  defineRouter,
  defineRoutesGroup,
  defineStaticPaths,
  flatRoutes,
  // The former name of the router's `listPaths()`
  listPaths as getAllRoutesPath,
  defineLoader,
  defineClientLoader,
  redirect,
  notFound,
  href,
  generatePath,
  matchPath,
} from '@rasenganjs/router';
export type {
  Metadata,
  MetadataWithoutTitleAndDescription,
  LayoutComponent,
  PageComponent,
  MDXPageComponent,
  LoaderOptions,
  LoaderResponse,
  LoaderArgs,
  LoaderResult,
  ClientLoader,
  ClientLoaderArgs,
  PageProps,
  ReactComponentProps,
  Register,
  TemplateProps,
} from '@rasenganjs/router';
export {
  Await,
  Link,
  Navigate,
  NavLink,
  Outlet,
  ScrollRestoration,
  isRouteErrorResponse,
  useBeforeUnload,
  useBlocker,
  useHref,
  useLoaderData,
  useLocation,
  useMatch,
  useMatches,
  useNavigate,
  useNavigation,
  useOutletContext,
  useParams,
  useResolvedPath,
  useRevalidator,
  useRouteError,
  useRouteLoaderData,
  useSearchParams,
} from '@rasenganjs/router/react';

// Export types
export type {
  AppConfig,
  AppConfigFunction,
  AppConfigFunctionAsync,
  OptimizedAppConfig,
} from './core/config/type.js';
export type { AppProps } from './core/index.js';
export type * from './server/build/manifest.js';

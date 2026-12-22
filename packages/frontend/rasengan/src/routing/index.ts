export type {
  Metadata,
  MetadataWithoutTitleAndDescription,
  LayoutComponent,
  PageComponent,
  MDXPageComponent,
  LoaderOptions,
  LoaderResponse,
  ReactComponentProps,
  TemplateProps,
} from './types.js';
export {
  defineRouter,
  defineRoutesGroup,
  defineStaticPaths,
  flatRoutes,
  getAllRoutesPath,
} from './utils/index.js';
export {
  RouterComponent,
  redirect,
  notFound,
  defineLoader,
  href,
} from '@rasenganjs/router';
export type {
  LoaderArgs,
  LoaderResult,
  PageProps,
  Register,
} from '@rasenganjs/router';
// The routing engine: React Router, or the router's own with
// `sageMode.router: 'rasengan'` (RFC-0018, ticket 15)
export {
  Link,
  ScrollRestoration,
  Outlet,
  useLocation,
  useNavigate,
  useNavigation,
  useParams,
  useSearchParams,
  useFetcher,
  useMatch,
  useLoaderData,
  useRouteLoaderData,
  useRouteError,
  isRouteErrorResponse,
  useRoutes,
  useResolvedPath,
  matchRoutes,
  generatePath,
  matchPath,
  createRoutesFromChildren,
  generateRoutes,
  Navigate,
  NavLink,
} from './engine/react-router.js';

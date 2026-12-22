// What `rasengan` gives applications from the routing engine, with
// `sageMode.router: 'rasengan'`: the router of `@rasenganjs/router`. Read by the
// build in place of `./react-router.ts`: same names (RFC-0018, ticket 15).
export {
  Link,
  NavLink,
  Navigate,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigate,
  useNavigation,
  useParams,
  useSearchParams,
  useMatch,
  useResolvedPath,
  useLoaderData,
  useRouteLoaderData,
  useRouteError,
  isRouteErrorResponse,
} from '@rasenganjs/router/react';
export { matchRoutes, generatePath, matchPath } from '@rasenganjs/router';

/** An export of React Router that the router does not have ([Decision 0028]). */
function unavailable(name: string, instead: string) {
  return (): never => {
    throw new Error(
      `[rasengan] ${name}() does not exist with sageMode.router: 'rasengan'. ${instead}`
    );
  };
}

export const useFetcher = unavailable(
  'useFetcher',
  'Load data in a route loader, or call an API route.'
);
export const useRoutes = unavailable(
  'useRoutes',
  'Declare the routes in the router of the application.'
);
export const createRoutesFromChildren = unavailable(
  'createRoutesFromChildren',
  'Declare the routes in the router of the application.'
);
export const generateRoutes = unavailable(
  'generateRoutes',
  'Use compileRouter() of @rasenganjs/router to read the route tree.'
);

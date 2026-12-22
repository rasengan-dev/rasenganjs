// What `rasengan` gives applications from the routing engine: React Router, the
// default. With `sageMode.router: 'rasengan'`, the build reads `./rasengan.ts`
// in place of this file (`core/plugins/router-engine.ts`), which must export
// the same names. RFC-0018, ticket 16 removes this file.
//
// The types are those of this file for both engines: React Router's, with the
// destinations and the params checked against `Register` (loose while the
// application registers nothing).
import type { FunctionComponent } from 'react';
import {
  Navigate as ReactRouterNavigate,
  NavLink as ReactRouterNavLink,
  useLoaderData as useReactRouterLoaderData,
  useNavigate as useReactRouterNavigate,
  useParams as useReactRouterParams,
  useRouteLoaderData as useReactRouterRouteLoaderData,
  type LinkProps as ReactRouterLinkProps,
  type NavigateOptions,
  type NavigateProps as ReactRouterNavigateProps,
  type NavLinkProps as ReactRouterNavLinkProps,
} from 'react-router';
import type { LinkTo, NavigateTo } from '@rasenganjs/router';
import type {
  useLoaderData as UseLoaderData,
  useParams as UseParams,
  useRouteLoaderData as UseRouteLoaderData,
} from '@rasenganjs/router/react';
import { CustomLink } from '../components/index.js';

export {
  Outlet,
  useLocation,
  useNavigation,
  useSearchParams,
  useFetcher,
  useMatch,
  useRoutes,
  useResolvedPath,
  useRouteError,
  isRouteErrorResponse,
  matchRoutes,
  generatePath,
  matchPath,
  createRoutesFromChildren,
} from 'react-router';
export { ScrollRestoration } from '../components/index.js';
export { generateRoutes } from '../utils/generate-routes.js';

export type LinkProps = Omit<ReactRouterLinkProps, 'to'> & { to: LinkTo };
export const Link = CustomLink as FunctionComponent<LinkProps>;

export type NavLinkProps = Omit<ReactRouterNavLinkProps, 'to'> & {
  to: LinkTo;
};
export const NavLink =
  ReactRouterNavLink as unknown as FunctionComponent<NavLinkProps>;

export type NavigateProps = Omit<ReactRouterNavigateProps, 'to'> & {
  to: NavigateTo;
};
export const Navigate = ReactRouterNavigate as FunctionComponent<NavigateProps>;

export interface NavigateFunction {
  (to: NavigateTo, options?: NavigateOptions): void | Promise<void>;
  (delta: number): void | Promise<void>;
}
export const useNavigate = useReactRouterNavigate as () => NavigateFunction;

export const useParams = useReactRouterParams as typeof UseParams;
export const useLoaderData = useReactRouterLoaderData as typeof UseLoaderData;
export const useRouteLoaderData =
  useReactRouterRouteLoaderData as typeof UseRouteLoaderData;

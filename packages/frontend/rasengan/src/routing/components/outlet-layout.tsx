import { Outlet } from 'react-router';
import type { LayoutComponent } from '../types.js';

/**
 * Renders the child route through React Router. Used in place of the router's
 * `DefaultLayout`, which is only a marker (RFC-0018, ticket 02).
 */
export const OutletLayout: LayoutComponent = () => <Outlet />;

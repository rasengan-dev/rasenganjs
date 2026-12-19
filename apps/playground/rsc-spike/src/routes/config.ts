import type { unstable_RSCRouteConfig as RSCRouteConfig } from 'react-router';

/**
 * What a `generateRSCRoutes(AppRouter)` in rasengan would have to
 * produce from a `RouterComponent`: plain objects with an id, a path
 * and a lazy import of the route module (evaluated in the rsc graph).
 */
export const routes: RSCRouteConfig = [
  {
    id: 'root',
    path: '',
    lazy: () => import('./root/route'),
    children: [
      { id: 'home', index: true, lazy: () => import('./home/route') },
      { id: 'about', path: 'about', lazy: () => import('./about/route') },
      { id: 'user', path: 'users/:id', lazy: () => import('./user/route') },
    ],
  },
];

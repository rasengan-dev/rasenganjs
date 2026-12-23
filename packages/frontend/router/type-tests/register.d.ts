// Written by hand, in the shape `rasengan typegen` will generate.
import 'framework';

declare module 'framework' {
  interface Register {
    pages: {
      '/': { params: {} };
      '/about': { params: {} };
      '/users/:id': { params: { id: string } };
      '/users/:id/posts/:post': { params: { id: string; post: string } };
      '/blog/:year?': { params: { year?: string } };
      '/shop/_/:lang?/cart': { params: { lang?: string } };
      '/settings/edit?': { params: {} };
      '/feed/:name.xml': { params: { name: string } };
      '/docs/*': { params: { '*': string } };
    };
    routeModules: {
      'users/[id]': typeof import('./pages/user');
      about: { default: () => null };
    };
  }
}

import Router from 'virtual:rasengan/router';
import { NotFound } from '@/components/NotFound';

// The router built from `_routes/`, with a not-found page of our own
export default Router.then((router) => {
  router.notFoundComponent = NotFound;
  return router;
});

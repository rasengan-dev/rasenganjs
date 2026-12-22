// What `rasengan typegen` will write one day (RFC-0018, section 10): it types
// `<Link to>`, `href()`, `useParams()` and `useRouteLoaderData()`. Written by
// hand for now, so add a line here with each new page.
import 'rasengan';

declare module 'rasengan' {
  interface Register {
    pages: {
      '/': { params: {} };
      '/missions': { params: {} };
      '/missions/new': { params: {} };
      '/missions/:id': { params: { id: string } };
      '/squad': { params: {} };
      '/squad/:name': { params: { name: string } };
      '/vault': { params: {} };
      '/gate': { params: {} };
      '/cargo': { params: {} };
      '/trials': { params: {} };
      '/trials/:kind': { params: { kind: string } };
    };
    routeModules: {
      layout: typeof import('./app/_routes/layout');
      'missions/index': typeof import('./app/_routes/missions/index.page');
      'missions/[id]': typeof import('./app/_routes/missions/[id].page');
      'squad/layout': typeof import('./app/_routes/squad/layout');
      'squad/[name]': typeof import('./app/_routes/squad/[name].page');
      'vault/index': typeof import('./app/_routes/vault/index.page');
      'cargo/index': typeof import('./app/_routes/cargo/index.page');
      'trials/[kind]': typeof import('./app/_routes/trials/[kind].page');
    };
  }
}

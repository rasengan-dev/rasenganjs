// A rasengan-style page: a loader on the server and a client component
// that reads the data with useLoaderData. The migration path for
// existing pages.
export async function loader() {
  return { message: 'données du loader', at: new Date().toISOString() };
}

// meta is passed as-is into the Flight payload, so it must be a client
// reference: it lives in the 'use client' module.
export { default, meta } from './page';

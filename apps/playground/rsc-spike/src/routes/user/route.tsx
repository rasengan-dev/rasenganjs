import { data, redirect, type LoaderFunctionArgs } from 'react-router';

export async function loader({ params }: LoaderFunctionArgs) {
  if (params.id === '0') throw redirect('/users/1');
  if (params.id === '404')
    throw data(null, { status: 404, statusText: 'Not Found' });
  return { id: params.id, name: `Utilisateur ${params.id}` };
}

export { meta } from './meta';

// Server component receiving loaderData as a prop.
export default function User({
  loaderData,
}: {
  loaderData: { id: string; name: string };
}) {
  return (
    <main>
      <h1 id="user">{loaderData.name}</h1>
    </main>
  );
}

import {
  defineLoader,
  redirect,
  useRevalidator,
  type PageProps,
} from 'rasengan';
import { Stamp } from '@/components/Stamp';
import { SERVER_ONLY_MARKER } from '@/server/desk';
import { readCookie, trace } from '@/server/trace';

export const loader = defineLoader(async (args) => {
  // Anyone can request /vault.data: the check belongs in the loader
  if (readCookie(args.request, 'gate') !== 'open') throw redirect('/gate');

  return {
    props: {
      trace: await trace('vault/index', args, 300),
      secretLength: SERVER_ONLY_MARKER.length,
    },
  };
});

export default function Vault({
  secretLength,
  trace,
}: PageProps<typeof loader>) {
  const { revalidate } = useRevalidator();

  async function lock() {
    await fetch('/api/gate', { method: 'DELETE' });
    // The loader of this page runs again, and sends us back to the gate
    await revalidate();
  }

  return (
    <div className="page narrow">
      <h1>The vault is open</h1>
      <p className="lead">
        The loader read a secret of {secretLength} characters and sent only its
        length. The secret, and the code that reads it, are not in the browser.
      </p>
      <button type="button" className="button" onClick={lock}>
        Lock the vault
      </button>
      <Stamp trace={trace} />
    </div>
  );
}

Vault.metadata = {
  title: 'Vault',
  description: 'A page whose loader checks a cookie.',
};

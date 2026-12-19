'use client';

import { useState } from 'react';
import { useLoaderData } from 'react-router';

export function meta() {
  return [{ title: 'À propos' }];
}

export default function About() {
  const data = useLoaderData() as { message: string; at: string };
  const [open, setOpen] = useState(false);
  return (
    <main>
      <h1>À propos (composant client)</h1>
      <p id="loader">{data.message}</p>
      <button id="toggle" onClick={() => setOpen((o) => !o)}>
        {open ? 'ouvert' : 'fermé'}
      </button>
    </main>
  );
}

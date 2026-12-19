'use client';

import type { MetaArgs } from 'react-router';

// A meta function must reach the browser, so it is a client reference.
export function meta({ loaderData }: MetaArgs) {
  const data = loaderData as { name: string } | undefined;
  return [{ title: data?.name ?? 'Utilisateur' }];
}

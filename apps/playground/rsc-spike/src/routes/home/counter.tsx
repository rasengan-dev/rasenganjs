'use client';

import { useState, useTransition } from 'react';
import { like, likeAndRefreshAll, likeAndRefreshPage } from './actions';

// Client component: receives serializable props from a server component
// and calls server actions with three revalidation scopes.
export function Counter({
  initial,
  initialLikes,
}: {
  initial: number;
  initialLikes: number;
}) {
  const [count, setCount] = useState(initial);
  const [likes, setLikes] = useState(initialLikes);
  const [pending, startTransition] = useTransition();

  const call = (action: () => Promise<number>) =>
    startTransition(async () => setLikes(await action()));

  return (
    <div className="card">
      <button id="inc" onClick={() => setCount((c) => c + 1)}>
        count: <span id="count">{count}</span>
      </button>{' '}
      likes (client): <span id="likes">{likes}</span>{' '}
      <button id="like" disabled={pending} onClick={() => call(like)}>
        like
      </button>{' '}
      <button
        id="like-page"
        disabled={pending}
        onClick={() => call(likeAndRefreshPage)}
      >
        like + revalidate(&apos;home&apos;)
      </button>{' '}
      <button
        id="like-all"
        disabled={pending}
        onClick={() => call(likeAndRefreshAll)}
      >
        like + revalidate()
      </button>
    </div>
  );
}

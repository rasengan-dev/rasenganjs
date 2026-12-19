'use server';

import { revalidate } from '../../framework/revalidate';

let likes = 0;

// Server action: runs only in the rsc environment, called from the
// client through the callback set in entry.browser.tsx. It returns its
// result and re-renders nothing.
export async function like() {
  likes += 1;
  return likes;
}

// Same mutation, then re-render the `home` route only: the root layout
// is not rendered again.
export async function likeAndRefreshPage() {
  likes += 1;
  revalidate('home');
  return likes;
}

// Same mutation, then re-render every route of the page (React Router's
// default behavior).
export async function likeAndRefreshAll() {
  likes += 1;
  revalidate();
  return likes;
}

export async function getLikes() {
  return likes;
}

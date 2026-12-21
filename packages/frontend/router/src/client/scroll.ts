/*
 * Applying the scroll of a committed navigation to the page (RFC-0018,
 * section 8; ticket 12). Adapted from React Router 8.5.5
 * (packages/react-router/lib/dom/lib.tsx, useScrollRestoration),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */

import type { Location } from './history.js';

/** What `applyScroll()` reads of the state of the engine. */
export interface ScrollState {
  location: Location;
  restoreScrollPosition: number | false | null;
  preventScrollReset: boolean;
}

/**
 * Scrolls the page after a navigation was committed: back to the saved
 * position on a back or forward navigation, to the element the hash names,
 * or to the top, unless the navigation asked to keep the scroll
 * (`preventScrollReset`). `false` leaves the scroll as it is: the server
 * rendered the page, or the data was only revalidated. With a `container`,
 * the positions are those of that element instead of the window.
 */
export function applyScroll(
  state: ScrollState,
  window: Window,
  container?: HTMLElement | null
): void {
  const { restoreScrollPosition, preventScrollReset, location } = state;
  const scrollTo = (top: number) =>
    container ? container.scrollTo(0, top) : window.scrollTo(0, top);

  if (restoreScrollPosition === false) return;

  if (typeof restoreScrollPosition === 'number') {
    scrollTo(restoreScrollPosition);
    return;
  }

  if (location.hash) {
    let id = location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // A malformed hash is looked for as it is
    }
    const element = window.document.getElementById(id);
    if (element) {
      element.scrollIntoView();
      return;
    }
  }

  if (preventScrollReset) return;

  scrollTo(0);
}

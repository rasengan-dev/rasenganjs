// @vitest-environment jsdom
// A link to a section, in an application without <ScrollRestoration> (RFC-0018,
// ticket 15).
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Link, ScrollRestoration } from '../../react.js';
import { flush, renderRoutes } from './render.js';

const scrolled: string[] = [];

beforeEach(() => {
  scrolled.length = 0;
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id);
  };
  window.scrollTo = vi.fn() as any;
});
afterEach(() => document.body.replaceChildren());

const page = (restoration: boolean, props = {}) => [
  {
    id: 'page',
    path: '/',
    Component: () => (
      <>
        {restoration ? <ScrollRestoration /> : null}
        <Link to="#part" {...props}>
          Part
        </Link>
        <Link to="#missing">Missing</Link>
        <h2 id="part">Part</h2>
      </>
    ),
  },
];

async function click(container: HTMLElement, index: number) {
  act(() => container.querySelectorAll('a')[index]!.click());
  await flush();
}

it('scrolls to the section', async () => {
  const { container } = renderRoutes(page(false));
  expect(scrolled).toEqual([]);
  await click(container, 0);
  expect(scrolled).toEqual(['part']);
});

it('leaves the scroll when the section does not exist, or the link keeps it', async () => {
  const { container } = renderRoutes(page(false, { preventScrollReset: true }));
  await click(container, 1);
  await click(container, 0);
  expect(scrolled).toEqual([]);
  expect(window.scrollTo).not.toHaveBeenCalled();
});

it('leaves it to <ScrollRestoration> when there is one', async () => {
  const { container } = renderRoutes(page(true));
  await click(container, 0);
  expect(scrolled).toEqual(['part']);
});

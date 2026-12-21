// Rendering helpers for the tests of the React bindings, in the DOM of the
// `jsdom` test environment: the same `act()` and `createRoot()` that React
// Testing Library wraps.
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  createMemoryRouter,
  RouterProvider,
  type ReactRoute,
  type RouterProviderProps,
} from '../../react.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

export interface Rendered {
  container: HTMLElement;
  root: Root;
  /** The text of the container, spaces collapsed. */
  text(): string;
  unmount(): void;
}

export function render(ui: ReactElement): Rendered {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(ui));
  return rendered(container, root);
}

/**
 * Renders in an awaited `act()`: needed when the first render suspends (an
 * `<Await>`), or React never retries the suspended tree inside later `act()` calls.
 */
export async function renderAsync(ui: ReactElement): Promise<Rendered> {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(ui));
  return rendered(container, root);
}

function rendered(container: HTMLElement, root: Root): Rendered {
  return {
    container,
    root,
    text: () => (container.textContent ?? '').replace(/\s+/g, ' ').trim(),
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
  };
}

/** Renders the routes in a memory router, in an awaited `act()`. */
export async function renderRoutesAsync(
  routes: ReactRoute[],
  options: Parameters<typeof createMemoryRouter>[1] = {}
) {
  const router = createMemoryRouter(routes, options);
  const rendered = await renderAsync(<RouterProvider router={router} />);
  return { router, ...rendered };
}

/** Renders the routes in a memory router; returns the router too. */
export function renderRoutes(
  routes: ReactRoute[],
  options: Parameters<typeof createMemoryRouter>[1] = {},
  props: Omit<RouterProviderProps, 'router'> = {}
) {
  const router = createMemoryRouter(routes, options);
  const rendered = render(<RouterProvider router={router} {...props} />);
  return { router, ...rendered };
}

/** Lets promises settle and React commit what they changed. */
export async function flush(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  });
}

/** A left click, as a user's. */
export function click(element: Element, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    button: 0,
    ...init,
  });
  act(() => {
    element.dispatchEvent(event);
  });
  return event;
}

export function createDeferred<T = unknown>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export { act };

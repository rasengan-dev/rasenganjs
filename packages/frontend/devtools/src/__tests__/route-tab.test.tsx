// @vitest-environment jsdom
// The Route tab (RFC-0019, section 5, ticket 11), mounted with a router whose
// state the test sets.
import type { CompiledRoute } from '@rasenganjs/router';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DevtoolsApp } from '../index.js';
import { PREFERENCES_KEY } from '../ui/preferences.js';
import { fakeBridge, mount } from './fake-bridge.js';

const ROUTES: CompiledRoute[] = [
  {
    id: 'layout',
    type: 'layout',
    path: '/',
    fullPath: '/',
    children: [
      { id: 'index', type: 'page', index: true, fullPath: '/' },
      {
        id: 'squad/layout',
        type: 'layout',
        path: 'squad',
        fullPath: '/squad',
        source: '/src/app/_routes/squad/layout.tsx',
        children: [
          { id: 'squad/index', type: 'page', index: true, fullPath: '/squad' },
          {
            id: 'squad/[name]',
            type: 'page',
            path: ':name',
            fullPath: '/squad/:name',
            source: '/src/app/_routes/squad/[name].page.tsx',
          },
        ],
      },
      { id: '*', type: 'not-found', path: '*', fullPath: '/*' },
    ],
  },
];

/** A router on `/squad/Kaede`, whose matches share one parameters object. */
function fakeApp() {
  const params = { name: 'Kaede' };
  const state = {
    location: { pathname: '/squad/Kaede', search: '', hash: '' },
    matches: ['layout', 'squad/layout', 'squad/[name]'].map((id) => ({
      route: { id },
      params,
    })),
    loaderData: {
      layout: { missionCount: 6 },
      'squad/layout': { members: ['Kaede', 'Ren'] },
      'squad/[name]': { member: { name: 'Kaede', title: 'Captain' } },
    },
    errors: null,
    navigation: { state: 'idle' },
    revalidation: 'idle',
  };
  const router = {
    state,
    basename: '/',
    subscribe: () => () => {},
    navigate: vi.fn().mockResolvedValue(undefined),
    revalidate: vi.fn().mockResolvedValue(undefined),
  };
  const app = {
    router,
    routes: ROUTES,
    mode: 'server',
    version: '2.0.0',
  } as unknown as DevtoolsApp;
  return { app, router };
}

/** Mounts the devtools on the Route tab, with the durations of the document. */
function mountRoute() {
  const document = {
    serverTiming: [
      { name: 'loader', description: 'layout', duration: 41 },
      { name: 'loader', description: 'squad%2Flayout', duration: 250.1 },
      { name: 'loader', description: 'squad%2F%5Bname%5D', duration: 701.4 },
    ],
  } as unknown as PerformanceEntry;
  vi.spyOn(performance, 'getEntriesByType').mockImplementation((type) =>
    type === 'navigation' ? [document] : []
  );
  localStorage.setItem(
    PREFERENCES_KEY,
    JSON.stringify({ panelOpen: true, tab: 'route' })
  );
  const fake = fakeBridge();
  const { app, router } = fakeApp();
  fake.setApp(app);
  const ui = mount(fake.bridge);
  const panel = ui.panel()!;
  const items = () =>
    [...panel.querySelectorAll('.rdt-branch-item')].map((item) =>
      item.textContent!.trim()
    );
  return { fake, ui, panel, router, items };
}

/** Types in a field as a person would: React reads the native value. */
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the Route tab', () => {
  it('says when the application has not started', () => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ panelOpen: true }));
    const ui = mount(fakeBridge().bridge);
    expect(ui.panel()!.textContent).toContain(
      'The application has not started'
    );
  });

  it('follows the application when it starts after the panel opened again', () => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ panelOpen: true }));
    const fake = fakeBridge();
    const ui = mount(fake.bridge);
    expect(ui.panel()!.querySelector('.rdt-panel-version')).toBeNull();
    fake.setApp(fakeApp().app);
    expect(ui.panel()!.querySelector('.rdt-panel-version')!.textContent).toBe(
      'rasengan 2.0.0, server rendering'
    );
    expect(ui.panel()!.querySelector('.rdt-branch-path')!.textContent).toBe(
      '/squad/Kaede'
    );
  });

  it('shows the matched branch, with where each loader ran and its duration', () => {
    const { panel, items } = mountRoute();
    expect(panel.querySelector('.rdt-branch-path')!.textContent).toBe(
      '/squad/Kaede'
    );
    expect(items()).toEqual([
      'layoutRan on the server for this pageserver41 ms',
      'squad/layoutRan on the server for this pageserver250 ms',
      'squad/[name]name = "Kaede"server701 ms',
    ]);
    expect(panel.querySelector('.rdt-branch-visit')!.textContent).toBe(
      'First page, rendered by the server'
    );
  });

  it('marks the matched routes in the tree, and opens a static page', () => {
    const { ui, panel, router } = mountRoute();
    const matched = [
      ...panel.querySelectorAll('.rdt-route-dot[data-matched]'),
    ].map((dot) => dot.nextElementSibling!.textContent);
    expect(matched).toEqual(['layout', 'squad/layout', 'squad/[name]']);
    // A page with a parameter, and the pages of the branch, cannot be opened
    expect(ui.button('Go to /squad/:name')).toBeUndefined();
    expect(ui.button('Go to /')).toBeDefined();

    ui.click('Go to /squad');
    expect(router.navigate).toHaveBeenCalledWith('/squad');
  });

  it('shows the details of the leaf, and of the route selected', () => {
    const { ui, panel, router } = mountRoute();
    const details = () => panel.querySelector('.rdt-route-details');
    expect(details()!.textContent).toContain('squad/[name]');
    expect(details()!.textContent).toContain(
      'Ran on the server for this page, 701 ms'
    );
    expect(details()!.textContent).toContain(
      'member: { name: "Kaede", title: "Captain" }'
    );

    const fetch = vi.fn().mockResolvedValue(new Response(''));
    vi.stubGlobal('fetch', fetch);
    ui.click('Open file');
    expect(fetch).toHaveBeenCalledWith(
      '/__open-in-editor?file=src%2Fapp%2F_routes%2Fsquad%2F%5Bname%5D.page.tsx'
    );

    // The Revalidate of the details reloads this route only
    ui.click('Revalidate this route');
    expect(router.revalidate).toHaveBeenCalledWith({
      routes: ['squad/[name]'],
    });

    act(() =>
      panel.querySelectorAll<HTMLButtonElement>('.rdt-branch-item')[0]!.click()
    );
    expect(details()!.textContent).toContain('missionCount: 6');
    // A route without a file has no "Open file"
    expect(ui.button('Open file')).toBeUndefined();

    ui.click('Close details');
    expect(details()).toBeNull();
  });

  it('follows the navigations the router reports', () => {
    const { fake, items, panel } = mountRoute();
    act(() => {
      fake.record(
        {
          type: 'loader',
          time: 10_000,
          routeId: 'layout',
          runsOn: 'server',
          outcome: 'kept',
        },
        {
          type: 'loader',
          time: 10_000,
          routeId: 'squad/layout',
          runsOn: 'browser',
          duration: 12.4,
          outcome: 'data',
        },
        {
          type: 'loader',
          time: 10_000,
          routeId: 'squad/[name]',
          runsOn: 'server',
          outcome: 'data',
        },
        {
          type: 'navigation',
          time: 10_000,
          duration: 738,
          from: '/squad/Ren',
          to: '/squad/Kaede',
          trigger: 'link',
          outcome: 'committed',
        }
      );
    });
    expect(items()).toEqual([
      'layoutData kept from the previous pagecached0 ms',
      'squad/layoutRan in the browserbrowser12 ms',
      // No data request in this test: no duration from the server
      'squad/[name]name = "Kaede"server',
    ]);
    expect(panel.querySelector('.rdt-branch-visit')!.textContent).toBe(
      'Navigation from /squad/Ren, 738 ms.'
    );
  });

  it('revalidates the page', () => {
    const { ui, router } = mountRoute();
    const button = [...ui.panel()!.querySelectorAll('.rdt-branch button')].find(
      (element) => element.textContent === 'Revalidate'
    )!;
    act(() => (button as HTMLButtonElement).click());
    expect(router.revalidate).toHaveBeenCalledWith();
  });

  it('shows which route would answer a URL', () => {
    const { panel } = mountRoute();
    const field = panel.querySelector<HTMLInputElement>('.rdt-route-test')!;
    const result = () =>
      panel.querySelector('.rdt-route-test-result')?.textContent;

    type(field, 'http://localhost:3000/squad/Ren?tab=stats');
    expect(result()).toBe('Answered by squad/[name], name = "Ren".');
    const tested = [...panel.querySelectorAll('.rdt-route-dot[data-tested]')];
    expect(tested.map((dot) => dot.nextElementSibling!.textContent)).toEqual([
      'layout',
      'squad/layout',
      'squad/[name]',
    ]);

    type(field, '/nowhere');
    expect(result()).toBe('Answered by its not-found route, * = "nowhere".');

    // Escape empties the field, and leaves the panel open
    act(() => {
      field.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          bubbles: true,
          cancelable: true,
        })
      );
    });
    expect(field.value).toBe('');
    expect(result()).toBeUndefined();
    expect(panel.isConnected).toBe(true);
  });

  it('moves between the tabs with the arrow keys', () => {
    const { ui, panel } = mountRoute();
    const route = panel.querySelector<HTMLElement>('#rdt-tab-route')!;
    act(() => {
      route.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    const timeline = ui.panel()!.querySelector('#rdt-tab-timeline')!;
    expect(timeline.getAttribute('aria-selected')).toBe('true');
    expect(ui.focused()).toBe(timeline);

    // Round: left from the first tab goes to the last
    const press = (key: string) =>
      act(() => {
        ui.focused()!.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true })
        );
      });
    press('ArrowLeft');
    press('ArrowLeft');
    const errors = ui.panel()!.querySelector('#rdt-tab-errors')!;
    expect(errors.getAttribute('aria-selected')).toBe('true');
  });

  it('changes the width of the route tree, and keeps it', () => {
    const { panel } = mountRoute();
    const route = panel.querySelector<HTMLElement>('.rdt-route')!;
    const edge = panel.querySelector<HTMLElement>(
      '[role="separator"][aria-label="Width of the route tree"]'
    )!;
    const width = () => route.style.getPropertyValue('--rdt-tree-width');
    const kept = () =>
      JSON.parse(localStorage.getItem(PREFERENCES_KEY)!).routeTreeWidth;
    const key = (init: KeyboardEventInit) =>
      act(() => {
        edge.dispatchEvent(
          new KeyboardEvent('keydown', { bubbles: true, ...init })
        );
      });

    expect(width()).toBe('340px');
    key({ key: 'ArrowRight' });
    expect(width()).toBe('356px');
    key({ key: 'ArrowLeft', shiftKey: true });
    expect(width()).toBe('292px');
    expect(kept()).toBe(292);
    // Never narrower than the smallest width
    key({ key: 'Home' });
    expect(width()).toBe('200px');
    key({ key: 'ArrowLeft' });
    expect(width()).toBe('200px');
    // A double click gives back the default
    act(() => {
      edge.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    expect(width()).toBe('340px');
    expect(kept()).toBe(340);
  });
});

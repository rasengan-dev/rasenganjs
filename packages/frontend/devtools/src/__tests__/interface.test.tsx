// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BRIDGE_VERSION,
  mountDevtools,
  type DevtoolsBridge,
  type DevtoolsError,
} from '../index.js';
import { HOST_TAG } from '../mount.js';
import {
  buttonLabel,
  cornerAfterKey,
  nearestCorner,
} from '../ui/FloatingButton.js';
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  readPreferences,
} from '../ui/preferences.js';

beforeAll(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});

/** A bridge whose errors and router the test changes. */
function fakeBridge() {
  const listeners = new Set<() => void>();
  let errors: readonly DevtoolsError[] = [];
  let app: DevtoolsBridge['app'];
  const notify = () => listeners.forEach((listener) => listener());

  const bridge: DevtoolsBridge = {
    version: BRIDGE_VERSION,
    errors: {
      get entries() {
        return errors;
      },
      remove() {},
    },
    events: { entries: [], clear() {} },
    get app() {
      return app;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  return {
    bridge,
    setErrors(count: number) {
      errors = Array.from({ length: count }, (_, index) => ({
        id: index + 1,
        source: 'runtime' as const,
        blocking: false,
        error: new Error(`error ${index}`),
        count: 1,
        time: 0,
      }));
      notify();
    },
    setApp(value: DevtoolsBridge['app']) {
      app = value;
      notify();
    },
  };
}

/** A router with only what the interface reads: its state and `subscribe()`. */
function fakeRouter() {
  const listeners = new Set<(state: unknown) => void>();
  const router = {
    state: {
      navigation: { state: 'idle' } as {
        state: string;
        location?: { pathname: string; search: string };
      },
      revalidation: 'idle',
      location: { pathname: '/', search: '' },
    },
    subscribe(listener: (state: unknown) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    router,
    navigate(state: 'idle' | 'loading', pathname = '/squad') {
      router.state = {
        ...router.state,
        navigation:
          state === 'loading'
            ? { state, location: { pathname, search: '' } }
            : { state },
      };
      listeners.forEach((listener) => listener(router.state));
    },
  };
}

const unmounts: (() => void)[] = [];

function mount(bridge: DevtoolsBridge) {
  act(() => {
    unmounts.push(mountDevtools(bridge));
  });
  const host = document.querySelector(HOST_TAG)!;
  return {
    host,
    button: () => host.shadowRoot!.querySelector('button')!,
  };
}

afterEach(() => {
  act(() => unmounts.splice(0).forEach((unmount) => unmount()));
  document.body.innerHTML = '';
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('mountDevtools()', () => {
  it('puts a Shadow DOM at the end of <body>, with the button inside', () => {
    document.body.innerHTML = '<div id="root"></div>';
    const { host, button } = mount(fakeBridge().bridge);

    expect(document.body.lastElementChild).toBe(host);
    expect(host.shadowRoot!.querySelector('style')!.textContent).toContain(
      '.rdt-fab'
    );
    expect(button().getAttribute('aria-label')).toBe('Rasengan.js devtools');
    expect(button().dataset.state).toBe('idle');
  });

  it('keeps the styles of the application off the host', () => {
    const { host } = mount(fakeBridge().bridge);
    const style = host.getAttribute('style')!;
    expect(style).toContain('all: initial !important');
    expect(style).toContain('display: block !important');
  });

  it('mounts once, and removes everything when asked', () => {
    const { bridge } = fakeBridge();
    mount(bridge);
    mount(bridge);
    expect(document.querySelectorAll(HOST_TAG)).toHaveLength(1);

    act(() => unmounts.splice(0).forEach((unmount) => unmount()));
    expect(document.querySelector(HOST_TAG)).toBeNull();
  });

  it('goes back to <body> when the application replaces its content', async () => {
    const { host } = mount(fakeBridge().bridge);
    document.body.innerHTML = '<main>new page</main>';
    // MutationObserver calls back in a microtask
    await Promise.resolve();
    expect(host.isConnected).toBe(true);
    expect(document.body.lastElementChild).toBe(host);
  });

  it('turns red with the count when there are errors, and says it', () => {
    const fake = fakeBridge();
    const { button } = mount(fake.bridge);

    act(() => fake.setErrors(3));
    expect(button().dataset.state).toBe('errors');
    expect(button().getAttribute('aria-label')).toBe(
      'Rasengan.js devtools, 3 errors'
    );
    expect(button().querySelector('.rdt-badge')!.textContent).toBe('3');

    act(() => fake.setErrors(0));
    expect(button().dataset.state).toBe('idle');
    expect(button().querySelector('.rdt-badge')).toBeNull();
  });

  it('turns while the router navigates, once the application has started', () => {
    const fake = fakeBridge();
    const { button } = mount(fake.bridge);
    const { router, navigate } = fakeRouter();

    act(() =>
      fake.setApp({
        router: router as never,
        routes: [],
        mode: 'server',
        version: '',
      })
    );
    act(() => navigate('loading'));
    expect(button().dataset.state).toBe('loading');
    expect(button().getAttribute('aria-label')).toBe(
      'Rasengan.js devtools, loading'
    );

    act(() => navigate('idle'));
    expect(button().dataset.state).toBe('idle');
  });

  it('names where it goes once a load lasts', () => {
    vi.useFakeTimers();
    try {
      const fake = fakeBridge();
      const { button } = mount(fake.bridge);
      const { router, navigate } = fakeRouter();
      act(() =>
        fake.setApp({
          router: router as never,
          routes: [],
          mode: 'server',
          version: '',
        })
      );

      act(() => navigate('loading', '/squad/Kaede'));
      expect(button().hasAttribute('data-detailed')).toBe(false);

      act(() => vi.advanceTimersByTime(300));
      expect(button().hasAttribute('data-detailed')).toBe(true);
      expect(button().textContent).toContain('/squad/Kaede');
      expect(button().getAttribute('aria-label')).toBe(
        'Rasengan.js devtools, loading /squad/Kaede'
      );

      act(() => navigate('idle'));
      expect(button().hasAttribute('data-detailed')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves to another corner with the arrow keys, and keeps it', () => {
    const { button } = mount(fakeBridge().bridge);
    expect(button().dataset.corner).toBe('bottom-left');

    act(() => {
      button().dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })
      );
    });
    expect(button().dataset.corner).toBe('top-left');
    expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)!)).toMatchObject({
      position: 'top-left',
    });
  });

  it('starts in the corner kept from last time', () => {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({ position: 'top-left', theme: 'dark' })
    );
    const { host, button } = mount(fakeBridge().bridge);
    expect(button().dataset.corner).toBe('top-left');
    expect(
      host.shadowRoot!.querySelector<HTMLElement>('.rdt-root')!.dataset.theme
    ).toBe('dark');
  });

  it('writes a failure of the interface to the console, and shows nothing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { bridge } = fakeBridge();
    Object.defineProperty(bridge.errors, 'entries', {
      get() {
        throw new Error('broken bridge');
      },
    });

    const { host } = mount(bridge);
    expect(host.shadowRoot!.querySelector('button')).toBeNull();
    expect(
      error.mock.calls.some((call) =>
        String(call[0]).includes('The devtools failed')
      )
    ).toBe(true);
  });
});

describe('readPreferences()', () => {
  it('gives the defaults when nothing is kept', () => {
    expect(readPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('gives the defaults for a value that is not JSON', () => {
    localStorage.setItem(PREFERENCES_KEY, '{not json');
    expect(readPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it('keeps the values it knows, and replaces the others', () => {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({ position: 'top-left', theme: 'purple' })
    );
    expect(readPreferences()).toEqual({
      ...DEFAULT_PREFERENCES,
      position: 'top-left',
    });
  });

  it('gives the defaults when the storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(readPreferences()).toEqual(DEFAULT_PREFERENCES);
  });
});

describe('the floating button', () => {
  it('finds the nearest corner of a point', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);
    expect(nearestCorner(100, 100)).toBe('top-left');
    expect(nearestCorner(900, 100)).toBe('top-right');
    expect(nearestCorner(100, 700)).toBe('bottom-left');
    expect(nearestCorner(900, 700)).toBe('bottom-right');
  });

  it('follows the arrow keys from one corner to the next', () => {
    expect(cornerAfterKey('bottom-left', 'ArrowUp')).toBe('top-left');
    expect(cornerAfterKey('bottom-left', 'ArrowRight')).toBe('bottom-right');
    expect(cornerAfterKey('top-right', 'ArrowLeft')).toBe('top-left');
    expect(cornerAfterKey('top-right', 'ArrowDown')).toBe('bottom-right');
    expect(cornerAfterKey('top-right', 'Enter')).toBeUndefined();
  });

  it('says one error, and errors', () => {
    expect(buttonLabel('errors', 1)).toBe('Rasengan.js devtools, 1 error');
    expect(buttonLabel('errors', 2)).toBe('Rasengan.js devtools, 2 errors');
  });
});

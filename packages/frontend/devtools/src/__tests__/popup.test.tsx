// @vitest-environment jsdom
// The popup of blocking errors (RFC-0019, ticket 07, [Decision 0032]).
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BRIDGE_VERSION,
  mountDevtools,
  type DevtoolsBridge,
  type DevtoolsError,
  type ErrorSource,
} from '../index.js';
import { HOST_TAG } from '../mount.js';

beforeAll(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});

let nextId = 1;

/** A bridge whose errors the test sets. */
function fakeBridge() {
  const listeners = new Set<() => void>();
  let errors: readonly DevtoolsError[] = [];
  let app: DevtoolsBridge['app'];
  const notify = () => act(() => listeners.forEach((listener) => listener()));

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
    /** Adds an error, and gives its identifier. */
    add(
      source: ErrorSource,
      message: string,
      details: Partial<DevtoolsError> = {}
    ) {
      const entry: DevtoolsError = {
        id: nextId++,
        source,
        blocking: source !== 'runtime' && source !== 'hydration',
        error: new Error(message),
        count: 1,
        time: 0,
        ...details,
      };
      errors = [...errors, entry];
      notify();
      return entry.id;
    },
    /** Counts an error once more, as the bridge does for the same error. */
    again(id: number) {
      errors = errors.map((entry) =>
        entry.id === id ? { ...entry, count: entry.count + 1 } : entry
      );
      notify();
    },
    remove(id: number) {
      errors = errors.filter((entry) => entry.id !== id);
      notify();
    },
    setApp(value: DevtoolsBridge['app']) {
      app = value;
      notify();
    },
  };
}

const unmounts: (() => void)[] = [];

function mount(bridge: DevtoolsBridge) {
  act(() => {
    unmounts.push(mountDevtools(bridge));
  });
  const shadow = document.querySelector(HOST_TAG)!.shadowRoot!;
  const dialog = () => shadow.querySelector('dialog')!;
  return {
    shadow,
    dialog,
    isOpen: () => dialog().hasAttribute('open'),
    text: () => dialog().textContent ?? '',
    click(label: string) {
      const button = [...shadow.querySelectorAll('button')].find(
        (element) =>
          element.getAttribute('aria-label') === label ||
          element.textContent === label
      );
      if (!button) throw new Error(`No button "${label}"`);
      act(() => button.click());
    },
    clickFab() {
      act(() => shadow.querySelector<HTMLButtonElement>('.rdt-fab')!.click());
    },
  };
}

afterEach(() => {
  act(() => unmounts.splice(0).forEach((unmount) => unmount()));
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the popup', () => {
  it('opens for a blocking error, on that error', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    expect(popup.isOpen()).toBe(false);

    fake.add('render', 'first');
    fake.add('loader', 'second');
    expect(popup.isOpen()).toBe(true);
    expect(popup.text()).toContain('2 of 2');
    expect(popup.text()).toContain('Loader error');
    expect(popup.text()).toContain('second');

    popup.click('Previous error');
    expect(popup.text()).toContain('1 of 2');
    expect(popup.text()).toContain('first');
  });

  it('stays closed for an error that is not blocking', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('runtime', 'a handler threw');
    fake.add('hydration', 'the markup differs');
    expect(popup.isOpen()).toBe(false);
  });

  it('stays closed for the same error once closed, and opens for a new one', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    const id = fake.add('render', 'broken');

    popup.click('Close, the error stays');
    expect(popup.isOpen()).toBe(false);
    fake.again(id);
    expect(popup.isOpen()).toBe(false);

    fake.add('loader', 'another');
    expect(popup.isOpen()).toBe(true);
    expect(popup.text()).toContain('another');
  });

  it('closes with Escape', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('build', 'cannot transform');

    act(() => {
      popup.dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(popup.isOpen()).toBe(false);
  });

  it('closes by itself when the last blocking error leaves', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    const id = fake.add('render', 'broken');
    expect(popup.isOpen()).toBe(true);

    fake.remove(id);
    expect(popup.isOpen()).toBe(false);
  });

  it('gives the focus back to what had it', () => {
    document.body.innerHTML = '<input id="field" />';
    const field = document.getElementById('field') as HTMLInputElement;
    field.focus();

    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('render', 'broken');
    popup.click('Close, the error stays');
    expect(document.activeElement).toBe(field);
  });

  it('opens again from the button, on every error when none is blocking', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('runtime', 'a handler threw');

    popup.clickFab();
    expect(popup.isOpen()).toBe(true);
    expect(popup.text()).toContain('Runtime error');
    expect(popup.text()).toContain('a handler threw');
  });

  it('shows the response a loader threw, and loads the route again', () => {
    const fake = fakeBridge();
    const revalidate = vi.fn().mockResolvedValue(undefined);
    fake.setApp({
      router: {
        subscribe: () => () => {},
        state: {
          navigation: { state: 'idle' },
          revalidation: 'idle',
          errors: {
            'squad/layout': {
              status: 503,
              statusText: 'Service Unavailable',
              data: { reason: 'database stopped' },
              internal: false,
            },
          },
          matches: [
            { route: { id: 'layout' } },
            { route: { id: 'squad/layout' } },
            { route: { id: 'squad/[name]' } },
          ],
        },
        revalidate,
      } as never,
      routes: [
        {
          id: 'squad/layout',
          type: 'layout',
          fullPath: '/squad',
          source: 'src/app/_routes/squad/layout.tsx',
        },
      ],
      mode: 'server',
      version: '',
    });
    const popup = mount(fake.bridge);
    fake.add('loader', '503 Service Unavailable', { routeId: 'squad/layout' });

    expect(popup.text()).toContain('503 Service Unavailable');
    expect(popup.text()).toContain('database stopped');
    expect(popup.text()).toContain('in src/app/_routes/squad/layout.tsx');
    expect(popup.text()).not.toContain('Call stack');

    popup.click('Try again');
    expect(revalidate).toHaveBeenCalledWith({
      routes: ['squad/layout', 'squad/[name]'],
    });
  });

  it('copies the error for an agent', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('render', 'Cannot read properties of undefined', {
      routeId: 'squad/[name]',
      componentStack: '\n    at Member',
    });

    popup.click('Copy for an agent');
    await act(async () => {});
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain('Render error');
    expect(text).toContain('Message: Cannot read properties of undefined');
    expect(text).toContain('Route: squad/[name]');
    expect(text).toContain('at Member');
    expect(popup.text()).toContain('Copied');
  });

  it('shows the message as text, never as HTML', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('render', '<img src=x onerror=alert(1)>');
    expect(popup.dialog().querySelector('img')).toBeNull();
    expect(popup.text()).toContain('<img src=x onerror=alert(1)>');
  });
});

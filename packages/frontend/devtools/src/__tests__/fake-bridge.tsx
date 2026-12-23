// A bridge whose errors and application the tests set, and the devtools
// mounted on it, for the tests of the popup and of the panel.
import { act } from 'react';
import { afterEach, beforeAll, vi } from 'vitest';
import {
  BRIDGE_VERSION,
  mountDevtools,
  type MountOptions,
  type DevtoolsBridge,
  type DevtoolsError,
  type DevtoolsEvent,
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
export function fakeBridge() {
  const listeners = new Set<() => void>();
  let errors: readonly DevtoolsError[] = [];
  let events: readonly DevtoolsEvent[] = [];
  let app: DevtoolsBridge['app'];
  const notify = () => act(() => listeners.forEach((listener) => listener()));

  const bridge: DevtoolsBridge = {
    version: BRIDGE_VERSION,
    errors: {
      get entries() {
        return errors;
      },
      remove(id) {
        errors = errors.filter((entry) => entry.id !== id);
        notify();
      },
    },
    events: {
      get entries() {
        return events;
      },
      clear() {},
    },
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
    /** Records events, as the router reports them. */
    record(...added: DevtoolsEvent[]) {
      events = [...events, ...added];
      notify();
    },
    setApp(value: DevtoolsBridge['app']) {
      app = value;
      notify();
    },
  };
}

const unmounts: (() => void)[] = [];

export function mount(bridge: DevtoolsBridge, options?: MountOptions) {
  let unmountThis!: () => void;
  act(() => {
    unmountThis = mountDevtools(bridge, options);
    unmounts.push(unmountThis);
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
    fab: () => shadow.querySelector<HTMLButtonElement>('.rdt-fab'),
    panel: () => shadow.querySelector<HTMLElement>('.rdt-panel'),
    /** A button found by its label or its text. */
    button(label: string) {
      return [...shadow.querySelectorAll('button')].find(
        (element) =>
          element.getAttribute('aria-label') === label ||
          element.textContent === label
      );
    },
    /** The element with the focus, inside the Shadow DOM. */
    focused: () => shadow.activeElement,
    unmount() {
      act(() => unmounts.splice(unmounts.indexOf(unmountThis), 1)[0]?.());
    },
  };
}

afterEach(() => {
  act(() => unmounts.splice(0).forEach((unmount) => unmount()));
  document.body.innerHTML = '';
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

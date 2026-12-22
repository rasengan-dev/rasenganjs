import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BRIDGE_KEY,
  BRIDGE_VERSION,
  getBridge,
  mountDevtools,
  type DevtoolsBridge,
} from '../index.js';

const target = globalThis as { [BRIDGE_KEY]?: unknown };

const bridge: DevtoolsBridge = {
  version: BRIDGE_VERSION,
  errors: { entries: [], remove() {} },
  events: { entries: [], clear() {} },
  subscribe: () => () => {},
};

afterEach(() => {
  delete target[BRIDGE_KEY];
  vi.restoreAllMocks();
});

describe('getBridge()', () => {
  it('finds the bridge another copy of the package installed', () => {
    target[Symbol.for('rasengan.devtools') as typeof BRIDGE_KEY] = bridge;
    expect(getBridge()).toBe(bridge);
  });

  it('gives nothing, without a word, when there is no bridge', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(getBridge()).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });

  it.each([[2], [undefined]])(
    'refuses a bridge of version %s, and says so',
    (version) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      target[BRIDGE_KEY] = { ...bridge, version };

      expect(getBridge()).toBeUndefined();
      expect(error).toHaveBeenCalledOnce();
      expect(error.mock.calls[0]![0]).toContain(`gives version ${version}`);
    }
  );
});

describe('mountDevtools()', () => {
  it('works on the server, where there is no document', () => {
    expect(typeof document).toBe('undefined');
    expect(() => mountDevtools(bridge)()).not.toThrow();
  });
});

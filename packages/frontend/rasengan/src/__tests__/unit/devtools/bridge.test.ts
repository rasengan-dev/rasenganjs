// @vitest-environment jsdom
// The bridge of the devtools (RFC-0019, ticket 03): what it records, and how it
// keeps a failure of the devtools away from the application.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createBridge,
  firstStackFrame,
  MAX_EVENTS,
  readBridge,
  withBridge,
} from '../../../devtools/bridge.js';
import {
  installBridge,
  type HotContext,
  type InstalledBridge,
} from '../../../devtools/install.js';

/** A router with what the bridge reads: its state, `subscribe()`, `revalidate()`. */
function fakeRouter(matched: string[] = ['root']) {
  const subscribers = new Set<(state: any) => void>();
  const router = {
    state: stateOf(matched),
    subscribe(subscriber: (state: any) => void) {
      subscribers.add(subscriber);
      return () => void subscribers.delete(subscriber);
    },
    revalidate: vi.fn(async (_options?: { routes?: string[] }) => {}),
    /** Commits a new state, as the engine does. */
    commit(state: any) {
      router.state = state;
      for (const subscriber of subscribers) subscriber(state);
    },
  };
  return router;
}

/** A state of the engine, idle unless said otherwise. */
function stateOf(
  matched: string[],
  {
    errors = null,
    navigation = 'idle',
  }: { errors?: Record<string, unknown> | null; navigation?: string } = {}
) {
  return {
    matches: matched.map((id) => ({ route: { id } })),
    errors,
    navigation: { state: navigation },
    revalidation: 'idle',
  };
}

const notFoundAt = (path: string) => ({
  type: 'not-found' as const,
  time: 0,
  path,
});

describe('createBridge()', () => {
  it('counts the same error instead of adding it again', () => {
    const bridge = createBridge();
    const error = new Error('again');

    bridge.report(error, 'runtime');
    bridge.report(error, 'runtime');

    expect(bridge.errors.entries).toHaveLength(1);
    expect(bridge.errors.entries[0]).toMatchObject({ count: 2 });
  });

  it('tells errors apart by source, message and first stack frame', () => {
    const bridge = createBridge();
    const at = (frame: string) => {
      const error = new Error('same');
      error.stack = `Error: same\n    at ${frame}`;
      return error;
    };

    bridge.report(at('a (/src/a.ts:1:1)'), 'runtime');
    bridge.report(at('a (/src/a.ts:1:1)'), 'runtime');
    bridge.report(at('b (/src/b.ts:1:1)'), 'runtime');
    bridge.report(at('a (/src/a.ts:1:1)'), 'loader');

    expect(bridge.errors.entries.map(({ count }) => count)).toEqual([2, 1, 1]);
  });

  it('turns anything thrown into an error', () => {
    const bridge = createBridge();

    bridge.report('a string', 'runtime');
    bridge.report({ name: 'TypeError', message: 'from the server' }, 'runtime');

    const [first, second] = bridge.errors.entries;
    expect(first!.error.message).toBe('a string');
    expect(second!.error).toBeInstanceOf(Error);
    expect(second!.error.name).toBe('TypeError');
  });

  it('marks as blocking the errors that leave no page', () => {
    const bridge = createBridge();

    bridge.report(new Error('a'), 'build');
    bridge.report(new Error('b'), 'runtime');
    bridge.report(new Error('c'), 'hydration');

    expect(bridge.errors.entries.map(({ blocking }) => blocking)).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('keeps details and removes one error', () => {
    const bridge = createBridge();
    bridge.report(new Error('a'), 'loader', { routeId: 'home' });
    bridge.report(new Error('b'), 'runtime');

    const [first] = bridge.errors.entries;
    expect(first!.routeId).toBe('home');

    bridge.errors.remove(first!.id);
    expect(bridge.errors.entries.map(({ error }) => error.message)).toEqual([
      'b',
    ]);
  });

  it('keeps the last events only', () => {
    const bridge = createBridge();
    for (let index = 0; index < MAX_EVENTS + 5; index++) {
      bridge.record(notFoundAt(`/${index}`));
    }

    expect(bridge.events.entries).toHaveLength(MAX_EVENTS);
    expect(bridge.events.entries[0]).toMatchObject({ path: '/5' });

    bridge.events.clear();
    expect(bridge.events.entries).toEqual([]);
  });

  it('gives a new array on each change only', () => {
    const bridge = createBridge();
    const before = bridge.errors.entries;
    bridge.report(new Error('a'), 'runtime');

    expect(bridge.errors.entries).not.toBe(before);
    expect(bridge.errors.entries).toBe(bridge.errors.entries);
  });

  it('adds its version to the application', () => {
    const bridge = createBridge({ version: '2.1.0' });
    bridge.setApp({
      router: fakeRouter() as never,
      routes: [],
      mode: 'server',
    });

    expect(bridge.app).toMatchObject({ mode: 'server', version: '2.1.0' });
  });

  it('tells its listeners, and goes on when one of them fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const bridge = createBridge();
    const listener = vi.fn();
    bridge.subscribe(() => {
      throw new Error('broken listener');
    });
    const unsubscribe = bridge.subscribe(listener);

    bridge.report(new Error('a'), 'runtime');
    unsubscribe();
    bridge.record(notFoundAt('/'));

    expect(listener).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

describe('firstStackFrame()', () => {
  it('reads V8 and Firefox stacks', () => {
    expect(firstStackFrame('Error: x\n    at f (/a.ts:1:2)\n    at g')).toBe(
      'at f (/a.ts:1:2)'
    );
    expect(firstStackFrame('f@http://localhost/a.ts:1:2\ng@b.ts:3:4')).toBe(
      'f@http://localhost/a.ts:1:2'
    );
    expect(firstStackFrame(undefined)).toBe('');
  });
});

describe('installBridge()', () => {
  let installed: InstalledBridge;
  const hot = () => {
    const listeners = new Map<string, (payload: any) => void>();
    const context: HotContext = {
      on: (event, listener) => void listeners.set(event, listener),
      off: (event) => void listeners.delete(event),
    };
    return { context, listeners };
  };

  beforeEach(() => {
    installed = installBridge();
  });

  afterEach(() => {
    installed.uninstall();
  });

  it('puts the bridge on globalThis once', () => {
    expect(readBridge()).toBe(installed.bridge);
    expect(installBridge().bridge).toBe(installed.bridge);
  });

  it('records errors that nobody caught', async () => {
    installed.bridge.setApp({
      router: fakeRouter(),
      routes: [],
      mode: 'server',
    } as any);
    window.dispatchEvent(
      new ErrorEvent('error', { error: new Error('thrown') })
    );
    const rejection = new Event('unhandledrejection') as PromiseRejectionEvent;
    Object.defineProperty(rejection, 'reason', { value: 'rejected' });
    window.dispatchEvent(rejection);

    expect(
      installed.bridge.errors.entries.map(({ error, source }) => [
        error.message,
        source,
      ])
    ).toEqual([
      ['thrown', 'runtime'],
      ['rejected', 'runtime'],
    ]);
  });

  it('records errors before the application starts as startup errors', () => {
    window.dispatchEvent(
      new ErrorEvent('error', { error: new Error('thrown') })
    );
    const rejection = new Event('unhandledrejection') as PromiseRejectionEvent;
    Object.defineProperty(rejection, 'reason', { value: 'rejected' });
    window.dispatchEvent(rejection);

    expect(
      installed.bridge.errors.entries.map(({ source, blocking }) => [
        source,
        blocking,
      ])
    ).toEqual([
      ['startup', true],
      ['startup', true],
    ]);
  });

  it('records a script that fails to load, an image does not count', () => {
    const script = document.createElement('script');
    script.src = 'http://localhost/src/index';
    const image = document.createElement('img');
    document.body.append(script, image);

    script.dispatchEvent(new Event('error'));
    image.dispatchEvent(new Event('error'));

    expect(installed.bridge.errors.entries).toHaveLength(1);
    expect(installed.bridge.errors.entries[0]).toMatchObject({
      source: 'startup',
      blocking: true,
    });
    expect(installed.bridge.errors.entries[0]!.error.message).toContain(
      '/src/index'
    );
    script.remove();
    image.remove();
  });

  it('records the errors of Vite, and stops on uninstall', () => {
    installed.uninstall();
    const { context, listeners } = hot();
    installed = installBridge({ hot: context });

    listeners.get('vite:error')!({
      err: { message: 'Unexpected token', stack: '' },
    });
    expect(installed.bridge.errors.entries[0]).toMatchObject({
      source: 'build',
    });

    installed.uninstall();
    expect(listeners.has('vite:error')).toBe(false);
    expect(readBridge()).toBeUndefined();
  });
});

// RFC-0019, section 8
describe('errors leave once they are fixed', () => {
  const start = (matched: string[]) => {
    const bridge = createBridge();
    const router = fakeRouter(matched);
    bridge.setApp({ router: router as never, routes: [], mode: 'server' });
    return { bridge, router };
  };
  const sources = (bridge: ReturnType<typeof createBridge>) =>
    bridge.errors.entries.map(({ source, routeId }) => [source, routeId]);

  it('a loader error leaves once its route has no error', () => {
    const { bridge, router } = start(['root', 'page']);
    bridge.report(new Error('broken'), 'loader', { routeId: 'root' });

    router.commit(stateOf(['root', 'page'], { errors: { root: 'broken' } }));
    expect(sources(bridge)).toEqual([['loader', 'root']]);

    // Still loading: nothing is decided yet
    router.commit(stateOf(['root', 'page'], { navigation: 'loading' }));
    expect(sources(bridge)).toEqual([['loader', 'root']]);

    router.commit(stateOf(['root', 'page']));
    expect(sources(bridge)).toEqual([]);
  });

  it('a loader or render error leaves once the page has another branch', () => {
    const { bridge, router } = start(['root', 'page']);
    bridge.report(new Error('loader'), 'loader', { routeId: 'page' });
    bridge.report(new Error('render'), 'render', { routeId: 'page' });
    bridge.report(new Error('handler'), 'runtime');

    router.commit(stateOf(['root', 'other'], { errors: { other: 'x' } }));
    expect(sources(bridge)).toEqual([['runtime', undefined]]);
  });

  it('a render error leaves once its route renders without throwing', () => {
    const { bridge, router } = start(['root', 'page']);
    bridge.report(new Error('render'), 'render', { routeId: 'page' });

    // A new state of the same branch is not enough
    router.commit(stateOf(['root', 'page']));
    bridge.routeRendered('root');
    expect(sources(bridge)).toEqual([['render', 'page']]);

    bridge.routeRendered('page');
    expect(sources(bridge)).toEqual([]);
  });

  it('loads again the routes of loader errors when the server changes', () => {
    const { bridge, router } = start(['root', 'squad', 'member']);
    bridge.retryLoaders();
    expect(router.revalidate).not.toHaveBeenCalled();

    bridge.report(new Error('broken'), 'loader', { routeId: 'squad' });
    bridge.retryLoaders();
    expect(router.revalidate).toHaveBeenCalledWith({
      routes: ['squad', 'member'],
    });
  });
});

describe('installBridge() and the updates of Vite', () => {
  const hot = () => {
    const listeners = new Map<string, (payload: any) => void>();
    const context: HotContext = {
      on: (event, listener) => void listeners.set(event, listener),
    };
    return { context, listeners };
  };
  let installed: InstalledBridge;
  afterEach(() => installed.uninstall());

  it('removes build errors after a successful update', () => {
    const { context, listeners } = hot();
    installed = installBridge({ hot: context, reload: () => {} });
    listeners.get('vite:error')!({ err: { message: 'Unexpected token' } });
    installed.bridge.report(new Error('handler'), 'runtime');

    listeners.get('vite:afterUpdate')!({});

    expect(installed.bridge.errors.entries.map(({ source }) => source)).toEqual(
      ['runtime']
    );
  });

  it('reloads a page that failed to start on the next update', () => {
    const reload = vi.fn();
    const { context, listeners } = hot();
    installed = installBridge({ hot: context, reload });

    listeners.get('vite:beforeUpdate')!({});
    expect(reload).not.toHaveBeenCalled();

    listeners.get('vite:error')!({ err: { message: 'Unexpected token' } });
    listeners.get('vite:beforeUpdate')!({});
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload once the application has started', () => {
    const reload = vi.fn();
    const { context, listeners } = hot();
    installed = installBridge({ hot: context, reload });
    installed.bridge.setApp({
      router: fakeRouter() as never,
      routes: [],
      mode: 'server',
    });

    listeners.get('vite:error')!({ err: { message: 'Unexpected token' } });
    listeners.get('vite:beforeUpdate')!({});
    expect(reload).not.toHaveBeenCalled();
  });

  it('loads loader errors again on rasengan:server-update', () => {
    const { context, listeners } = hot();
    installed = installBridge({ hot: context });
    const router = fakeRouter(['root']);
    installed.bridge.setApp({
      router: router as never,
      routes: [],
      mode: 'server',
    });
    installed.bridge.report(new Error('broken'), 'loader', { routeId: 'root' });

    listeners.get('rasengan:server-update')!({ file: '/src/server/desk.ts' });
    expect(router.revalidate).toHaveBeenCalledWith({ routes: ['root'] });
  });
});

describe('withBridge()', () => {
  it('does nothing without a bridge', () => {
    const action = vi.fn();
    withBridge(action);
    expect(action).not.toHaveBeenCalled();
  });

  it('keeps a failure of the bridge in the console', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const installed = installBridge();

    expect(() =>
      withBridge(() => {
        throw new Error('broken bridge');
      })
    ).not.toThrow();
    expect(consoleError).toHaveBeenCalled();

    installed.uninstall();
    vi.restoreAllMocks();
  });

  it('ignores a bridge of another version', () => {
    const key = Symbol.for('rasengan.devtools');
    (globalThis as any)[key] = { version: 99 };
    const action = vi.fn();

    withBridge(action);

    expect(action).not.toHaveBeenCalled();
    delete (globalThis as any)[key];
  });
});

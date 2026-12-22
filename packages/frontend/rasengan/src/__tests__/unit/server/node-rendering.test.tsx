import { Suspense, use } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  renderToStream,
  renderToString,
} from '../../../server/node/rendering.js';

const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
});

describe('renderToString', () => {
  it('renders a component to an HTML string prefixed with a doctype', () => {
    const html = renderToString(<div>hello</div>);
    expect(html.startsWith('<!DOCTYPE html>\n')).toBe(true);
    expect(html).toContain('<div>hello</div>');
  });
});

describe('renderToStream', () => {
  it('renders a component to a streamed 200 Response by default', async () => {
    const response = await renderToStream(<div>streamed</div>);

    expect(response).toBeInstanceOf(Response);
    expect(response.status).toBe(200);

    const body = await response.text();
    expect(body).toContain('streamed');
  });

  it('honors a custom statusCode and response headers', async () => {
    const response = await renderToStream(<div>x</div>, {
      statusCode: 404,
      responseHeaders: { 'x-custom': 'yes' },
    });

    expect(response.status).toBe(404);
    expect(response.headers.get('x-custom')).toBe('yes');
  });

  it('rejects when the component throws before the shell is ready', async () => {
    function Boom(): never {
      throw new Error('boom');
    }

    await expect(renderToStream(<Boom />)).rejects.toThrow();
  });
});

describe('renderToStream(): the timer that aborts a render after 10 seconds', () => {
  // The timers of 10 seconds in progress: React sets short ones of its own
  const pending = new Set<unknown>();

  beforeEach(() => {
    pending.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { setTimeout: set, clearTimeout: clear } = globalThis;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((
      callback: () => void,
      delay?: number
    ) => {
      const timer = set(callback, delay);
      if (delay === 10_000) pending.add(timer);
      return timer;
    }) as typeof setTimeout);
    vi.spyOn(globalThis, 'clearTimeout').mockImplementation((timer) => {
      pending.delete(timer);
      clear(timer);
    });
  });

  afterEach(() => vi.restoreAllMocks());

  function Late({ value }: { value: Promise<string> }) {
    return <p>{use(value)}</p>;
  }

  const page = (value: Promise<string>) => (
    <main>
      <Suspense fallback={<i>waiting</i>}>
        <Late value={value} />
      </Suspense>
    </main>
  );

  it('stays while a promise is pending, and is cleared once all is rendered', async () => {
    let resolve!: (value: string) => void;
    const response = await renderToStream(
      page(new Promise((done) => (resolve = done)))
    );
    expect(pending.size).toBe(1);

    resolve('late value');
    expect(await response.text()).toContain('late value');
    expect(pending.size).toBe(0);
  });

  it('is cleared when the page fails before its shell', async () => {
    const Broken = () => {
      throw new Error('broken');
    };
    await expect(renderToStream(<Broken />)).rejects.toThrow('broken');
    expect(pending.size).toBe(0);
  });

  it('is cleared when the browser leaves before the end', async () => {
    const response = await renderToStream(page(new Promise(() => {})));
    expect(pending.size).toBe(1);
    await response.body!.cancel();
    await vi.waitFor(() => expect(pending.size).toBe(0));
  });
});

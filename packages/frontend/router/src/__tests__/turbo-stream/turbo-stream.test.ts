import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  decode,
  encode,
  DEFAULT_STREAM_TIMEOUT,
  SANITIZED_ERROR_MESSAGE,
  type EncodeOptions,
} from '../../turbo-stream.js';
import { RouteErrorResponse } from '../../model/route-error-response.js';

async function roundTrip<T>(value: T, options?: EncodeOptions) {
  return decode<T>(encode(value, options));
}

async function readText(stream: ReadableStream<Uint8Array>) {
  return new Response(stream).text();
}

describe('turbo-stream round trips', () => {
  it.each([
    ['a string', 'hello'],
    ['a number', 42],
    ['a boolean', true],
    ['null', null],
    ['an empty object', {}],
    ['an empty array', []],
  ])('keeps %s', async (_, value) => {
    const { value: decoded } = await roundTrip(value);
    expect(decoded).toEqual(value);
  });

  it('keeps undefined, NaN, infinities and -0', async () => {
    const { value } = await roundTrip({
      undefined: undefined,
      nan: NaN,
      positive: Infinity,
      negative: -Infinity,
      negativeZero: -0,
    });
    expect('undefined' in value).toBe(true);
    expect(value.undefined).toBeUndefined();
    expect(value.nan).toBeNaN();
    expect(value.positive).toBe(Infinity);
    expect(value.negative).toBe(-Infinity);
    expect(Object.is(value.negativeZero, -0)).toBe(true);
  });

  it('keeps a top level undefined', async () => {
    const { value } = await roundTrip(undefined);
    expect(value).toBeUndefined();
  });

  it('keeps BigInt, Date, URL and RegExp', async () => {
    const { value } = await roundTrip({
      big: 12345678901234567890n,
      date: new Date('2026-12-21T10:00:00.000Z'),
      invalidDate: new Date('not a date'),
      url: new URL('https://rasengan.dev/docs?page=1#top'),
      pattern: /^ras(en)+gan$/gi,
    });
    expect(value.big).toBe(12345678901234567890n);
    expect(value.date).toBeInstanceOf(Date);
    expect(value.date.toISOString()).toBe('2026-12-21T10:00:00.000Z');
    expect(value.invalidDate).toBeInstanceOf(Date);
    expect(Number.isNaN(value.invalidDate.getTime())).toBe(true);
    expect(value.url).toBeInstanceOf(URL);
    expect(value.url.href).toBe('https://rasengan.dev/docs?page=1#top');
    expect(value.pattern).toBeInstanceOf(RegExp);
    expect(value.pattern.source).toBe('^ras(en)+gan$');
    expect(value.pattern.flags).toBe('gi');
  });

  it('keeps Set and Map, in order', async () => {
    const { value } = await roundTrip({
      set: new Set(['b', 'a', 3]),
      map: new Map<unknown, unknown>([
        ['first', 1],
        [{ key: true }, new Date(0)],
      ]),
      empty: [new Set(), new Map()],
    });
    expect([...value.set]).toEqual(['b', 'a', 3]);
    const entries = [...value.map];
    expect(entries[0]).toEqual(['first', 1]);
    expect(entries[1][0]).toEqual({ key: true });
    expect(entries[1][1]).toEqual(new Date(0));
    expect(value.empty[0]).toBeInstanceOf(Set);
    expect(value.empty[1]).toBeInstanceOf(Map);
  });

  it('keeps registered symbols', async () => {
    const { value } = await roundTrip({ symbol: Symbol.for('rasengan') });
    expect(value.symbol).toBe(Symbol.for('rasengan'));
  });

  it('keeps objects with a null prototype', async () => {
    const input = Object.assign(Object.create(null), { a: 1 });
    const { value } = await roundTrip(input);
    expect(Object.getPrototypeOf(value)).toBeNull();
    expect(value.a).toBe(1);
  });

  it('keeps holes in arrays', async () => {
    // eslint-disable-next-line no-sparse-arrays
    const { value } = await roundTrip([1, , 3]);
    expect(value.length).toBe(3);
    expect(1 in value).toBe(false);
  });

  it('keeps shared and circular references', async () => {
    const shared = { name: 'shared' };
    const circular: Record<string, unknown> = { shared, again: shared };
    circular.self = circular;
    const { value } = await roundTrip(circular);
    expect(value.shared).toBe(value.again);
    expect(value.self).toBe(value);
  });

  it('rebuilds the errors of the allow list, with their message and stack', async () => {
    const typeError = new TypeError('wrong type');
    const { value } = await roundTrip({
      error: new Error('plain'),
      typeError,
      rangeError: new RangeError('out of range'),
    });
    expect(value.error).toBeInstanceOf(Error);
    expect(value.error.message).toBe('plain');
    expect(value.typeError).toBeInstanceOf(TypeError);
    expect(value.typeError.message).toBe('wrong type');
    expect(value.typeError.stack).toBe(typeError.stack);
    expect(value.rangeError).toBeInstanceOf(RangeError);
  });

  it('rebuilds any other error name as a plain Error', async () => {
    class CustomError extends Error {
      name = 'CustomError';
    }
    const fake = new Error('not a real constructor');
    fake.name = 'Function';
    const { value } = await roundTrip({
      custom: new CustomError('custom'),
      fake,
    });
    expect(value.custom.constructor).toBe(Error);
    expect(value.custom.message).toBe('custom');
    expect(value.fake.constructor).toBe(Error);
    expect(value.fake.message).toBe('not a real constructor');
  });

  it('keeps route error responses', async () => {
    const { value } = await roundTrip({
      error: new RouteErrorResponse(404, 'Not Found', {
        missing: '/users/42',
        at: new Date(0),
      }),
    });
    expect(value.error).toBeInstanceOf(RouteErrorResponse);
    expect(value.error.status).toBe(404);
    expect(value.error.statusText).toBe('Not Found');
    expect(value.error.data).toEqual({ missing: '/users/42', at: new Date(0) });
  });

  it('flattens class instances to plain objects of their own properties', async () => {
    class User {
      constructor(
        public name: string,
        public joined: Date
      ) {}
      greet() {
        return `hello ${this.name}`;
      }
    }
    const { value } = await roundTrip({
      user: new User('Naruto', new Date(0)),
    });
    expect(Object.getPrototypeOf(value.user)).toBe(Object.prototype);
    expect(value.user).toEqual({ name: 'Naruto', joined: new Date(0) });
    expect('greet' in value.user).toBe(false);
  });

  it('turns what cannot be encoded into undefined', async () => {
    const { value } = await roundTrip({
      fn: () => 'nope',
      symbol: Symbol('local'),
      kept: 1,
    });
    expect('fn' in value).toBe(true);
    expect(value.fn).toBeUndefined();
    expect(value.symbol).toBeUndefined();
    expect(value.kept).toBe(1);
  });
});

describe('turbo-stream promises', () => {
  it('streams promises as they settle, each on its own line', async () => {
    let resolveLater!: (value: unknown) => void;
    const later = new Promise((resolve) => {
      resolveLater = resolve;
    });
    const stream = encode({
      now: 'ready',
      soon: Promise.resolve(new Date(0)),
      later,
    });

    const { value, done } = await decode<{
      now: string;
      soon: Promise<Date>;
      later: Promise<unknown>;
    }>(stream);
    expect(value.now).toBe('ready');
    expect(await value.soon).toEqual(new Date(0));

    resolveLater({ nested: Promise.resolve(new Set([1])) });
    const resolved = (await value.later) as { nested: Promise<Set<number>> };
    expect(await resolved.nested).toEqual(new Set([1]));
    await expect(done).resolves.toBeUndefined();
  });

  it('writes the value on the first line and each promise later', async () => {
    const text = await readText(encode({ data: Promise.resolve('late') }));
    const lines = text.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1].startsWith('P')).toBe(true);
  });

  it('keeps a promise shared by two keys as one promise', async () => {
    const promise = Promise.resolve(1);
    const { value } = await roundTrip({ a: promise, b: promise });
    expect(value.a).toBe(value.b);
    expect(await value.a).toBe(1);
  });

  it('rejects promises that reject, with their error', async () => {
    const { value } = await roundTrip({
      failing: Promise.reject(new TypeError('loader failed')),
    });
    const reason = await value.failing.catch((error: unknown) => error);
    expect(reason).toBeInstanceOf(TypeError);
    expect((reason as Error).message).toBe('loader failed');
  });

  it('turns a rejection that is not an error into an error', async () => {
    const { value } = await roundTrip({ failing: Promise.reject('a string') });
    const reason = await value.failing.catch((error: unknown) => error);
    expect(reason).toBeInstanceOf(Error);
    expect((reason as Error).message).toBe('An unknown error occurred');
  });

  it('marks decoded promises with their state, for React.use', async () => {
    const { value } = await roundTrip({ data: Promise.resolve('x') });
    await value.data;
    expect(value.data).toMatchObject({ status: 'fulfilled', value: 'x' });
  });
});

describe('turbo-stream sanitization', () => {
  it('keeps the message and stack of errors when sanitization is off', async () => {
    const error = new Error('secret detail');
    const { value } = await roundTrip({ error });
    expect(value.error.message).toBe('secret detail');
    expect(value.error.stack).toBe(error.stack);
  });

  it('replaces errors without a stack when sanitization is on', async () => {
    const { value } = await roundTrip(
      { error: new TypeError('secret detail') },
      { sanitizeErrors: true }
    );
    expect(value.error.constructor).toBe(Error);
    expect(value.error.message).toBe(SANITIZED_ERROR_MESSAGE);
    expect(value.error.stack).toBeUndefined();
  });

  it('sanitizes the errors of promises that reject after the stream started', async () => {
    let rejectLater!: (reason: unknown) => void;
    const later = new Promise((_, reject) => {
      rejectLater = reject;
    });
    const { value } = await decode<{ later: Promise<unknown> }>(
      encode({ later }, { sanitizeErrors: true })
    );
    rejectLater(new Error('database password is hunter2'));
    const reason = (await value.later.catch((e: unknown) => e)) as Error;
    expect(reason.message).toBe(SANITIZED_ERROR_MESSAGE);
    expect(reason.stack).toBeUndefined();
  });

  it('never writes the original message in the stream', async () => {
    const text = await readText(
      encode(
        {
          now: new Error('secret one'),
          later: Promise.reject(new Error('secret two')),
        },
        { sanitizeErrors: true }
      )
    );
    expect(text).not.toContain('secret');
  });

  it('does not sanitize route error responses', async () => {
    const { value } = await roundTrip(
      { error: new RouteErrorResponse(403, 'Forbidden', 'no access') },
      { sanitizeErrors: true }
    );
    expect(value.error).toBeInstanceOf(RouteErrorResponse);
    expect(value.error.data).toBe('no access');
  });
});

describe('turbo-stream time limit and abort', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('defaults to 4,950 milliseconds', () => {
    expect(DEFAULT_STREAM_TIMEOUT).toBe(4950);
  });

  it('rejects pending promises after the timeout', async () => {
    const never = new Promise(() => {});
    const { value, done } = await decode<{ never: Promise<unknown> }>(
      encode({ never }, { timeout: 20 })
    );
    const reason = (await value.never.catch((e: unknown) => e)) as Error;
    expect(reason).toBeInstanceOf(Error);
    expect(reason.message).toBe('Server Timeout');
    await expect(done).resolves.toBeUndefined();
  });

  it('rejects with a sanitized error after the timeout when sanitization is on', async () => {
    const { value } = await decode<{ never: Promise<unknown> }>(
      encode(
        { never: new Promise(() => {}) },
        { timeout: 20, sanitizeErrors: true }
      )
    );
    const reason = (await value.never.catch((e: unknown) => e)) as Error;
    expect(reason.message).toBe(SANITIZED_ERROR_MESSAGE);
  });

  it('applies the default timeout', async () => {
    vi.useFakeTimers();
    const stream = encode({ never: new Promise(() => {}) });
    const decoding = decode<{ never: Promise<unknown> }>(stream);
    await vi.advanceTimersByTimeAsync(0);
    const { value } = await decoding;
    const settled = value.never.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(DEFAULT_STREAM_TIMEOUT - 1);
    expect(value.never).toMatchObject({ status: 'pending' });
    await vi.advanceTimersByTimeAsync(1);
    expect(((await settled) as Error).message).toBe('Server Timeout');
  });

  it('rejects pending promises when the signal aborts', async () => {
    const controller = new AbortController();
    const { value, done } = await decode<{ never: Promise<unknown> }>(
      encode({ never: new Promise(() => {}) }, { signal: controller.signal })
    );
    controller.abort(new Error('Client went away'));
    const reason = (await value.never.catch((e: unknown) => e)) as Error;
    expect(reason.message).toBe('Client went away');
    await expect(done).resolves.toBeUndefined();
  });

  it('rejects pending promises at once when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort(new Error('Already gone'));
    const { value } = await decode<{ never: Promise<unknown> }>(
      encode({ never: new Promise(() => {}) }, { signal: controller.signal })
    );
    const reason = (await value.never.catch((e: unknown) => e)) as Error;
    expect(reason.message).toBe('Already gone');
  });

  it('clears its timer and listener once every promise settled', async () => {
    const clear = vi.spyOn(globalThis, 'clearTimeout');
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, 'removeEventListener');
    await readText(
      encode({ data: Promise.resolve(1) }, { signal: controller.signal })
    );
    expect(clear).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
    clear.mockRestore();
  });
});

describe('turbo-stream decoding of malformed input', () => {
  function streamOf(text: string) {
    return new Response(text).body!;
  }

  it('refuses an empty stream', async () => {
    await expect(decode(streamOf(''))).rejects.toBeInstanceOf(SyntaxError);
  });

  it('refuses a first line that is not turbo-stream', async () => {
    await expect(decode(streamOf('{not json}\n'))).rejects.toBeInstanceOf(
      SyntaxError
    );
  });

  it('refuses an index out of bounds', async () => {
    await expect(decode(streamOf('[{"_5":0}]\n'))).rejects.toBeInstanceOf(
      SyntaxError
    );
  });

  it('refuses an unknown plugin', async () => {
    await expect(
      decode(streamOf('[["Unknown",1],2]\n'))
    ).rejects.toBeInstanceOf(SyntaxError);
  });
});

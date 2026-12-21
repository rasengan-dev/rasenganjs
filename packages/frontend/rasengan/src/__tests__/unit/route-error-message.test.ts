import { describe, expect, it } from 'vitest';
import { routeErrorMessage } from '../../routing/components/index.js';

describe('routeErrorMessage()', () => {
  it('writes the status and the status text', () => {
    expect(routeErrorMessage({ status: 404, statusText: 'Not Found' })).toBe(
      '404 Not Found'
    );
  });

  it('writes text data as it is', () => {
    expect(
      routeErrorMessage({ status: 404, statusText: 'Not Found', data: 'gone' })
    ).toBe('404 Not Found: gone');
  });

  it('writes other data as JSON, never as [object Object]', () => {
    expect(
      routeErrorMessage({
        status: 404,
        statusText: 'Not Found',
        data: { reason: 'missing' },
      })
    ).toBe('404 Not Found: {"reason":"missing"}');
  });

  it('falls back to String() for data JSON cannot write', () => {
    const data: Record<string, unknown> = {};
    data.self = data;
    expect(routeErrorMessage({ status: 500, statusText: '', data })).toBe(
      '500: [object Object]'
    );
  });
});

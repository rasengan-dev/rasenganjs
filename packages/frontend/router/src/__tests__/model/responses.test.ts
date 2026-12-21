import { describe, expect, it } from 'vitest';
import {
  isRedirectResponse,
  isRouteErrorResponse,
  notFound,
  redirect,
} from '../../index.js';

describe('redirect()', () => {
  it('gives a 302 with the location by default', () => {
    const response = redirect('/login');
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('/login');
  });

  it('takes another redirect status', () => {
    expect(redirect('/moved', 301).status).toBe(301);
  });
});

describe('notFound()', () => {
  it('gives a route error response with status 404 and its data', () => {
    const error = notFound({ slug: 'missing' });
    expect(isRouteErrorResponse(error)).toBe(true);
    expect(error.status).toBe(404);
    expect(error.statusText).toBe('Not Found');
    expect(error.data).toEqual({ slug: 'missing' });
  });
});

describe('isRedirectResponse()', () => {
  it.each([301, 302, 303, 307, 308])(
    'is true for %i with a location',
    (status) => {
      expect(isRedirectResponse(redirect('/x', status as 301))).toBe(true);
    }
  );

  it('is false without a location, for another status or another value', () => {
    expect(isRedirectResponse(new Response(null, { status: 302 }))).toBe(false);
    expect(
      isRedirectResponse(
        new Response(null, { status: 200, headers: { Location: '/x' } })
      )
    ).toBe(false);
    expect(isRedirectResponse({ status: 302 })).toBe(false);
  });
});

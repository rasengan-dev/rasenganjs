/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/resolvePath-test.tsx),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { describe, expect, it, test, vi } from 'vitest';
import { resolvePath } from '../../matcher/index.js';

describe('resolvePath', () => {
  it('resolves absolute paths irrespective of the "from" pathname', () => {
    expect(resolvePath('/search', '/inbox')).toMatchObject({
      pathname: '/search',
    });

    expect(resolvePath('/search/../123', '/inbox')).toMatchObject({
      pathname: '/123',
    });

    expect(resolvePath('/search/../../123', '/inbox')).toMatchObject({
      pathname: '/123',
    });

    expect(resolvePath('/search/user/../../123', '/inbox')).toMatchObject({
      pathname: '/123',
    });
  });

  it('resolves relative paths', () => {
    expect(resolvePath('../search', '/inbox')).toMatchObject({
      pathname: '/search',
    });

    expect(resolvePath('./search', '/inbox')).toMatchObject({
      pathname: '/inbox/search',
    });

    expect(resolvePath('./search/../123', '/inbox')).toMatchObject({
      pathname: '/inbox/123',
    });

    expect(resolvePath('search', '/inbox')).toMatchObject({
      pathname: '/inbox/search',
    });

    expect(resolvePath('search/../123', '/inbox')).toMatchObject({
      pathname: '/inbox/123',
    });

    expect(resolvePath('search/../../123', '/inbox')).toMatchObject({
      pathname: '/123',
    });

    expect(resolvePath('search/../../../123', '/inbox')).toMatchObject({
      pathname: '/123',
    });
  });

  it('normalizes any mid-path double-slashes', () => {
    let spy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(resolvePath('/search/../..//foo')).toMatchObject({
      pathname: '/foo',
    });

    expect(resolvePath('search/../..//foo', '/inbox')).toMatchObject({
      pathname: '/foo',
    });

    expect(resolvePath('//foo')).toMatchObject({
      pathname: '/foo',
    });

    expect(resolvePath('\\\\foo')).toMatchObject({
      pathname: '/foo',
    });

    expect(resolvePath('/\\foo')).toMatchObject({
      pathname: '/foo',
    });

    expect(resolvePath('\\/foo')).toMatchObject({
      pathname: '/foo',
    });

    spy.mockRestore();
  });

  it('handles relative paths with an embedded colon', () => {
    expect(resolvePath('foo:bar', '/')).toMatchObject({
      pathname: '/foo:bar',
    });

    expect(resolvePath('./foo:bar', '/')).toMatchObject({
      pathname: '/foo:bar',
    });

    expect(resolvePath('../foo:bar', '/')).toMatchObject({
      pathname: '/foo:bar',
    });

    expect(resolvePath('foo:bar', '/path')).toMatchObject({
      pathname: '/path/foo:bar',
    });

    expect(resolvePath('./foo:bar', '/path')).toMatchObject({
      pathname: '/path/foo:bar',
    });

    expect(resolvePath('../foo:bar', '/path')).toMatchObject({
      pathname: '/foo:bar',
    });
  });

  it('ignores trailing slashes on the "from" pathname when resolving relative paths', () => {
    expect(resolvePath('../search', '/inbox/')).toMatchObject({
      pathname: '/search',
    });
  });

  it('uses the "from" pathname when the "to" value has no pathname', () => {
    expect(resolvePath('?q=react', '/search')).toMatchObject({
      pathname: '/search',
      search: '?q=react',
    });
  });

  it('normalizes search and hash values', () => {
    expect(
      resolvePath({ pathname: '/search', search: 'q=react', hash: 'results' })
    ).toEqual({
      pathname: '/search',
      search: '?q=react',
      hash: '#results',
    });
  });
});

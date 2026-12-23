/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/router/resolveTo-test.tsx),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { describe, expect, it, test } from 'vitest';
import { resolveTo } from '../../matcher/index.js';

describe('resolveTo', () => {
  it('resolve path without mutating the "to" argument', () => {
    const toArg = {
      pathname: '../../create',
    };

    const routePathnames = ['/', '/user', '/user/1', '/user/1/edit'];
    const locationPathname = '/user/1/edit/';

    let resolvedPath = resolveTo(toArg, routePathnames, locationPathname);
    expect(resolvedPath).toEqual({
      pathname: '/user/create',
      search: '',
      hash: '',
    });

    resolvedPath = resolveTo(toArg, routePathnames, locationPathname);
    expect(resolvedPath).toEqual({
      pathname: '/user/create',
      search: '',
      hash: '',
    });
  });
});

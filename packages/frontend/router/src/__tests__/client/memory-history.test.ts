/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/router/memory-test.ts),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createMemoryHistory,
  type MemoryHistory,
} from '../../client/history.js';
import * as sequences from './history-sequences.js';

describe('a memory history', () => {
  let history: MemoryHistory;

  beforeEach(() => {
    history = createMemoryHistory();
  });

  it('has an index property', () => {
    expect(typeof history.index).toBe('number');
  });

  it('knows how to create hrefs', () => {
    const href = history.createHref({
      pathname: '/the/path',
      search: '?the=query',
      hash: '#the-hash',
    });
    expect(href).toEqual('/the/path?the=query#the-hash');
  });

  it('knows how to create hrefs from strings', () => {
    const href = history.createHref('/the/path?the=query#the-hash');
    expect(href).toEqual('/the/path?the=query#the-hash');
  });

  it('does not encode the generated path', () => {
    expect(history.createHref({ pathname: '/%23abc' })).toEqual('/%23abc');
    expect(history.createHref({ pathname: '/#abc' })).toEqual('/#abc');
  });

  describe('createURL', () => {
    it('treats leading double slashes as part of the pathname', () => {
      const stringUrl = history.createURL('//about?tab=1#top');
      expect(stringUrl.origin).toBe('http://localhost');
      expect(stringUrl.pathname).toBe('//about');
      expect(stringUrl.search).toBe('?tab=1');
      expect(stringUrl.hash).toBe('#top');

      const objectUrl = history.createURL({
        pathname: '//about',
        search: '?tab=1',
        hash: '#top',
      });
      expect(objectUrl.origin).toBe('http://localhost');
      expect(objectUrl.pathname).toBe('//about');
      expect(objectUrl.search).toBe('?tab=1');
      expect(objectUrl.hash).toBe('#top');
    });

    it('treats leading backslashes as path separators', () => {
      expect(history.createURL('\\\\about').pathname).toBe('//about');
      expect(history.createURL('/\\about').pathname).toBe('//about');
      expect(history.createURL('\\/about').pathname).toBe('//about');
    });

    it('preserves a trailing pathname space', () => {
      expect(history.createURL('/books ').pathname).toBe('/books%20');
    });

    it('keeps absolute URLs intact', () => {
      const url = history.createURL('https://example.com/about?tab=1#top');
      expect(url.origin).toBe('https://example.com');
      expect(url.pathname).toBe('/about');
      expect(url.search).toBe('?tab=1');
      expect(url.hash).toBe('#top');
    });
  });

  describe('the initial location', () => {
    it('has a key', () => sequences.initialLocationHasKey(history));
  });

  describe('listen', () => {
    it('does not immediately call listeners', () => sequences.listen(history));
    it('calls listeners only for POP actions', () =>
      sequences.listenPopOnly(history));
  });

  describe('push', () => {
    it('pushes the new location', () => sequences.pushNewLocation(history));
    it('pushes the same location', () => sequences.pushSamePath(history));
    it('pushes with state', () => sequences.pushState(history));
    it('reuses the current location pathname', () =>
      sequences.pushMissingPathname(history));
    it('issues a warning on relative pathnames', () =>
      sequences.pushRelativePathnameWarning(history));
  });

  describe('replace', () => {
    it('replaces with a new location', () =>
      sequences.replaceNewLocation(history));
    it('replaces with the same location', () =>
      sequences.replaceSamePath(history));
    it('replaces the state', () => sequences.replaceState(history));
  });

  describe('location created with encoded/unencoded reserved characters', () => {
    it('produces different location objects', () =>
      sequences.encodedReservedCharacters(history));
  });

  describe('go', () => {
    it('goes back', () => sequences.goBack(history));
    it('goes forward', () => sequences.goForward(history));
  });
});

describe('a memory history without a listener', () => {
  it('fails gracefully on go() calls', () => {
    const history = createMemoryHistory();
    history.push('/page1');
    history.push('/page2');
    expect(history.location.pathname).toBe('/page2');

    history.go(-2);
    expect(history.location.pathname).toBe('/');

    history.go(1);
    expect(history.location.pathname).toBe('/page1');
  });
});

describe('a memory history with some initial entries', () => {
  it('reports the delta it moved when go() goes past the ends', () => {
    const history = createMemoryHistory({
      initialEntries: ['/one', '/two', '/three'],
      initialIndex: 1,
    });
    const deltas: Array<number | null> = [];
    history.listen(({ delta }) => deltas.push(delta));

    history.go(-3);
    expect(history.index).toBe(0);
    history.go(-3);
    expect(history.index).toBe(0);
    history.go(5);
    expect(history.index).toBe(2);
    history.go(5);
    expect(history.index).toBe(2);
    history.go(0);
    expect(deltas).toEqual([-1, 0, 2, 0, 0]);
  });

  it('clamps the initial index to a valid value', () => {
    const history = createMemoryHistory({
      initialEntries: ['/one', '/two', '/three'],
      initialIndex: 3, // invalid
    });
    expect(history.index).toBe(2);
  });

  it('starts at the last entry by default', () => {
    const history = createMemoryHistory({
      initialEntries: ['/one', '/two', '/three'],
    });
    expect(history.index).toBe(2);
    expect(history.location).toMatchObject({
      pathname: '/three',
      search: '',
      hash: '',
      state: null,
      key: expect.any(String),
    });

    history.go(-1);
    expect(history.index).toBe(1);
    expect(history.location).toMatchObject({
      pathname: '/two',
      search: '',
      hash: '',
      state: null,
      key: expect.any(String),
    });
  });

  it('allows initial entries to have state and keys', () => {
    const history = createMemoryHistory({
      initialEntries: [
        { pathname: '/one', state: '1', key: '1' },
        { pathname: '/two', state: '2', key: '2' },
      ],
    });
    expect(history.index).toBe(1);
    expect(history.location).toMatchObject({
      pathname: '/two',
      state: '2',
      key: '2',
    });

    history.go(-1);
    expect(history.index).toBe(0);
    expect(history.location).toMatchObject({
      pathname: '/one',
      state: '1',
      key: '1',
    });
  });
});

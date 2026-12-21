/*
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/router/browser-test.ts),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { JSDOM } from 'jsdom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrowserHistory, type History } from '../../client/history.js';
import * as sequences from './history-sequences.js';

// A DOM of our own, for a working `window.history`
function getWindow(initialUrl: string, origin = 'http://localhost/'): Window {
  const dom = new JSDOM('<!DOCTYPE html>', { url: origin });
  dom.window.history.replaceState(null, '', initialUrl);
  return dom.window as unknown as Window;
}

describe('a browser history', () => {
  let history: History;
  let testWindow: Window;

  beforeEach(() => {
    testWindow = getWindow('/');
    history = createBrowserHistory({ window: testWindow });
  });

  it('knows how to create hrefs from location objects', () => {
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

  it('uses the configured window when creating URLs', () => {
    const customWindow = getWindow('/', 'https://example.com');
    const customHistory = createBrowserHistory({ window: customWindow });
    expect(customHistory.createURL('/test').origin).toBe('https://example.com');
  });

  it('encodes locations as the browser does', () => {
    expect(history.encodeLocation('/café/a b?q=1#x')).toEqual({
      pathname: '/caf%C3%A9/a%20b',
      search: '?q=1',
      hash: '#x',
    });
  });

  // Rasengan: the "null" origin of Firefox (a page opened from a file)
  it('builds URLs on the full address when the origin is "null"', () => {
    const fakeWindow = {
      location: { origin: 'null', href: 'file:///site/index.html' },
      history: { state: { idx: 0 }, replaceState() {} },
    } as unknown as Window;
    const fileHistory = createBrowserHistory({ window: fakeWindow });
    expect(fileHistory.createURL('/about').href).toBe('file:///about');
    expect(fileHistory.createURL('about').href).toBe('file:///site/about');
  });

  // Rasengan: the index written in `history.state`
  it('writes the index of each entry in the history state', () => {
    expect(testWindow.history.state).toMatchObject({ idx: 0 });
    history.push('/a');
    expect(testWindow.history.state).toMatchObject({ idx: 1, usr: null });
    history.push('/b', { some: 'state' });
    expect(testWindow.history.state).toMatchObject({
      idx: 2,
      usr: { some: 'state' },
      key: history.location.key,
    });
    history.replace('/c');
    expect(testWindow.history.state).toMatchObject({ idx: 2 });
  });

  // Rasengan: the `pushState()` limit of iOS
  it('falls back to a document navigation when pushState throws', () => {
    const assign = vi.fn();
    const fakeWindow = {
      location: {
        origin: 'http://localhost',
        href: 'http://localhost/',
        pathname: '/',
        search: '',
        hash: '',
        assign,
      },
      history: {
        state: { idx: 0 },
        replaceState() {},
        pushState() {
          throw new DOMException('Too many calls', 'SecurityError');
        },
      },
    } as unknown as Window;
    const iosHistory = createBrowserHistory({ window: fakeWindow });

    iosHistory.push('/home?the=query#the-hash');
    expect(assign).toHaveBeenCalledWith('/home?the=query#the-hash');
  });

  it('accepts one listener at a time', () => {
    const unlisten = history.listen(() => {});
    expect(() => history.listen(() => {})).toThrow(
      'A history only accepts one active listener'
    );
    unlisten();
    expect(() => history.listen(() => {})()).not.toThrow();
  });

  describe('listen', () => {
    it('does not immediately call listeners', () => sequences.listen(history));
    it('calls listeners only for POP actions', () =>
      sequences.listenPopOnly(history));
  });

  describe('the initial location', () => {
    it('has the "default" key', () =>
      sequences.initialLocationDefaultKey(history));
  });

  describe('push a new path', () => {
    it('calls change listeners with the new location', () =>
      sequences.pushNewLocation(history));
  });

  describe('push the same path', () => {
    it('calls change listeners with the new location', () =>
      sequences.pushSamePath(history));
  });

  describe('push state', () => {
    it('calls change listeners with the new location', () =>
      sequences.pushState(history));

    it('re-throws when using non-serializable state', () => {
      const err = new DOMException('ERROR', 'DataCloneError');
      vi.spyOn(testWindow.history, 'pushState').mockImplementation(() => {
        throw err;
      });

      expect(history.location).toMatchObject({ pathname: '/' });
      expect(() =>
        history.push('/home?the=query#the-hash', { invalid: () => {} })
      ).toThrow(err);
      expect(history.location.pathname).toBe('/');
    });
  });

  describe('push with no pathname', () => {
    it('reuses the current location pathname', () =>
      sequences.pushMissingPathname(history));
  });

  describe('push with a relative pathname', () => {
    it('normalizes the pathname relative to the current location', () =>
      sequences.pushRelativePathname(history));
  });

  describe('replace a new path', () => {
    it('calls change listeners with the new location', () =>
      sequences.replaceNewLocation(history));
  });

  describe('replace the same path', () => {
    it('calls change listeners with the new location', () =>
      sequences.replaceSamePath(history));
  });

  describe('replace state', () => {
    it('calls change listeners with the new location', () =>
      sequences.replaceState(history));
  });

  describe('location created with encoded/unencoded reserved characters', () => {
    it('produces different location objects', () =>
      sequences.encodedReservedCharacters(history));
  });

  describe('back', () => {
    it('calls change listeners with the previous location', () =>
      sequences.goBack(history));
  });

  describe('forward', () => {
    it('calls change listeners with the next location', () =>
      sequences.goForward(history));
  });
});

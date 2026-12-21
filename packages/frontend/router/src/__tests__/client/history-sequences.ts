/*
 * The test sequences shared by the memory and the browser history.
 * Adapted from React Router 8.5.5 (packages/react-router/__tests__/router/TestSequences/),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 */
import { expect, vi } from 'vitest';
import type { History, HistoryUpdate } from '../../client/history.js';

// The browser fires `popstate` asynchronously: wait for the next update
function nextUpdate(history: History, spy?: (update: HistoryUpdate) => void) {
  return new Promise<void>((resolve) => {
    const unlisten = history.listen((update) => {
      spy?.(update);
      unlisten();
      resolve();
    });
  });
}

export function initialLocationDefaultKey(history: History) {
  expect(history.location.key).toBe('default');
}

export function initialLocationHasKey(history: History) {
  expect(history.location.key).toBeTruthy();
}

export function listen(history: History) {
  const spy = vi.fn();
  const unlisten = history.listen(spy);
  expect(spy).not.toHaveBeenCalled();
  unlisten();
}

export function listenPopOnly(history: History) {
  const spy = vi.fn();
  const unlisten = history.listen(spy);

  history.push('/2');
  expect(history.location.pathname).toBe('/2');
  history.replace('/3');
  expect(history.location.pathname).toBe('/3');

  expect(spy).not.toHaveBeenCalled();
  unlisten();
}

export function pushNewLocation(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/home?the=query#the-hash');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({
    pathname: '/home',
    search: '?the=query',
    hash: '#the-hash',
    state: null,
    key: expect.any(String),
  });
}

export async function pushSamePath(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/home');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({ pathname: '/home' });

  history.push('/home');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({ pathname: '/home' });

  const promise = nextUpdate(history);
  history.go(-1);
  await promise;
  expect(history.action).toBe('POP');
  expect(history.location).toMatchObject({ pathname: '/home' });
}

export function pushState(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/home?the=query#the-hash', { the: 'state' });
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({
    pathname: '/home',
    search: '?the=query',
    hash: '#the-hash',
    state: { the: 'state' },
  });
}

export function pushMissingPathname(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/home?the=query#the-hash');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({
    pathname: '/home',
    search: '?the=query',
    hash: '#the-hash',
  });

  history.push('?another=query#another-hash');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({
    pathname: '/home',
    search: '?another=query',
    hash: '#another-hash',
  });
}

export function pushRelativePathname(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/the/path?the=query#the-hash');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({
    pathname: '/the/path',
    search: '?the=query',
    hash: '#the-hash',
  });

  history.push('../other/path?another=query#another-hash');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({
    pathname: '/other/path',
    search: '?another=query',
    hash: '#another-hash',
  });
}

export function pushRelativePathnameWarning(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/the/path?the=query#the-hash');
  expect(history.action).toBe('PUSH');
  expect(history.location).toMatchObject({
    pathname: '/the/path',
    search: '?the=query',
    hash: '#the-hash',
  });

  const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  history.push('../other/path?another=query#another-hash');
  expect(spy).toHaveBeenCalledWith(
    expect.stringContaining('relative pathnames are not supported')
  );
  spy.mockRestore();

  expect(history.location).toMatchObject({
    pathname: '../other/path',
    search: '?another=query',
    hash: '#another-hash',
  });
}

export function replaceNewLocation(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.replace('/home?the=query#the-hash');
  expect(history.action).toBe('REPLACE');
  expect(history.location).toMatchObject({
    pathname: '/home',
    search: '?the=query',
    hash: '#the-hash',
    state: null,
    key: expect.any(String),
  });

  history.replace('/');
  expect(history.action).toBe('REPLACE');
  expect(history.location).toMatchObject({
    pathname: '/',
    search: '',
    state: null,
    key: expect.any(String),
  });
}

export function replaceSamePath(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.replace('/home');
  expect(history.action).toBe('REPLACE');
  expect(history.location).toMatchObject({ pathname: '/home' });

  const prevLocation = history.location;

  history.replace('/home');
  expect(history.action).toBe('REPLACE');
  expect(history.location).toMatchObject({ pathname: '/home' });

  expect(history.location).not.toBe(prevLocation);
}

export function replaceState(history: History) {
  expect(history.location).toMatchObject({ pathname: '/' });

  history.replace('/home?the=query#the-hash', { the: 'state' });
  expect(history.action).toBe('REPLACE');
  expect(history.location).toMatchObject({
    pathname: '/home',
    search: '?the=query',
    hash: '#the-hash',
    state: { the: 'state' },
  });
}

export function encodedReservedCharacters(history: History) {
  // encoded string
  history.replace('/view/%23abc');
  expect(history.location).toMatchObject({ pathname: '/view/%23abc' });

  // encoded object
  history.replace({ pathname: '/view/%23abc' });
  expect(history.location).toMatchObject({ pathname: '/view/%23abc' });

  // unencoded string
  history.replace('/view/#abc');
  expect(history.location).toMatchObject({ pathname: '/view/', hash: '#abc' });
}

export async function goBack(history: History) {
  const spy = vi.fn();
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/home');
  expect(history.action).toEqual('PUSH');
  expect(history.location).toMatchObject({ pathname: '/home' });
  expect(spy).not.toHaveBeenCalled();

  const promise = nextUpdate(history, spy);
  history.go(-1);
  await promise;
  expect(history.action).toEqual('POP');
  expect(history.location).toMatchObject({ pathname: '/' });
  expect(spy).toHaveBeenCalledWith({
    action: 'POP',
    delta: -1,
    location: {
      hash: '',
      key: expect.any(String),
      pathname: '/',
      search: '',
      state: null,
    },
  });
  expect(spy).toHaveBeenCalledTimes(1);
}

export async function goForward(history: History) {
  const spy = vi.fn();
  expect(history.location).toMatchObject({ pathname: '/' });

  history.push('/home');
  expect(history.action).toEqual('PUSH');
  expect(history.location).toMatchObject({ pathname: '/home' });
  expect(spy).not.toHaveBeenCalled();

  const promise1 = nextUpdate(history, spy);
  history.go(-1);
  await promise1;
  expect(history.action).toEqual('POP');
  expect(history.location).toMatchObject({ pathname: '/' });
  expect(spy).toHaveBeenCalledTimes(1);

  const promise2 = nextUpdate(history, spy);
  history.go(1);
  await promise2;
  expect(history.action).toEqual('POP');
  expect(history.location).toMatchObject({ pathname: '/home' });
  expect(spy).toHaveBeenLastCalledWith({
    action: 'POP',
    delta: 1,
    location: {
      hash: '',
      key: expect.any(String),
      pathname: '/home',
      search: '',
      state: null,
    },
  });
  expect(spy).toHaveBeenCalledTimes(2);
}

import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { applyScroll, type ScrollState } from '../../client/scroll.js';

function setup(html = '') {
  const dom = new JSDOM(`<!DOCTYPE html><body>${html}</body>`, {
    url: 'http://localhost/',
  });
  const window = dom.window as unknown as Window;
  const scrollTo = vi.fn();
  window.scrollTo = scrollTo as unknown as Window['scrollTo'];
  return { window, scrollTo };
}

function state(
  overrides: Partial<ScrollState> & { hash?: string }
): ScrollState {
  const { hash = '', ...rest } = overrides;
  return {
    location: { pathname: '/', search: '', hash, state: null, key: 'k' },
    restoreScrollPosition: null,
    preventScrollReset: false,
    ...rest,
  };
}

describe('applyScroll', () => {
  it('restores a saved position', () => {
    const { window, scrollTo } = setup();
    applyScroll(state({ restoreScrollPosition: 120 }), window);
    expect(scrollTo).toHaveBeenCalledWith(0, 120);
  });

  it('leaves the scroll alone when told to', () => {
    const { window, scrollTo } = setup();
    applyScroll(state({ restoreScrollPosition: false }), window);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('scrolls to the element the hash names', () => {
    const { window, scrollTo } = setup('<h2 id="café">Title</h2>');
    const element = window.document.getElementById('café')!;
    element.scrollIntoView = vi.fn();
    applyScroll(state({ hash: '#caf%C3%A9' }), window);
    expect(element.scrollIntoView).toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('scrolls to the top when the hash names nothing', () => {
    const { window, scrollTo } = setup();
    applyScroll(state({ hash: '#missing' }), window);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('scrolls to the top after a navigation', () => {
    const { window, scrollTo } = setup();
    applyScroll(state({}), window);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('keeps the scroll with preventScrollReset', () => {
    const { window, scrollTo } = setup();
    applyScroll(state({ preventScrollReset: true }), window);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

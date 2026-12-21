import { describe, it, expect } from 'vitest';
import { DefaultLayout, isDefaultLayout } from '../../model/default-layout.js';

describe('DefaultLayout', () => {
  it('is a layout component rooted at "/"', () => {
    expect(DefaultLayout.path).toBe('/');
  });

  it('renders nothing on its own: rendering the child route is left to the caller', () => {
    expect(DefaultLayout({})).toBeNull();
  });
});

describe('isDefaultLayout', () => {
  it('recognizes DefaultLayout', () => {
    expect(isDefaultLayout(DefaultLayout)).toBe(true);
  });

  it('recognizes the DefaultLayout of another copy of the router', async () => {
    const copy = await import('../../model/default-layout.js?copy' as string);
    expect(copy.DefaultLayout).not.toBe(DefaultLayout);
    expect(isDefaultLayout(copy.DefaultLayout)).toBe(true);
  });

  it('rejects any other layout', () => {
    const Layout = () => null;
    expect(isDefaultLayout(Layout)).toBe(false);
    expect(isDefaultLayout(undefined)).toBe(false);
    expect(isDefaultLayout({ path: '/' })).toBe(false);
  });
});

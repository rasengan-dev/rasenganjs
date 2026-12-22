// @vitest-environment jsdom
// The popup of blocking errors (RFC-0019, ticket 07, [Decision 0032]).
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fakeBridge, mount } from './fake-bridge.js';

describe('the popup', () => {
  it('opens for a blocking error, on that error', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    expect(popup.isOpen()).toBe(false);

    fake.add('render', 'first');
    fake.add('loader', 'second');
    expect(popup.isOpen()).toBe(true);
    expect(popup.text()).toContain('2 of 2');
    expect(popup.text()).toContain('Loader error');
    expect(popup.text()).toContain('second');

    popup.click('Previous error');
    expect(popup.text()).toContain('1 of 2');
    expect(popup.text()).toContain('first');
  });

  it('stays closed for an error that is not blocking', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('runtime', 'a handler threw');
    fake.add('hydration', 'the markup differs');
    expect(popup.isOpen()).toBe(false);
  });

  it('stays closed for the same error once closed, and opens for a new one', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    const id = fake.add('render', 'broken');

    popup.click('Close, keep in the panel');
    expect(popup.isOpen()).toBe(false);
    fake.again(id);
    expect(popup.isOpen()).toBe(false);

    fake.add('loader', 'another');
    expect(popup.isOpen()).toBe(true);
    expect(popup.text()).toContain('another');
  });

  it('closes with Escape', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('build', 'cannot transform');

    act(() => {
      popup.dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(popup.isOpen()).toBe(false);
  });

  it('closes by itself when the last blocking error leaves', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    const id = fake.add('render', 'broken');
    expect(popup.isOpen()).toBe(true);

    fake.remove(id);
    expect(popup.isOpen()).toBe(false);
  });

  it('gives the focus back to what had it', () => {
    document.body.innerHTML = '<input id="field" />';
    const field = document.getElementById('field') as HTMLInputElement;
    field.focus();

    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('render', 'broken');
    popup.click('Close, keep in the panel');
    expect(document.activeElement).toBe(field);
  });

  it('opens again from the panel, on an error that is not blocking', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('runtime', 'a handler threw');
    expect(popup.isOpen()).toBe(false);

    popup.clickFab();
    popup.click('Show over the page');
    expect(popup.isOpen()).toBe(true);
    expect(popup.text()).toContain('Runtime error');
    expect(popup.text()).toContain('a handler threw');
  });

  it('shows the response a loader threw, and loads the route again', () => {
    const fake = fakeBridge();
    const revalidate = vi.fn().mockResolvedValue(undefined);
    fake.setApp({
      router: {
        subscribe: () => () => {},
        state: {
          navigation: { state: 'idle' },
          revalidation: 'idle',
          errors: {
            'squad/layout': {
              status: 503,
              statusText: 'Service Unavailable',
              data: { reason: 'database stopped' },
              internal: false,
            },
          },
          matches: [
            { route: { id: 'layout' } },
            { route: { id: 'squad/layout' } },
            { route: { id: 'squad/[name]' } },
          ],
        },
        revalidate,
      } as never,
      routes: [
        {
          id: 'squad/layout',
          type: 'layout',
          fullPath: '/squad',
          source: 'src/app/_routes/squad/layout.tsx',
        },
      ],
      mode: 'server',
      version: '',
    });
    const popup = mount(fake.bridge);
    fake.add('loader', '503 Service Unavailable', { routeId: 'squad/layout' });

    expect(popup.text()).toContain('503 Service Unavailable');
    expect(popup.text()).toContain('database stopped');
    expect(popup.text()).toContain('in src/app/_routes/squad/layout.tsx');
    expect(popup.text()).not.toContain('Call stack');

    popup.click('Try again');
    expect(revalidate).toHaveBeenCalledWith({
      routes: ['squad/layout', 'squad/[name]'],
    });
  });

  it('copies the error for an agent', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('render', 'Cannot read properties of undefined', {
      routeId: 'squad/[name]',
      componentStack: '\n    at Member',
    });

    popup.click('Copy for an agent');
    await act(async () => {});
    const text = writeText.mock.calls[0]![0] as string;
    expect(text).toContain('Render error');
    expect(text).toContain('Message: Cannot read properties of undefined');
    expect(text).toContain('Route: squad/[name]');
    expect(text).toContain('at Member');
    expect(popup.text()).toContain('Copied');
  });

  it('shows the message as text, never as HTML', () => {
    const fake = fakeBridge();
    const popup = mount(fake.bridge);
    fake.add('render', '<img src=x onerror=alert(1)>');
    expect(popup.dialog().querySelector('img')).toBeNull();
    expect(popup.text()).toContain('<img src=x onerror=alert(1)>');
  });
});

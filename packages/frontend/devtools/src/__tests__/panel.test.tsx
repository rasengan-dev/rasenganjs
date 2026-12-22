// @vitest-environment jsdom
// The panel, the Errors tab and the preferences (RFC-0019, ticket 10).
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PANEL_HEIGHT,
  HIDDEN_IN_TAB_KEY,
  PREFERENCES_KEY,
} from '../ui/preferences.js';
import { fakeBridge, mount } from './fake-bridge.js';

/** Presses a key on an element, or on the window, as a person would. */
function press(target: EventTarget, key: string, init: KeyboardEventInit = {}) {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        composed: true,
        cancelable: true,
        ...init,
      })
    );
  });
}

/** Lets the timers that move the focus run. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function saved() {
  return JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? '{}');
}

describe('the panel', () => {
  it('opens from the button on Errors, which lists the errors', async () => {
    const fake = fakeBridge();
    const ui = mount(fake.bridge);
    fake.add('runtime', 'a handler threw');
    fake.add('hydration', 'the markup differs');

    ui.clickFab();
    const panel = ui.panel()!;
    expect(panel).not.toBeNull();
    // The button hides while the panel is open
    expect(ui.fab()).toBeNull();

    const tab = panel.querySelector('#rdt-tab-errors')!;
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(tab.textContent).toContain('2 errors');
    const items = panel.querySelectorAll('.rdt-error-item');
    // The newest first, and selected
    expect(items[0]!.textContent).toContain('the markup differs');
    expect(items[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(items[1]!.textContent).toContain('Runtime error');
    // The focus is in the panel, on its tab
    await settle();
    expect(ui.focused()).toBe(tab);
  });

  it('opens on Route without errors, and says when there is no error', () => {
    const ui = mount(fakeBridge().bridge);
    ui.clickFab();
    expect(
      ui.panel()!.querySelector('#rdt-tab-route')!.getAttribute('aria-selected')
    ).toBe('true');
    ui.click('Errors');
    expect(ui.panel()!.textContent).toContain('No errors');
  });

  it('moves through the list with the arrow keys', async () => {
    const fake = fakeBridge();
    const ui = mount(fake.bridge);
    fake.add('runtime', 'first');
    fake.add('runtime', 'second');
    ui.clickFab();
    await settle();

    const list = ui.panel()!.querySelector('.rdt-error-list')!;
    press(list.querySelector('button')!, 'ArrowDown');
    const items = ui.panel()!.querySelectorAll('.rdt-error-item');
    expect(items[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(ui.focused()).toBe(items[1]);
    expect(ui.panel()!.querySelector('.rdt-error-message')!.textContent).toBe(
      'first'
    );
  });

  it('shows an error over the page, and clears one that does not leave by itself', () => {
    const fake = fakeBridge();
    const ui = mount(fake.bridge);
    fake.add('runtime', 'a handler threw');
    ui.clickFab();

    ui.click('Show over the page');
    expect(ui.isOpen()).toBe(true);
    expect(ui.text()).toContain('a handler threw');
    ui.click('Close, keep in the panel');

    ui.click('Clear');
    expect(fake.bridge.errors.entries).toEqual([]);
    expect(ui.panel()!.textContent).toContain('No errors');
  });

  it('has no Clear for an error that leaves once fixed', () => {
    const fake = fakeBridge();
    const ui = mount(fake.bridge);
    fake.add('render', 'broken');
    ui.click('Close, keep in the panel');
    ui.clickFab();
    expect(ui.button('Clear')).toBeUndefined();
    expect(ui.button('Show over the page')).toBeDefined();
  });

  it('opens from the popup on the error it showed', () => {
    const fake = fakeBridge();
    const ui = mount(fake.bridge);
    fake.add('loader', 'first');
    const second = fake.add('loader', 'second');
    expect(ui.isOpen()).toBe(true);
    ui.click('Previous error');

    ui.click('Open in panel');
    expect(ui.isOpen()).toBe(false);
    const selected = ui
      .panel()!
      .querySelector('.rdt-error-item[aria-pressed="true"]')!;
    expect(selected.textContent).toContain('first');
    // The popup stays closed for these errors
    expect(second).toBeGreaterThan(0);
  });

  it('closes with Escape and with its button, and gives the focus back to the button', async () => {
    const ui = mount(fakeBridge().bridge);
    ui.clickFab();
    press(ui.panel()!.querySelector('[role="tab"]')!, 'Escape');
    expect(ui.panel()).toBeNull();
    await settle();
    expect(ui.focused()).toBe(ui.fab());

    ui.clickFab();
    ui.click('Close devtools');
    expect(ui.panel()).toBeNull();
  });

  it('changes its height with the keyboard, and keeps it', () => {
    const ui = mount(fakeBridge().bridge);
    ui.clickFab();
    const edge = ui.panel()!.querySelector('[role="separator"]')!;
    expect(edge.getAttribute('aria-valuenow')).toBe(
      String(DEFAULT_PANEL_HEIGHT)
    );

    press(edge, 'ArrowUp');
    expect(ui.panel()!.style.height).toBe(`${DEFAULT_PANEL_HEIGHT + 24}px`);
    press(edge, 'ArrowDown', { shiftKey: true });
    expect(saved().panelHeight).toBe(DEFAULT_PANEL_HEIGHT + 24 - 96);
  });

  it('opens again on load on its last tab, unless the person turned it off', () => {
    const fake = fakeBridge();
    const first = mount(fake.bridge);
    first.clickFab();
    first.click('Preferences');
    first.unmount();

    const second = mount(fake.bridge);
    expect(second.panel()).not.toBeNull();
    expect(second.panel()!.textContent).toContain('Saved in this browser');
    // Opened on load: the focus stays in the page
    expect(second.focused()).toBeNull();

    second.click('Off');
    second.unmount();
    expect(mount(fake.bridge).panel()).toBeNull();
  });
});

describe('the preferences', () => {
  /** Mounts the devtools with the preferences open. */
  function preferences() {
    const fake = fakeBridge();
    const ui = mount(fake.bridge);
    ui.clickFab();
    ui.click('Preferences');
    return { fake, ui };
  }

  it('change the theme and the side of the panel', () => {
    const { ui } = preferences();
    ui.click('Dark');
    expect(
      ui.shadow.querySelector('.rdt-root')!.getAttribute('data-theme')
    ).toBe('dark');
    ui.click('Top');
    expect(ui.panel()!.dataset.position).toBe('top');
    expect(saved()).toMatchObject({ theme: 'dark', panelPosition: 'top' });
  });

  it('ask for a shortcut before hiding the button for good', () => {
    const { ui } = preferences();
    ui.click('Hide always');
    // Not hidden yet: the shortcut comes first
    expect(saved().button).not.toBe('hidden');
    const recorder = ui.button('Press the keys')!;
    expect(ui.focused()).toBe(recorder);

    // A key alone would take a letter from the page
    press(recorder, 'd', { code: 'KeyD' });
    expect(ui.shadow.textContent).toContain('Add Ctrl, Alt or Cmd');

    press(recorder, 'D', { code: 'KeyD', ctrlKey: true, shiftKey: true });
    expect(saved()).toMatchObject({
      button: 'hidden',
      shortcut: { code: 'KeyD', ctrl: true, shift: true, label: 'D' },
    });
    expect(ui.button('Ctrl + Shift + D')).toBeDefined();

    // The shortcut closes the panel, and the button stays hidden
    press(window, 'D', { code: 'KeyD', ctrlKey: true, shiftKey: true });
    expect(ui.panel()).toBeNull();
    expect(ui.fab()).toBeNull();
    // And opens it again
    press(window, 'D', { code: 'KeyD', ctrlKey: true, shiftKey: true });
    expect(ui.panel()).not.toBeNull();
  });

  it('cancel the recording with Escape, without closing the panel', () => {
    const { ui } = preferences();
    ui.click('Not set');
    press(ui.button('Press the keys')!, 'Escape');
    expect(ui.panel()).not.toBeNull();
    expect(ui.button('Not set')).toBeDefined();
  });

  it('leave the keys to a field the person types in', () => {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        shortcut: { code: 'Period', ctrl: true, label: '.' },
      })
    );
    document.body.innerHTML = '<input id="field" />';
    const ui = mount(fakeBridge().bridge);
    const field = document.getElementById('field')!;

    press(field, '.', { code: 'Period', ctrlKey: true });
    expect(ui.panel()).toBeNull();
    press(document.body, '.', { code: 'Period', ctrlKey: true });
    expect(ui.panel()).not.toBeNull();
  });

  it('hide the button in this tab only: a new tab shows it', () => {
    const { fake, ui } = preferences();
    ui.click('Hide in this tab');
    expect(sessionStorage.getItem(HIDDEN_IN_TAB_KEY)).toBe('1');
    ui.click('Close devtools');
    expect(ui.fab()).toBeNull();
    ui.unmount();

    // Another tab: its own session storage
    sessionStorage.clear();
    expect(mount(fake.bridge).fab()).not.toBeNull();
  });

  it('show the button on hover', () => {
    const { ui } = preferences();
    ui.click('On hover');
    ui.click('Close devtools');
    expect(ui.fab()!.dataset.visibility).toBe('hover');
  });

  it('bring back a hidden button when the shortcut is removed', () => {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        button: 'hidden',
        shortcut: { code: 'Period', ctrl: true, label: '.' },
      })
    );
    const ui = mount(fakeBridge().bridge);
    expect(ui.fab()).toBeNull();
    press(window, '.', { code: 'Period', ctrlKey: true });
    ui.click('Preferences');
    ui.click('Remove');
    expect(saved()).toMatchObject({ shortcut: null, button: 'show' });
  });

  it('never keep a button hidden without a shortcut', () => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ button: 'hidden' }));
    expect(mount(fakeBridge().bridge).fab()).not.toBeNull();
  });
});

describe('without the panel (devtools: false)', () => {
  it('shows no button and no panel, and the popup still opens', () => {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        panelOpen: true,
        shortcut: { code: 'Period', ctrl: true, label: '.' },
      })
    );
    const fake = fakeBridge();
    const ui = mount(fake.bridge, { panel: false });
    expect(ui.fab()).toBeNull();
    // Not even opened again on load, nor by the shortcut
    expect(ui.panel()).toBeNull();
    press(window, '.', { code: 'Period', ctrlKey: true });
    expect(ui.panel()).toBeNull();

    fake.add('render', 'broken');
    expect(ui.isOpen()).toBe(true);
    expect(ui.text()).toContain('broken');
    // Nothing to open it in
    expect(ui.button('Open in panel')).toBeUndefined();
    ui.click('Close');
    expect(ui.isOpen()).toBe(false);
  });
});

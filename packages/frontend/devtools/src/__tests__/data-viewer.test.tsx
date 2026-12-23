// @vitest-environment jsdom
// The data viewer of the Route tab (RFC-0019, section 9, ticket 11): text
// only, one level at a time.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  DataViewer,
  PAGE_SIZE,
  preview,
  TEXT_LIMIT,
} from '../ui/DataViewer.js';

beforeAll(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
});

let root: Root | undefined;
let container: HTMLElement;

function show(data: unknown) {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root!.render(<DataViewer data={data} />));
  return container;
}

/** Opens the level whose line starts with `name`. */
function open(name: string) {
  const toggle = [
    ...container.querySelectorAll<HTMLButtonElement>('.rdt-data-toggle'),
  ].find((button) => button.textContent!.startsWith(`${name}`));
  if (!toggle) throw new Error(`No level "${name}"`);
  act(() => toggle.click());
}

function clickText(text: string) {
  const button = [...container.querySelectorAll('button')].find((element) =>
    element.textContent!.startsWith(text)
  );
  if (!button) throw new Error(`No button "${text}"`);
  act(() => button.click());
}

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

describe('the data viewer', () => {
  it('shows the first level of an object, and opens the next on request', () => {
    show({ trace: { run: 1, ms: 41 }, signedIn: false, count: 6 });
    expect(container.textContent).toContain('trace: { run: 1, ms: 41 }');
    expect(container.textContent).toContain('signedIn: false');
    // The second level is not rendered until opened
    expect(container.querySelectorAll('.rdt-data-node')).toHaveLength(3);
    open('trace');
    expect(container.querySelectorAll('.rdt-data-node')).toHaveLength(5);
    expect(container.textContent).toContain('ms: 41');
  });

  it('shows 10,000 rows a page at a time', () => {
    const rows = Array.from({ length: 10_000 }, (_, index) => ({ index }));
    show({ rows });
    expect(container.textContent).toContain('rows: Array(10000)');
    open('rows');
    expect(container.querySelectorAll('.rdt-data-node')).toHaveLength(
      1 + PAGE_SIZE
    );
    expect(container.textContent).toContain('Show 100 more, of 10,000');
    clickText('Show 100 more');
    expect(container.querySelectorAll('.rdt-data-node')).toHaveLength(
      1 + PAGE_SIZE * 2
    );
  });

  it('stops at a cycle', () => {
    const team: Record<string, unknown> = { name: 'squad' };
    team.self = team;
    show({ team });
    open('team');
    expect(container.textContent).toContain('self: Circular, shown above');
  });

  it('shows HTML as text', () => {
    show({ html: '<img src="x" onerror="alert(1)"><b>bold</b>' });
    expect(container.querySelector('img, b')).toBeNull();
    expect(container.textContent).toContain('<img src=\\"x\\"');
  });

  it('cuts a long text until asked', () => {
    show({ text: 'a'.repeat(TEXT_LIMIT + 100) });
    expect(container.textContent).toContain('Show all 600 characters');
    clickText('Show all');
    expect(container.textContent).toContain('a'.repeat(TEXT_LIMIT + 100));
  });

  it('never calls a getter', () => {
    const getter = vi.fn(() => 'secret');
    const data = { visible: 1 };
    Object.defineProperty(data, 'hidden', { get: getter, enumerable: true });
    show(data);
    expect(container.textContent).toContain('hidden: (getter, not called)');
    expect(getter).not.toHaveBeenCalled();
  });

  it('shows dates, maps, sets and big integers', () => {
    show({
      when: new Date('2026-12-22T10:00:00.000Z'),
      roles: new Map([['Kaede', { title: 'Captain' }]]),
      tags: new Set(['wind', 'water']),
      big: 12345678901234567890n,
      empty: new Map(),
    });
    expect(container.textContent).toContain(
      'when: Date 2026-12-22T10:00:00.000Z'
    );
    expect(container.textContent).toContain('big: 12345678901234567890n');
    expect(container.textContent).toContain('empty: Map(0)');
    open('roles');
    expect(container.textContent).toContain('"Kaede" => { title: "Captain" }');
    open('tags');
    expect(container.textContent).toContain('1: "water"');
  });

  it('reads the state React wrote on a promise, without calling then()', () => {
    const pending = Promise.resolve('later');
    const then = vi.spyOn(pending, 'then');
    const resolved = Object.assign(Promise.resolve(), {
      status: 'fulfilled',
      value: { name: 'Kaede' },
    });
    const rejected = Object.assign(new Promise(() => {}), {
      status: 'rejected',
      reason: new Error('The records room is on fire'),
    });
    show({ pending, resolved, rejected });
    expect(container.textContent).toContain('pending: Promise, pending');
    expect(container.textContent).toContain('resolved: Promise, resolved');
    open('resolved');
    expect(container.textContent).toContain('value: { name: "Kaede" }');
    open('rejected');
    expect(container.textContent).toContain(
      'reason: Error: The records room is on fire'
    );
    expect(then).not.toHaveBeenCalled();
  });

  it('shows a value that is not an object on one line', () => {
    show('just text');
    expect(container.textContent).toContain('data: "just text"');
    act(() => root!.render(<DataViewer data={undefined} />));
    expect(container.textContent).toBe('No data.');
  });
});

describe('preview()', () => {
  it('says what a value holds without its whole content', () => {
    expect(preview([1, 'two', null])).toBe('[1, "two", null]');
    expect(preview(new Array(6).fill(0))).toBe('Array(6)');
    expect(preview(new Date('invalid'))).toBe('Invalid Date');
    expect(preview(function load() {})).toBe('ƒ load()');
    expect(preview(new URL('https://rasengan.dev/docs'))).toBe(
      'URL https://rasengan.dev/docs'
    );
    expect(preview({ a: 1, b: 2, c: 3, d: 4, e: 5 })).toBe(
      '{ a: 1, b: 2, c: 3, d: 4, … }'
    );
    expect(preview(new (class Member {})())).toBe('Member {}');
    expect(preview(Object.create(null))).toBe('{}');
  });
});

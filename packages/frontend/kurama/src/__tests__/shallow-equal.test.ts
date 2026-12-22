import { describe, expect, it } from 'vitest';
import { shallowEqual } from '../state/utils/shallow-equal.js';

describe('shallowEqual', () => {
  const shared = {};

  it.each([
    ['the same primitive', 1, 1],
    ['NaN', NaN, NaN],
    ['objects with the same entries', { a: 1, shared }, { shared, a: 1 }],
    ['arrays with the same items', [1, shared], [1, shared]],
    ['empty objects', {}, {}],
  ])('accepts %s', (_, a, b) => {
    expect(shallowEqual(a, b)).toBe(true);
  });

  it.each([
    ['different primitives', 1, 2],
    ['null and an object', null, {}],
    ['a different entry', { a: 1 }, { a: 2 }],
    ['a missing entry', { a: 1, b: 2 }, { a: 1 }],
    ['an undefined entry and another key', { a: undefined }, { b: 1 }],
    ['entries equal only in depth', { a: {} }, { a: {} }],
    ['arrays of different lengths', [1], [1, 2]],
    ['an array and an object', [], {}],
    ['two maps', new Map([[1, 1]]), new Map([[1, 2]])],
    ['two dates', new Date(0), new Date(1)],
  ])('refuses %s', (_, a, b) => {
    expect(shallowEqual(a, b)).toBe(false);
  });
});

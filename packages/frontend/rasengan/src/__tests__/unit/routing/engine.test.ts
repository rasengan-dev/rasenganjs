// The two routing engines, exchanged at build time (RFC-0018, ticket 15).
import { describe, expect, it } from 'vitest';
import * as router from '@rasenganjs/router/react';
import * as rasengan from '../../../index.js';
import * as own from '../../../routing/engine/rasengan.js';

describe('the routing engines', () => {
  it('export the same names', async () => {
    // Not written as an import the engine plugin replaces
    const name = 'react-router';
    const reactRouter = await import(`../../../routing/engine/${name}.ts`);
    expect(Object.keys(own).sort()).toEqual(Object.keys(reactRouter).sort());
    expect(reactRouter.useNavigate).not.toBe(own.useNavigate);
  });

  it('give `rasengan` the engine of the build', () => {
    const isOwn = process.env.RASENGAN_ROUTER === 'rasengan';
    expect(rasengan.useNavigate === router.useNavigate).toBe(isOwn);
    expect(rasengan.Link === (router.Link as unknown)).toBe(isOwn);
    expect(rasengan.Outlet === (router.Outlet as unknown)).toBe(isOwn);
  });

  it("say what to use in place of React Router's own functions", () => {
    expect(() => own.useFetcher()).toThrow('useFetcher() does not exist');
  });
});

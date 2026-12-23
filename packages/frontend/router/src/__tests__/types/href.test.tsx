// `Register` is empty here: every type accepts anything. The types of an
// application that filled it are tested in `type-tests/`.
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  defineLoader,
  href,
  type LinkTo,
  type NavigateTo,
} from '../../index.js';
import {
  useLoaderData,
  useParams,
  useRouteLoaderData,
  type LinkProps,
} from '../../react.js';

describe('href()', () => {
  it('writes and encodes the params', () => {
    expect(href('/users/:id', { id: 42 })).toBe('/users/42');
    expect(href('/users/:id', { id: 'a/b é' })).toBe('/users/a%2Fb%20%C3%A9');
    expect(href('/docs/*', { '*': 'a/b' })).toBe('/docs/a/b');
    expect(href('/about')).toBe('/about');
  });

  it('leaves an optional segment without a value out', () => {
    expect(href('/:locale?/about')).toBe('/about');
    expect(href('/:locale?/about', { locale: 'fr' })).toBe('/fr/about');
    expect(href('/:locale?')).toBe('/');
  });

  it('throws when a param is missing', () => {
    expect(() => href('/users/:id')).toThrow('Missing ":id" param');
  });
});

describe('the types without a Register', () => {
  it('accept any path, param and route', () => {
    expectTypeOf<string>().toExtend<LinkTo>();
    expectTypeOf<string>().toExtend<NavigateTo>();
    expectTypeOf<string>().toExtend<LinkProps['to']>();
    expectTypeOf(href).returns.toEqualTypeOf<string>();
    expectTypeOf(useParams).returns.toEqualTypeOf<
      Readonly<Partial<Record<string, string | undefined>>>
    >();
    const useTyped = () => useParams<{ id: string }>();
    expectTypeOf(useTyped).returns.toEqualTypeOf<Readonly<{ id?: string }>>();
    expectTypeOf(useRouteLoaderData<string>)
      .parameter(0)
      .toEqualTypeOf<string>();
  });

  it('give the loader data as it arrives in the browser', () => {
    const loader = defineLoader(async () => ({
      props: { at: new Date(), run: () => 1 },
    }));
    expectTypeOf(useLoaderData<typeof loader>).returns.toEqualTypeOf<{
      props: { at: Date; run: undefined };
    }>();
    expectTypeOf(useLoaderData<{ a: 1 }>).returns.toEqualTypeOf<{ a: 1 }>();
    expectTypeOf(useLoaderData).returns.toEqualTypeOf<unknown>();
  });
});

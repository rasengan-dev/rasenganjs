import { describe, expectTypeOf, it } from 'vitest';
import { defineLoader, type PageProps } from '../../index.js';

describe('defineLoader() and PageProps', () => {
  it('give the props as they arrive in the browser', () => {
    const loader = defineLoader(async ({ params }) => ({
      props: {
        id: params.id,
        joined: new Date(),
        tags: new Set(['a']),
        activity: Promise.resolve([1, 2]),
        format: () => 'x',
      },
    }));

    type Props = PageProps<typeof loader>;
    expectTypeOf<Props['joined']>().toEqualTypeOf<Date>();
    expectTypeOf<Props['tags']>().toEqualTypeOf<Set<string>>();
    expectTypeOf<Props['activity']>().toEqualTypeOf<Promise<number[]>>();
    expectTypeOf<Props['format']>().toEqualTypeOf<undefined>();
    expectTypeOf<Props['params']>().toEqualTypeOf<
      Record<string, string | undefined>
    >();
  });

  it('returns the function as it is', async () => {
    const fn = async () => ({ props: { a: 1 } });
    expectTypeOf(defineLoader(fn)).returns.resolves.toEqualTypeOf<{
      props: { a: number };
    }>();
  });
});

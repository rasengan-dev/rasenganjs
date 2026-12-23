import { describe, expectTypeOf, it } from 'vitest';
import {
  defineClientLoader,
  defineLoader,
  type ClientLoaderArgs,
  type PageProps,
} from '../../index.js';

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

// RFC-0020, ticket 02 (Decision 0035)
describe('defineClientLoader()', () => {
  const loader = defineLoader(async ({ params }) => ({
    props: { id: params.id, joined: new Date(), format: () => 'x' },
  }));

  it('infers its result without a type argument, and has no serverLoader', () => {
    const clientLoader = defineClientLoader(async ({ params, request }) => {
      expectTypeOf(params).toEqualTypeOf<Record<string, string | undefined>>();
      expectTypeOf(request).toEqualTypeOf<Request>();
      return { props: { count: 1 } };
    });

    expectTypeOf<
      PageProps<typeof clientLoader>['count']
    >().toEqualTypeOf<number>();
    expectTypeOf<ClientLoaderArgs>().not.toHaveProperty('serverLoader');
  });

  it('gives serverLoader() the server data as it arrives in the browser', () => {
    defineClientLoader<typeof loader>(async ({ serverLoader }) => {
      const result = await serverLoader();
      expectTypeOf(result.props.joined).toEqualTypeOf<Date>();
      expectTypeOf(result.props.format).toEqualTypeOf<undefined>();
      return result;
    });
  });

  it('gives the page the props of the server loader', () => {
    const clientLoader = defineClientLoader<typeof loader>(
      async ({ serverLoader }) => serverLoader()
    );
    type Props = PageProps<typeof clientLoader>;
    expectTypeOf<Props['joined']>().toEqualTypeOf<Date>();
    expectTypeOf<Props['id']>().toEqualTypeOf<string | undefined>();
  });

  it('refuses a result that does not have the shape of the server loader', () => {
    // @ts-expect-error: `joined` is missing, the page would lose it
    defineClientLoader<typeof loader>(async () => ({ props: { id: 'a' } }));
    // @ts-expect-error: `id` is a string, not a number
    defineClientLoader<typeof loader>(async ({ serverLoader }) => {
      const { props } = await serverLoader();
      return { props: { ...props, id: 1 } };
    });
  });

  it('accepts hydrate, and returns the function as it is', () => {
    const fn = async () => ({ props: {} });
    const clientLoader = defineClientLoader(fn);
    clientLoader.hydrate = true;
    expectTypeOf<(typeof clientLoader)['hydrate']>().toEqualTypeOf<
      boolean | undefined
    >();
    expectTypeOf(clientLoader).returns.resolves.toEqualTypeOf<{
      props: {};
    }>();
  });
});

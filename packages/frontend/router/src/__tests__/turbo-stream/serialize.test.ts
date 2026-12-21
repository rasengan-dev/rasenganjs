import { describe, expectTypeOf, it } from 'vitest';
import type { Serialize } from '../../turbo-stream.js';

describe('Serialize', () => {
  it('keeps what turbo-stream carries as it is', () => {
    expectTypeOf<Serialize<string>>().toEqualTypeOf<string>();
    expectTypeOf<Serialize<number>>().toEqualTypeOf<number>();
    expectTypeOf<Serialize<boolean>>().toEqualTypeOf<boolean>();
    expectTypeOf<Serialize<null>>().toEqualTypeOf<null>();
    expectTypeOf<Serialize<undefined>>().toEqualTypeOf<undefined>();
    expectTypeOf<Serialize<bigint>>().toEqualTypeOf<bigint>();
    expectTypeOf<Serialize<Date>>().toEqualTypeOf<Date>();
    expectTypeOf<Serialize<URL>>().toEqualTypeOf<URL>();
    expectTypeOf<Serialize<RegExp>>().toEqualTypeOf<RegExp>();
    expectTypeOf<Serialize<Error>>().toEqualTypeOf<Error>();
    expectTypeOf<Serialize<TypeError>>().toEqualTypeOf<TypeError>();
  });

  it('turns functions into undefined', () => {
    expectTypeOf<Serialize<() => void>>().toEqualTypeOf<undefined>();
    expectTypeOf<
      Serialize<{ name: string; greet: () => string }>
    >().toEqualTypeOf<{ name: string; greet: undefined }>();
  });

  it('serializes the content of promises, maps and sets', () => {
    expectTypeOf<Serialize<Promise<Date>>>().toEqualTypeOf<Promise<Date>>();
    expectTypeOf<Serialize<Promise<{ run: () => void }>>>().toEqualTypeOf<
      Promise<{ run: undefined }>
    >();
    expectTypeOf<Serialize<Map<string, Date>>>().toEqualTypeOf<
      Map<string, Date>
    >();
    expectTypeOf<Serialize<Set<() => void>>>().toEqualTypeOf<Set<undefined>>();
  });

  it('serializes arrays and tuples', () => {
    expectTypeOf<Serialize<Date[]>>().toEqualTypeOf<Date[]>();
    expectTypeOf<Serialize<[string, () => void]>>().toEqualTypeOf<
      [string, undefined]
    >();
    expectTypeOf<Serialize<[]>>().toEqualTypeOf<[]>();
  });

  it('keeps the properties of class instances', () => {
    class User {
      constructor(
        public name: string,
        public joined: Date
      ) {}
      greet() {
        return this.name;
      }
    }
    expectTypeOf<Serialize<User>>().toEqualTypeOf<{
      name: string;
      joined: Date;
      greet: undefined;
    }>();
  });

  it('serializes nested loader data', () => {
    type LoaderData = {
      user: { id: bigint; tags: Set<string>; save: () => Promise<void> };
      comments: Promise<Array<{ at: Date; body: string }>>;
    };
    expectTypeOf<Serialize<LoaderData>>().toEqualTypeOf<{
      user: { id: bigint; tags: Set<string>; save: undefined };
      comments: Promise<Array<{ at: Date; body: string }>>;
    }>();
  });
});

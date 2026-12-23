/**
 * Compare two values by reference, then, for two arrays or two plain objects, by the reference of each of their
 * entries. Any other object (`Map`, `Date`, class instance) keeps its content out of its own keys, so it is only
 * compared by reference.
 * @param a
 * @param b
 * @returns
 */
export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;

  const comparable =
    (Array.isArray(a) && Array.isArray(b)) ||
    (isPlainObject(a) && isPlainObject(b));

  if (!comparable) return false;

  const keys = Reflect.ownKeys(a as object);

  return (
    keys.length === Reflect.ownKeys(b as object).length &&
    keys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(b, key) &&
        Object.is(a[key], b[key])
    )
  );
}

function isPlainObject(value: unknown): value is object {
  if (typeof value !== 'object' || value === null) return false;

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

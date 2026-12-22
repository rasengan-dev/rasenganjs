// The data of a loader (RFC-0019, section 9): shown as text, never as HTML,
// one level at a time. A level is read only when it is opened, so a cycle, a
// `Map` of 10,000 rows or a long text cost nothing until asked. Nothing is
// called on the data: a getter shows as such, and a promise shows the state
// React wrote on it, without `then()`, which would mark a rejection as
// handled and hide it from the application.
import { useEffect, useState, type ReactNode } from 'react';

/** The children of a level shown at once; the rest on request. */
export const PAGE_SIZE = 100;

/** The characters of a text shown before "Show all". */
export const TEXT_LIMIT = 500;

/** How often a pending promise is read again, in milliseconds. */
const PROMISE_POLL = 500;

/** A property read without calling its getter. */
type Child = readonly [key: string, value: unknown, getter?: boolean];

/** The state React writes on a promise it reads with `use()`. */
interface TrackedPromise {
  status?: 'pending' | 'fulfilled' | 'rejected';
  value?: unknown;
  reason?: unknown;
}

function isPromise(value: object): value is Promise<unknown> {
  return (
    value instanceof Promise ||
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/** The name of the class of an object, `Object` for a plain one. */
function className(value: object): string {
  const prototype = Object.getPrototypeOf(value);
  if (prototype === null) return 'Object';
  const name = (prototype as { constructor?: { name?: unknown } }).constructor
    ?.name;
  return typeof name === 'string' && name ? name : 'Object';
}

/** The own properties of an object, getters not called. */
function properties(value: object): Child[] {
  const children: Child[] = [];
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor) continue;
    if ('value' in descriptor) children.push([key, descriptor.value]);
    else children.push([key, undefined, true]);
  }
  return children;
}

/** What can be opened under a value, or `null` for a value without children. */
export function childrenOf(value: unknown): Child[] | null {
  if (value === null || typeof value !== 'object') return null;
  if (value instanceof Date || value instanceof RegExp) return null;
  if (value instanceof Map) {
    return [...value.entries()].map(([key, item], index) => [
      `${index}`,
      { key, value: item } satisfies MapEntry,
    ]);
  }
  if (value instanceof Set) {
    return [...value.values()].map((item, index) => [`${index}`, item]);
  }
  if (isPromise(value)) {
    const tracked = value as TrackedPromise;
    if (tracked.status === 'fulfilled') return [['value', tracked.value]];
    if (tracked.status === 'rejected') return [['reason', tracked.reason]];
    return null;
  }
  if (value instanceof Error) {
    const children: Child[] = [
      ['message', value.message],
      ...(value.stack ? [['stack', value.stack] as const] : []),
    ];
    return [...children, ...properties(value)];
  }
  return properties(value);
}

/** An entry of a `Map`, shown as `key => value`. */
interface MapEntry {
  readonly key: unknown;
  readonly value: unknown;
}

/** A string between quotes, its quotes and line breaks escaped. */
function quote(text: string): string {
  return JSON.stringify(text);
}

/** One line for a value: its kind and what it holds, never its whole content. */
export function preview(value: unknown, depth = 0): string {
  switch (typeof value) {
    case 'string': {
      const short = value.length > 60 && depth > 0;
      return quote(short ? `${value.slice(0, 60)}…` : value);
    }
    case 'number':
    case 'boolean':
      return String(value);
    case 'bigint':
      return `${value}n`;
    case 'undefined':
      return 'undefined';
    case 'symbol':
      return value.toString();
    case 'function':
      return `ƒ ${value.name || 'anonymous'}()`;
  }
  if (value === null) return 'null';

  const object = value as object;
  if (object instanceof Date) {
    return Number.isNaN(object.getTime())
      ? 'Invalid Date'
      : `Date ${object.toISOString()}`;
  }
  if (object instanceof RegExp) return object.toString();
  if (typeof URL !== 'undefined' && object instanceof URL) {
    return `URL ${object.href}`;
  }
  if (object instanceof Map) return `Map(${object.size})`;
  if (object instanceof Set) return `Set(${object.size})`;
  if (Array.isArray(object)) {
    if (depth > 0 || object.length > 5) return `Array(${object.length})`;
    return `[${object.map((item) => preview(item, depth + 1)).join(', ')}]`;
  }
  if (isPromise(object)) {
    const tracked = object as TrackedPromise;
    if (tracked.status === 'fulfilled') return 'Promise, resolved';
    if (tracked.status === 'rejected') return 'Promise, rejected';
    return 'Promise, pending';
  }
  if (object instanceof Error) return `${object.name}: ${object.message}`;

  // A few properties of a plain object, read without calling a getter
  const name = className(object);
  if (depth > 0) return name === 'Object' ? '{…}' : name;
  const parts: string[] = [];
  let count = 0;
  for (const key in object) {
    if (!Object.prototype.hasOwnProperty.call(object, key)) continue;
    count += 1;
    if (parts.length >= 4) continue;
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    parts.push(
      `${key}: ${descriptor && 'value' in descriptor ? preview(descriptor.value, 1) : '(getter)'}`
    );
  }
  const more = count > parts.length ? ', …' : '';
  const body = parts.length ? `{ ${parts.join(', ')}${more} }` : '{}';
  return name === 'Object' ? body : `${name} ${body}`;
}

/** The kind of a value, for its color. */
function kindOf(value: unknown): string {
  if (value === null || value === undefined) return 'literal';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'number' || typeof value === 'bigint') return 'number';
  if (typeof value === 'boolean') return 'literal';
  return 'object';
}

/** A text longer than the limit, cut until asked. */
function LongText({ text }: { text: string }) {
  const [all, setAll] = useState(false);
  if (text.length <= TEXT_LIMIT || all) {
    return (
      <span className="rdt-data-value" data-kind="string">
        {quote(text)}
      </span>
    );
  }
  return (
    <>
      <span className="rdt-data-value" data-kind="string">
        {quote(`${text.slice(0, TEXT_LIMIT)}…`)}
      </span>
      <button
        type="button"
        className="rdt-data-more"
        onClick={() => setAll(true)}
      >
        Show all {text.length.toLocaleString('en')} characters
      </button>
    </>
  );
}

/** Reads a pending promise again until React settles it. */
function usePromisePoll(value: unknown) {
  const [, setTick] = useState(0);
  const pending =
    value !== null &&
    typeof value === 'object' &&
    isPromise(value) &&
    (value as TrackedPromise).status !== 'fulfilled' &&
    (value as TrackedPromise).status !== 'rejected';
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => setTick((tick) => tick + 1), PROMISE_POLL);
    return () => clearInterval(timer);
  }, [pending]);
}

/** The children of an opened level, a page at a time. */
function Children({
  items,
  ancestors,
  isMap,
}: {
  items: Child[];
  ancestors: readonly object[];
  isMap: boolean;
}) {
  const [shown, setShown] = useState(PAGE_SIZE);
  if (items.length === 0) {
    return <div className="rdt-data-empty">Empty</div>;
  }
  return (
    <ul className="rdt-data-children" role="group">
      {items
        .slice(0, shown)
        .map(([key, value, getter]) =>
          isMap ? (
            <MapRow key={key} entry={value as MapEntry} ancestors={ancestors} />
          ) : (
            <DataNode
              key={key}
              name={key}
              value={value}
              getter={getter}
              ancestors={ancestors}
            />
          )
        )}
      {items.length > shown && (
        <li>
          <button
            type="button"
            className="rdt-data-more"
            onClick={() => setShown((count) => count + PAGE_SIZE)}
          >
            Show {Math.min(PAGE_SIZE, items.length - shown)} more, of{' '}
            {items.length.toLocaleString('en')}
          </button>
        </li>
      )}
    </ul>
  );
}

/** An entry of a `Map`: its key, then its value, each opened on its own. */
function MapRow({
  entry,
  ancestors,
}: {
  entry: MapEntry;
  ancestors: readonly object[];
}) {
  return (
    <DataNode
      name={preview(entry.key, 1)}
      value={entry.value}
      ancestors={ancestors}
      arrow
    />
  );
}

/**
 * One value: its name, and a one-line preview. A value with children opens
 * to show them; the levels under it are read only then.
 */
export function DataNode({
  name,
  value,
  getter,
  ancestors = [],
  defaultOpen = false,
  arrow,
}: {
  name: string;
  value: unknown;
  getter?: boolean;
  ancestors?: readonly object[];
  defaultOpen?: boolean;
  /** A key of a `Map`: `key => value`. */
  arrow?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  usePromisePoll(value);

  let content: ReactNode;
  let items: Child[] | null = null;
  const circular =
    value !== null && typeof value === 'object' && ancestors.includes(value);

  if (getter) {
    content = <span className="rdt-data-note">(getter, not called)</span>;
  } else if (circular) {
    content = <span className="rdt-data-note">Circular, shown above</span>;
  } else if (typeof value === 'string') {
    content = <LongText text={value} />;
  } else {
    items = open ? childrenOf(value) : null;
    content = (
      <span className="rdt-data-value" data-kind={kindOf(value)}>
        {preview(value)}
      </span>
    );
  }

  const openable =
    !getter &&
    !circular &&
    typeof value === 'object' &&
    value !== null &&
    hasChildren(value);
  const separator = arrow ? ' => ' : ': ';

  return (
    <li className="rdt-data-node">
      {openable ? (
        <button
          type="button"
          className="rdt-data-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="rdt-data-key">{name}</span>
          {separator}
          {content}
        </button>
      ) : (
        <div className="rdt-data-leaf">
          <span className="rdt-data-key">{name}</span>
          {separator}
          {content}
        </div>
      )}
      {open && items && (
        <Children
          items={items}
          ancestors={[...ancestors, value as object]}
          isMap={value instanceof Map}
        />
      )}
    </li>
  );
}

/** Whether a value has a level to open, without reading it. */
function hasChildren(value: object): boolean {
  if (value instanceof Date || value instanceof RegExp) return false;
  if (value instanceof Map || value instanceof Set) return value.size > 0;
  if (isPromise(value)) {
    const status = (value as TrackedPromise).status;
    return status === 'fulfilled' || status === 'rejected';
  }
  if (value instanceof Error) return true;
  for (const key in value) {
    if (Object.prototype.hasOwnProperty.call(value, key)) return true;
  }
  return false;
}

/**
 * The data of a route. A plain object shows its properties, the first level
 * open; any other value shows as one line that opens.
 */
export function DataViewer({ data }: { data: unknown }) {
  if (data === undefined) {
    return <p className="rdt-data-none">No data.</p>;
  }
  const plain =
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    className(data) === 'Object';
  if (plain) {
    const items = properties(data);
    return (
      <div className="rdt-data" aria-label="Data of the loader">
        <Children items={items} ancestors={[data]} isMap={false} />
      </div>
    );
  }
  return (
    <div className="rdt-data" aria-label="Data of the loader">
      <ul className="rdt-data-children" role="group">
        <DataNode name="data" value={data} defaultOpen />
      </ul>
    </div>
  );
}

// What the SEO tab shows (RFC-0019, section 10, ticket 14): the metadata of
// the page, with the route that set each tag and the ones it hides, compared
// with the `<head>` of the document. The rule is the router's
// (`resolveMetadata()`): the route closest to the page wins.
import {
  resolveMetadata,
  type BranchMetadata,
  type Metadata,
  type ResolvedTag,
} from '@rasenganjs/router';

/** One route of the branch, with what it gave and what its module declares. */
export interface SeoRoute extends BranchMetadata {
  /**
   * The metadata of its module (`metadata`), before its loader: a tag with
   * this value comes from there, any other from the loader. `undefined`
   * while the module is not read.
   */
  readonly staticMeta?: Metadata;
}

/** A tag of the `<head>`, as the browser holds it. */
export interface HeadTag {
  readonly key: string;
  readonly value: string;
  /** Written by the router (`data-rg`), not by the template. */
  readonly managed: boolean;
}

/** How a tag of the page stands in the `<head>`. */
export type HeadState =
  | { readonly kind: 'same' }
  | { readonly kind: 'absent' }
  | { readonly kind: 'differs'; readonly values: readonly string[] }
  /** Written more than once: crawlers may read either. */
  | { readonly kind: 'twice'; readonly values: readonly string[] };

/** One line of the table. */
export interface SeoRow {
  readonly key: string;
  /** Absent for a tag the page misses. */
  readonly tag?: ResolvedTag;
  /**
   * Where the value comes from: the module of the route, its loader, or the
   * default `generateMetadata()` writes (`og:type`, `twitter:card`).
   */
  readonly origin?: 'metadata' | 'loader' | 'default';
  readonly head: HeadState;
  /** A tag the page misses: a warning, or only a note. */
  readonly missing?: { readonly warning: boolean; readonly message: string };
}

export interface SeoReport {
  readonly rows: readonly SeoRow[];
  /** What the tab counts: missing title, description and preview image. */
  readonly warnings: number;
  /** Tags of the `<head>` the routes did not set: the template's, or stale. */
  readonly extra: readonly HeadTag[];
  /** What the previews show, after the fallbacks of sites. */
  readonly preview: {
    readonly title?: string;
    readonly description?: string;
    readonly image?: string;
  };
}

/** The tags the head may hold that the tab speaks of, besides the routes'. */
const WATCHED_LINKS = new Set([
  'icon',
  'canonical',
  'alternate',
  'manifest',
  'apple-touch-icon',
]);

function watched(key: string): boolean {
  if (key === 'title' || key === 'description') return true;
  if (key.startsWith('og:') || key.startsWith('twitter:')) return true;
  return key.startsWith('link:') && WATCHED_LINKS.has(key.slice(5));
}

/**
 * The tags of a `<head>`, under the keys `resolveMetadata()` gives: `title`,
 * a meta tag by its `property` or its `name`, a link by its `rel`.
 */
export function readHead(head: ParentNode, title: string): HeadTag[] {
  const tags: HeadTag[] = [];
  if (title) tags.push({ key: 'title', value: title, managed: false });
  head.querySelectorAll('meta, link').forEach((element) => {
    const managed = element.getAttribute('data-rg') === 'true';
    if (element.tagName.toLowerCase() === 'link') {
      const rel = element.getAttribute('rel');
      const href = element.getAttribute('href');
      if (rel && href !== null) {
        tags.push({ key: `link:${rel}`, value: href, managed });
      }
      return;
    }
    const key =
      element.getAttribute('property') ?? element.getAttribute('name');
    const value = element.getAttribute('content');
    if (key && value !== null) tags.push({ key, value, managed });
  });
  return tags;
}

/** The tags `generateMetadata()` writes with a default value. */
const DEFAULTS: readonly (readonly [
  prefix: string,
  key: string,
  value: string,
])[] = [
  ['og:', 'og:type', 'website'],
  ['twitter:', 'twitter:card', 'summary_large_image'],
];

/** The tags the tab always lists, set or not. */
const EXPECTED: readonly {
  key: string;
  missing: (has: (key: string) => boolean) => SeoRow['missing'];
}[] = [
  {
    key: 'title',
    missing: () => ({
      warning: true,
      message: 'Missing: search results show the address',
    }),
  },
  {
    key: 'description',
    missing: () => ({
      warning: true,
      message: 'Missing: search engines pick a sentence of the page',
    }),
  },
  {
    key: 'og:image',
    missing: () => ({
      warning: true,
      message: 'Missing: shared links have no picture',
    }),
  },
  {
    key: 'twitter:image',
    missing: (has) =>
      has('og:image')
        ? { warning: false, message: 'Not set: falls back to og:image' }
        : { warning: false, message: 'Not set, and no og:image either' },
  },
];

/** The value a route's module gives for a tag, if any. */
function staticValue(route: SeoRoute, key: string): string | undefined {
  if (!route.staticMeta) return undefined;
  return resolveMetadata([
    { routeId: route.routeId, meta: route.staticMeta },
  ]).tags.find((tag) => tag.key === key)?.value;
}

/** How a tag of the page stands in the head. */
function headState(value: string, inHead: readonly HeadTag[]): HeadState {
  if (inHead.length === 0) return { kind: 'absent' };
  const values = inHead.map((tag) => tag.value);
  if (inHead.length > 1) return { kind: 'twice', values };
  return values[0] === value ? { kind: 'same' } : { kind: 'differs', values };
}

/** The report of a page: its tags, how the head holds them, what it misses. */
export function describeSeo(
  branch: readonly SeoRoute[],
  head: readonly HeadTag[]
): SeoReport {
  const { tags } = resolveMetadata(branch);
  const byKey = new Map(tags.map((tag) => [tag.key, tag]));
  const has = (key: string) => byKey.has(key);
  const headOf = (key: string) => head.filter((tag) => tag.key === key);

  const tagRow = (tag: ResolvedTag): SeoRow => {
    const route = branch.find((other) => other.routeId === tag.routeId);
    return {
      key: tag.key,
      tag,
      // Unknown while the module of the route is not read
      origin:
        route?.staticMeta === undefined
          ? undefined
          : staticValue(route, tag.key) === tag.value
            ? 'metadata'
            : 'loader',
      head: headState(tag.value, headOf(tag.key)),
    };
  };
  const missingRow = (expected: (typeof EXPECTED)[number]): SeoRow => ({
    key: expected.key,
    head: { kind: 'absent' },
    missing: expected.missing(has),
  });

  // The title and the description first, set or not; then the tags in the
  // order of the head; then the pictures the page misses
  const [title, description, ...pictures] = EXPECTED;
  const rows: SeoRow[] = [];
  for (const expected of [title!, description!]) {
    const tag = byKey.get(expected.key);
    rows.push(tag ? tagRow(tag) : missingRow(expected));
  }
  for (const tag of tags) {
    if (tag.key !== 'title' && tag.key !== 'description')
      rows.push(tagRow(tag));
  }
  // What `generateMetadata()` adds when a route sets Open Graph or Twitter
  for (const [prefix, key, value] of DEFAULTS) {
    if (has(key) || !tags.some((tag) => tag.key.startsWith(prefix))) continue;
    rows.push({
      key,
      tag: { key, value, routeId: '', hidden: [] },
      origin: 'default',
      head: headState(value, headOf(key)),
    });
  }
  for (const expected of pictures) {
    if (!has(expected.key)) rows.push(missingRow(expected));
  }

  const listed = new Set(rows.map((row) => row.key));
  const extra = head.filter((tag) => watched(tag.key) && !listed.has(tag.key));

  const value = (key: string) => byKey.get(key)?.value;
  return {
    rows,
    warnings: rows.filter((row) => row.missing?.warning).length,
    extra,
    // As sites read them: Open Graph first, then the page's own
    preview: {
      title: value('og:title') ?? value('title'),
      description: value('og:description') ?? value('description'),
      image: value('og:image') ?? value('twitter:image'),
    },
  };
}

/** The address of a search result: `localhost:5731 › company › team`. */
export function searchAddress(url: URL): string {
  const parts = url.pathname.split('/').filter(Boolean);
  return [url.host, ...parts.map(decodeURIComponent)].join(' › ');
}

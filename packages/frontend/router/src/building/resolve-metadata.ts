// The metadata of a page, from the metadata of each route of its branch: one
// rule for the server and the browser (RFC-0019, ticket 14). For each tag,
// the route closest to the page wins: the page over its layouts, the nearest
// layout over the root. The others are kept as hidden, for the devtools.
import type { Metadata, MetadataLink, MetaTag } from '../model/types.js';

/** The metadata one route of the branch gave. */
export interface BranchMetadata {
  readonly routeId: string;
  readonly meta?: Metadata;
}

/** One tag of the page: its value, the route that set it, and those it hides. */
export interface ResolvedTag {
  /** What identifies it in `<head>`: `title`, `og:image`, `link:icon`. */
  readonly key: string;
  readonly value: string;
  readonly routeId: string;
  /** The routes that set it too, from the closest to the page. */
  readonly hidden: readonly {
    readonly routeId: string;
    readonly value: string;
  }[];
}

export interface ResolvedMetadata {
  /** What `generateMetadata()` renders, with the title and the description. */
  readonly metadata: Metadata;
  /** Every tag, in the order of `<head>`. */
  readonly tags: readonly ResolvedTag[];
}

/** The fields of Open Graph and Twitter, as `generateMetadata()` names them. */
const OPEN_GRAPH = [
  'title',
  'description',
  'url',
  'image',
  'width',
  'height',
  'type',
] as const;
const TWITTER = [
  'card',
  'site',
  'creator',
  'image',
  'title',
  'description',
] as const;

/** One tag a route sets, before the routes are compared. */
interface RouteTag {
  key: string;
  value: string;
  /** The object to render, for a meta tag or a link. */
  item?: MetaTag | MetadataLink;
}

/** The key of a meta tag: `generateMetadata()` renders it under this name. */
function metaTagKey(tag: MetaTag): string | undefined {
  return tag.property ?? tag.name;
}

/** The key of a link: one link by `rel`, as `mergeLoaderMetadata()` keeps them. */
function linkKey(link: MetadataLink): string {
  return `link:${link.rel}`;
}

/**
 * The tags a route sets. Empty values are not set: `mergeLoaderMetadata()`
 * gives every route empty Open Graph and Twitter fields, and a Twitter card
 * alone, its default, says nothing either.
 */
function tagsOf(meta: Metadata | undefined): RouteTag[] {
  if (!meta) return [];
  const tags: RouteTag[] = [];
  const add = (key: string, value: unknown, item?: RouteTag['item']) => {
    if (typeof value === 'string' && value !== '')
      tags.push({ key, value, item });
  };

  add('title', meta.title);
  add('description', meta.description);

  const openGraph = meta.openGraph as Record<string, unknown> | undefined;
  for (const field of OPEN_GRAPH) add(`og:${field}`, openGraph?.[field]);

  const twitter = meta.twitter as Record<string, unknown> | undefined;
  const twitterSaysSomething = TWITTER.some(
    (field) =>
      field !== 'card' &&
      typeof twitter?.[field] === 'string' &&
      twitter[field] !== ''
  );
  for (const field of TWITTER) {
    if (field === 'card' && !twitterSaysSomething) continue;
    add(`twitter:${field}`, twitter?.[field]);
  }

  for (const tag of meta.metaTags ?? []) {
    const key = metaTagKey(tag);
    if (key) add(key, tag.content, tag);
  }
  for (const link of meta.links ?? []) add(linkKey(link), link.href, link);
  return tags;
}

/**
 * The metadata of a page from its branch, from the root to the page. The
 * value of a tag is the one of the route closest to the page that sets it.
 */
export function resolveMetadata(
  branch: readonly BranchMetadata[]
): ResolvedMetadata {
  // From the page to the root: the first route found wins
  const winners = new Map<
    string,
    { tag: RouteTag; routeId: string; hidden: ResolvedTag['hidden'][number][] }
  >();
  for (let i = branch.length - 1; i >= 0; i--) {
    const { routeId, meta } = branch[i]!;
    for (const tag of tagsOf(meta)) {
      const winner = winners.get(tag.key);
      if (winner) winner.hidden.push({ routeId, value: tag.value });
      else winners.set(tag.key, { tag, routeId, hidden: [] });
    }
  }

  // In the order of `<head>`: title, description, Open Graph, Twitter, the
  // other meta tags, then the links, each in the order the routes gave them
  const rank = (key: string) =>
    key === 'title'
      ? 0
      : key === 'description'
        ? 1
        : key.startsWith('og:')
          ? 2
          : key.startsWith('twitter:')
            ? 3
            : key.startsWith('link:')
              ? 5
              : 4;
  const order = branch.flatMap(({ meta }) =>
    tagsOf(meta).map((tag) => tag.key)
  );
  const keys = [...winners.keys()].sort(
    (a, b) => rank(a) - rank(b) || order.indexOf(a) - order.indexOf(b)
  );

  const tags: ResolvedTag[] = keys.map((key) => {
    const winner = winners.get(key)!;
    return {
      key,
      value: winner.tag.value,
      routeId: winner.routeId,
      hidden: winner.hidden,
    };
  });

  return { metadata: toMetadata(keys, winners), tags };
}

/** What `generateMetadata()` takes, from the tags that won. */
function toMetadata(
  keys: readonly string[],
  winners: ReadonlyMap<string, { tag: RouteTag }>
): Metadata {
  const metadata: Metadata = {};
  const openGraph: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  const metaTags: MetaTag[] = [];
  const links: MetadataLink[] = [];

  for (const key of keys) {
    const { tag } = winners.get(key)!;
    if (key === 'title') metadata.title = tag.value;
    else if (key === 'description') metadata.description = tag.value;
    else if (tag.item && key.startsWith('link:')) {
      links.push(tag.item as MetadataLink);
    } else if (tag.item) metaTags.push(tag.item as MetaTag);
    else if (key.startsWith('og:')) openGraph[key.slice(3)] = tag.value;
    else if (key.startsWith('twitter:')) twitter[key.slice(8)] = tag.value;
  }

  if (Object.keys(openGraph).length > 0) {
    metadata.openGraph = openGraph as unknown as Metadata['openGraph'];
  }
  if (Object.keys(twitter).length > 0) {
    metadata.twitter = twitter as unknown as Metadata['twitter'];
  }
  if (metaTags.length > 0) metadata.metaTags = metaTags;
  if (links.length > 0) metadata.links = links;
  return metadata;
}

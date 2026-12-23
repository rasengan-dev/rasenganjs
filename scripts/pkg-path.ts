// Kept in sync with the actual on-disk layout by hand — the monorepo
// went through a directory-renaming/consolidation pass (rasengan-*
// prefixes dropped from ecosystem/cli/deploy directories, the four
// separate rasengan-runtime-{node,bun,workerd} packages merged into one
// packages/core/runtime with adapter subpath exports) that this map
// didn't originally track. `pkg` here is a release-tag/changelog slug —
// decoupled from both the directory name and the npm package.json
// "name" (e.g. rasengan-server's tag is "rasengan-server@x", its npm
// name is "@rasenganjs/server") — so renaming a directory again only
// ever means updating the path on the right, never the slug on the left.
//
// Shared by both scripts/release.ts and scripts/publishCI.ts — do not
// fork this into two copies again. That's exactly how publishCI.ts
// ended up publishing against the pre-restructure `packages/${pkg}`
// default while release.ts got fixed: two independent maps, one updated.
export const pkgPath: Record<string, string> = {
  'create-rasengan': 'packages/cli/create-rasengan',
  rasengan: 'packages/frontend/rasengan',
  'rasengan-futon': 'packages/core/futon',
  'rasengan-mdx': 'packages/frontend/mdx',
  'rasengan-server': 'packages/server/rasengan-server',
  'rasengan-image': 'packages/frontend/image',
  'rasengan-i18n': 'packages/frontend/i18n',
  'rasengan-theme': 'packages/frontend/theme',
  'rasengan-kurama': 'packages/frontend/kurama',
  'rasengan-kage-demo': 'packages/frontend/kage-demo',
  'rasengan-io': 'packages/server/io',
  'rasengan-ws': 'packages/server/ws',
  'rasengan-validators': 'packages/server/validators',
  'rasengan-drizzle': 'packages/server/drizzle',
  'rasengan-queue': 'packages/server/queue',
  'rasengan-sitemap': 'packages/frontend/sitemap',
  'rasengan-router': 'packages/frontend/router',
  'rasengan-devtools': 'packages/frontend/devtools',
  'rasengan-serve': 'packages/frontend/adapters/serve',
  'rasengan-vercel': 'packages/frontend/adapters/vercel',
  'rasengan-netlify': 'packages/frontend/adapters/netlify',
  'rasengan-cloudflare': 'packages/frontend/adapters/cloudflare',
  'rasengan-shuriken': 'packages/cli/shuriken',
  // Single package now (adapters/node|bun|workerd subpath exports) —
  // the old rasengan-runtime-{node,bun,workerd} slugs are retired, not
  // remapped, since those are no longer independently publishable units.
  'rasengan-runtime': 'packages/core/runtime',
};

export function getPkgDir(pkg: string): string {
  return pkgPath[pkg] || `packages/${pkg}`;
}

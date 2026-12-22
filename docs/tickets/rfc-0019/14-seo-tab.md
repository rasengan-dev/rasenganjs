# 14: The SEO tab

|            |                                   |
| ---------- | --------------------------------- |
| Depends on | 12                                |
| Where      | `packages/frontend/devtools/src/` |
| RFC-0019   | Section 10                        |

## Context

Second version. Metadata is merged from the root to the leaf, and nothing shows which route set a tag.

## Read before starting

- `generateMetadata()` and `MetadataProvider` in `@rasenganjs/router`.

## To do

- The metadata of the page: title, description, tags and links, each with the route that set it and the ones it hides.
- Compare it with the `<head>` of the document, and show what differs.
- Warnings for a missing title, description or preview image. Their count shows on the tab, never on the red count of
  the button.
- A preview of a search result and of a shared link.

## Out of scope

- Checking the content of the page or its links.

## Finished when

- In `file-based-routing`, a tag set by a layout and replaced by a page shows both routes.
- The tab follows navigations and updates.

## Documentation to update

- `packages/frontend/devtools/README.md` and the page of the public site.

## Commit

`feat(devtools): add the seo tab`

## Differences from the plan

Recorded when the ticket was done, for follow-up.

- **The server and the browser did not build the same `<head>`**, which the comparison would have flagged on every
  page. The server read the page and the root layout only, the layouts between them left out; `MetadataProvider`
  wrote a tag once for every route that set it, and never removed the links of the previous page, which piled up from
  one navigation to the next. Fixed first, in its own commit: `resolveMetadata()` in the router gives one value by
  tag, the route closest to the page winning (the choice made for this ticket), with the route that set each tag and
  those it hides; the server (`branchMetadata()`) and `MetadataProvider` both use it, and so does the tab, so that the
  rule lives in one place. Links are told apart by their `rel`, as `mergeLoaderMetadata()` already did.
- **Empty values set nothing**: `mergeLoaderMetadata()` gives every route an empty Open Graph and Twitter skeleton (an
  empty image, a default card). Without this, a page that sets nothing would hide the image of its layout.
- **Where a value comes from** (`metadata` or `loader`) is read by comparing it with the metadata the module of the
  route declares, read once per route (the module is already loaded). A loader that returns the same value as the
  module reads as `metadata`.
- **`og:type` and `twitter:card` are listed as `default`**: `generateMetadata()` writes them whenever a route sets
  Open Graph or Twitter.
- **Warnings**: a missing title, description or `og:image`, in amber on the tab. A missing `twitter:image` is a note,
  sites falling back to `og:image`.
- **The `<head>` is watched only while the panel is open**, with a `MutationObserver`; the count of the tab is
  computed then too.
- **The tab order is the design's**: Route, Timeline, Errors, SEO.

To follow up:

- **The icon of the template and the icon of a route are both in the head**: the template of the playgrounds writes
  `<link rel="icon">` itself. The tab says so ("written 2 times in the head"). A route cannot replace a tag the
  template writes.

## Checks

- **`file-based-routing`**, with a temporary `og:image` and icon on `company/layout.tsx` and another `og:image` on the
  company page (removed after the check):
  - the server writes one `og:image`, the page's, and the icon of the layout, which it used to leave out; after
    `/about`, `/company`, `/` and `/company` again, the browser's head holds the same tags, one of each;
  - the tab shows `og:image` set by `[_locale]/company/index`, hiding `[_locale]/company/layout`, and the icon
    written twice in the head (the template's and the layout's);
  - it follows navigations: `/about` and `/profile/42` show the missing image, and the tab counts 1;
  - the shared link says "Image not found" for an image that does not exist.
- **`rasengan-router-demo`**: `/squad/Kaede` shows its title and description from the `squad/[name]` loader, as in
  the design, and one warning for the image. With `public/og-squad.png`, now declared by the loader of
  `squad/layout` (kept in the demo), every member page shows `og:image` set by `squad/layout`, no warning, and the
  image in the shared link.
- Tests: router 849 (+5), devtools 128 (+6), rasengan 256. `pnpm run typecheck` is clean.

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

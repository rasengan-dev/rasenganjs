# RFC-0019: developer tools in the browser

Tickets of [RFC-0019](../../proposals/RFC-0019-Devtools.md), accepted on 2026-12-22. Decisions: [Decision 0030],
[Decision 0031], [Decision 0032], [Decision 0033]. Tracked in issue [#200].

One ticket, one commit. Update a ticket's line when it starts and when it ends.

| Ticket | Title                                                              | Depends on | State |
| ------ | ------------------------------------------------------------------ | ---------- | ----- |
| [01]   | Reproduce the gaps of the current error overlay                    | None       | Done  |
| [02]   | Create the `@rasenganjs/devtools` package                          | None       | Done  |
| [03]   | The bridge and its virtual module                                  | 01, 02     | Done  |
| [04]   | Give each error its source, and leave `notFound()` out             | 03         | Done  |
| [05]   | Errors leave once they are fixed                                   | 04         | Done  |
| [06]   | The interface root and the floating button                         | 03         | Done  |
| [07]   | The error popup replaces the overlay                               | 04, 05, 06 | Done  |
| [08]   | Loader durations from the server                                   | None       | Done  |
| [09]   | Observe navigations and loaders in the browser engine              | None       | Done  |
| [10]   | The panel, the Errors tab and the preferences                      | 07         | Done  |
| [11]   | The Route tab                                                      | 08, 09, 10 | Done  |
| [12]   | The `devtools` setting, production checks and public documentation | 11         | Done  |
| [13]   | The Timeline tab                                                   | 12         | Done  |
| [14]   | The SEO tab                                                        | 12         | To do |
| [15]   | Experiment: link a route to the elements it renders                | 12         | To do |

Tickets 01 to 12 are the first version, 13 to 15 the second. Tickets 08 and 09 only touch the router and can start at
any time. Ticket 06 can run next to 04 and 05.

The API routes list and the preview of the states of a route (RFC-0019, section 10) have no ticket yet: they come
after the second version, if they are still wanted.

[01]: 01-reproduce-the-overlay-gaps.md
[02]: 02-create-the-package.md
[03]: 03-bridge-and-virtual-module.md
[04]: 04-error-sources.md
[05]: 05-errors-leave-once-fixed.md
[06]: 06-interface-root-and-button.md
[07]: 07-error-popup.md
[08]: 08-server-timing.md
[09]: 09-observe-the-engine.md
[10]: 10-panel-and-errors-tab.md
[11]: 11-route-tab.md
[12]: 12-setting-and-first-version.md
[13]: 13-timeline-tab.md
[14]: 14-seo-tab.md
[15]: 15-experiment-route-elements.md
[#200]: https://github.com/rasengan-dev/rasenganjs/issues/200
[Decision 0030]: ../../decisions/0030-rasengan-records-devtools-show.md
[Decision 0031]: ../../decisions/0031-devtools-load-on-their-own-in-development.md
[Decision 0032]: ../../decisions/0032-only-blocking-errors-open-the-popup.md
[Decision 0033]: ../../decisions/0033-the-router-reports-what-it-does.md

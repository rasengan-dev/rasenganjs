# RFC-0018: a router of our own

Tickets of [RFC-0018](../../proposals/RFC-0018-Rasengan-Router.md), accepted on 2026-12-21. Decisions:
[Decision 0025], [Decision 0026], [Decision 0027], [Decision 0028], [Decision 0029]. Tracked in issue [#197].

One ticket, one commit. Update a ticket's line when it starts and when it ends.

Where tickets cite React Router's source, they mean React Router 8.5.5
([github.com/remix-run/react-router], tag `react-router@8.5.5`), path from the root of that repository.

| Ticket | Title                                                   | Depends on | State       |
| ------ | ------------------------------------------------------- | ---------- | ----------- |
| [01]   | Create the `@rasenganjs/router` package                 | None       | Not started |
| [02]   | Move the route model and route building into the router | 01         | Not started |
| [03]   | The matcher                                             | 02         | Not started |
| [04]   | Compile routers into the route tree, use the matcher    | 03         | Not started |
| [05]   | turbo-stream, vendored, with our plugins                | 01         | Not started |
| [06]   | `pages()`, one handler for page requests                | 04         | Not started |
| [07]   | The data protocol and hydration data in turbo-stream    | 05, 06     | Not started |
| [08]   | Server loaders and their removal from the client        | 06         | Not started |
| [09]   | Data requests from the browser, through `dataStrategy`  | 07, 08     | Not started |
| [10]   | Static generation from the router, with `.data` files   | 09         | Not started |
| [11]   | Browser engine: history and navigation state            | 03         | Not started |
| [12]   | Browser engine: loading, revalidation, redirects        | 09, 11     | Not started |
| [13]   | React bindings, routing components and metadata         | 12         | Not started |
| [14]   | `Register`, `href()` and typed links                    | 13         | Not started |
| [15]   | Run `rasengan` on our engine, behind a setting          | 10, 13, 14 | Not started |
| [16]   | Cutover: remove React Router from `rasengan`            | 15         | Not started |

Tickets 01 to 10 follow RFC-0018 plan phases 1 to 4 (and deliver the first two phases of [#196]); tickets 11 to 15
are phase 5; ticket 16 is phase 6. Tickets 05 and 11 can start as soon as their dependency is done, in parallel with
the server tickets.

[01]: 01-create-the-package.md
[02]: 02-move-the-route-model.md
[03]: 03-matcher.md
[04]: 04-route-tree-and-guard.md
[05]: 05-turbo-stream.md
[06]: 06-pages-handler.md
[07]: 07-data-protocol-and-hydration.md
[08]: 08-server-loaders.md
[09]: 09-data-requests-from-the-browser.md
[10]: 10-static-generation.md
[11]: 11-history-and-navigation.md
[12]: 12-loading-revalidation-redirects.md
[13]: 13-react-bindings.md
[14]: 14-register-and-typed-links.md
[15]: 15-engine-setting.md
[16]: 16-cutover.md
[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[#197]: https://github.com/rasengan-dev/rasenganjs/issues/197
[github.com/remix-run/react-router]: https://github.com/remix-run/react-router
[Decision 0025]: ../../decisions/0025-rasengan-owns-its-router.md
[Decision 0026]: ../../decisions/0026-pages-have-their-own-matcher.md
[Decision 0027]: ../../decisions/0027-page-data-travels-in-turbo-stream.md
[Decision 0028]: ../../decisions/0028-no-fetchers-in-the-first-router.md
[Decision 0029]: ../../decisions/0029-route-modules-keep-rasengan-conventions.md

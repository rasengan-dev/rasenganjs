# RFC-0020: loaders, one model across rendering modes

Tickets of [RFC-0020](../../proposals/RFC-0020-Loaders-One-Model.md), accepted on 2026-12-23. Decisions:
[Decision 0035], [Decision 0036], [Decision 0037], [Decision 0038], [Decision 0039]. Tracked in issue [#196].

One ticket, one commit. Update a ticket's line when it starts and when it ends.

| Ticket | Title                                                        | Depends on     | State |
| ------ | ------------------------------------------------------------ | -------------- | ----- |
| [01]   | Reproduce the gaps with tests                                | None           | Done  |
| [02]   | `defineClientLoader()` and the `clientLoader` export         | 01             | Done  |
| [03]   | Client loaders in navigations, and `serverLoader()`          | 02             | To do |
| [04]   | Client loaders on hydration                                  | 03             | To do |
| [05]   | Single-page applications refuse server loaders               | 01             | To do |
| [06]   | Single-page applications load with client loaders            | 03, 05         | To do |
| [07]   | Server modules: the client stub                              | 01             | To do |
| [08]   | Server and client loaders in configuration-based routing     | 03, 07         | To do |
| [09]   | `rasengan typegen` writes `Register`                         | None           | To do |
| [10]   | Types in development and in the build, and params by pattern | 02, 09         | To do |
| [11]   | Public documentation                                         | 04, 06, 08, 10 | To do |

Three lines can run side by side after 01: client loaders (02, 03, 04, 06), server modules (07, then 08 once 03
is done), and types (09, 10). Ticket 05 only touches the Vite transform.

The rules for React Server Components ([Decision 0039]) have no ticket here: [#195] implements them.

[01]: 01-reproduce-the-gaps.md
[02]: 02-define-client-loader.md
[03]: 03-client-loaders-in-navigations.md
[04]: 04-client-loaders-on-hydration.md
[05]: 05-spa-refuses-server-loaders.md
[06]: 06-spa-loads-with-client-loaders.md
[07]: 07-server-modules.md
[08]: 08-configuration-based-routing.md
[09]: 09-typegen.md
[10]: 10-types-in-development-and-build.md
[11]: 11-public-documentation.md
[#195]: https://github.com/rasengan-dev/rasenganjs/issues/195
[#196]: https://github.com/rasengan-dev/rasenganjs/issues/196
[Decision 0035]: ../../decisions/0035-client-loaders-run-in-the-browser.md
[Decision 0036]: ../../decisions/0036-single-page-applications-refuse-server-loaders.md
[Decision 0037]: ../../decisions/0037-server-modules-carry-server-loaders.md
[Decision 0038]: ../../decisions/0038-a-generated-register-types-routes.md
[Decision 0039]: ../../decisions/0039-loaders-under-react-server-components.md

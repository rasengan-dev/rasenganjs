## Unreleased

### Features

- create the package: the contract of the bridge with `rasengan` (`DevtoolsBridge`), `getBridge()`, and `mountDevtools()`, which shows nothing yet (RFC-0019)
- add the interface root (a Shadow DOM and a React root of its own) and the floating button: at rest, loading, errors with their count; it moves to another corner by dragging or with the arrow keys, and keeps its corner and the theme in `localStorage` (RFC-0019)
- add the popup of blocking errors, which replaces the error overlay of `rasengan`: the kind of the error, its message, the code around it (read through the source map of the module), the stack with the frames of the framework folded, the `Response` a loader threw, "Open file", "Try again" and "Copy for an agent". A modal dialog: it keeps the focus, `Escape` closes it, and it gives the focus back (RFC-0019)
- follow the design of the devtools for the button and the popup: colors of both themes, a button that widens to show the path after 300 ms of loading, the bottom left corner by default, and code colored by a small highlighter that the panel will share (RFC-0019)
- add the panel, docked at the bottom or at the top, with a height changed by dragging or with the keyboard; the Errors tab (the list, the error selected, "Show over the page", "Try again", "Clear" and "Open file"); "Open in panel" in the popup; and the preferences: theme, panel position, reopen on load, the button shown, on hover, hidden in this tab or always, and a shortcut, none by default, required to hide the button always (RFC-0019, ticket 10)

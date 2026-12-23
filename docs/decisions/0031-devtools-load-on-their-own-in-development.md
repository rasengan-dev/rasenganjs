# Decision 0031: The devtools load on their own, in development only

|            |                                               |
| ---------- | --------------------------------------------- |
| State      | Accepted                                      |
| Date       | 2026-12-22                                    |
| Replaces   | None                                          |
| Comes from | [RFC-0019](../proposals/RFC-0019-Devtools.md) |

## Context

The error overlay is a component of the application. When a module fails to load, React never renders, the overlay never
shows, and errors thrown before the first render are lost.

## Decision

- In development, the document loads the devtools with a module script of their own, placed **before** the entry of the
  application. The error page of the server gets the same script.
- The script is a virtual module of the Vite plugin of `rasengan`. It installs the bridge first, then loads the
  interface with a dynamic import.
- The interface renders in its own React root, inside a Shadow DOM, outside the tree of the application.
- A production build never resolves this module, and a production page sends nothing more than before.

## Options set aside

- **A component inside the application**, as today. It fails with the application, and has to keep the same number of
  children on the server and in the browser for `useId()`.
- **An import in the entry of the application.** It does not run when another import of the entry fails.
- **An interface without React, or with a smaller library.** A second way of writing components in the repository.

## Consequences

- `ErrorOverlayProvider` and `TemplateLayout` go back to one child, in the same commit.
- A failure of the devtools must never reach the application: each call to the bridge is guarded.
- The bridge has to stay small, because it runs before the application.

## Revisit when

The script delays the first page of an application in development by an amount that people notice.

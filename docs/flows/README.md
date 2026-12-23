# Flows

A flow document follows one important path of the framework from start to end, step by step: what the application
declares, what runs at build time, on the server and in the browser, which function does what, and in which file.
It answers "what really happens when…", with the details that matter when changing the code.

[architecture.md](../architecture.md) gives the system as a whole: its layers, its packages, and a short view of each
flow. A flow document goes deeper into one of them. When both describe the same flow, `architecture.md` keeps the
overview and links to the flow document for the details.

Flow documents are **living documents**: they describe the code as it is, and are updated in the same commit as the
code that makes them wrong. Each one says when it was last checked against the code.

## Organization

One folder per package, named after the package without its scope, then one file per flow:

```
flows/
  router/          @rasenganjs/router
    loaders.md
```

A flow that crosses several packages lives in the folder of the package that drives it, and links to the others.

## List

| Package              | Flow                         | Last checked |
| -------------------- | ---------------------------- | ------------ |
| `@rasenganjs/router` | [Loaders](router/loaders.md) | 2026-12-23   |

## Writing a flow document

- Start with what the application writes, then follow the order in which things run.
- Name the function and the file at each step, so that a reader can open the code next to the document.
- Give the cases that behave differently (an error, a redirect, a rendering mode) where they happen, not at the end.
- Link to the proposals and decisions for the reasons; do not repeat them.
- Say what is not implemented yet, with the ticket that will do it, and remove the note when the ticket is done.
- Follow the [writing rules](../README.md#writing-rules).

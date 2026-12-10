# Rasengan.js engineering documentation

This folder documents how Rasengan.js is built, why it is built that way, and what is planned. It is written for
the people and the agents who work on the framework itself.

The documentation for people who build applications with Rasengan.js is a different thing: it is the
documentation site, in `apps/docs-v2`, published at https://rasengan.dev.

## Where to start

| I want to…                                                        | Read                                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Understand what Rasengan.js is and is not                         | [design/01-vision-and-scope.md](design/01-vision-and-scope.md)                  |
| Run the repository on my machine, or publish a release            | [running/](running/README.md)                                                   |
| See the system as it is today                                     | [architecture.md](architecture.md)                                              |
| Know the rules that must never be broken                          | [invariants.md](invariants.md)                                                  |
| Understand a word                                                 | [glossary.md](glossary.md)                                                      |
| Know where the project stands, what is left to build or to decide | [roadmap.md](roadmap.md)                                                        |
| Find my way in the code                                           | [code-tour.md](code-tour.md)                                                    |
| Know why a choice was made                                        | The [design steps](design/README.md), then the [decisions](decisions/README.md) |
| Propose an important change                                       | A [proposal](proposals/README.md)                                               |
| See the measurements behind a decision                            | The [experiments](experiments/README.md)                                        |
| Follow a piece of work in progress                                | The [tickets](tickets/README.md)                                                |

## Three kinds of documents

| Kind                           | Documents                                                                                   | Rule                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Living**: the current state  | `architecture.md`, `invariants.md`, `glossary.md`, `roadmap.md`, `code-tour.md`, `running/` | Updated **in the same commit** as the code that makes them wrong. Each one says when it was last updated                                                      |
| **Frozen**: the reasons        | `design/` (once written), `decisions/`, `experiments/`                                      | Never rewritten. A decision that changes gets a new decision record that replaces the old one. `experiments/` keeps the results of experiments made to decide |
| **Proposals**: before deciding | `proposals/`                                                                                | Draft, then Under discussion, then Accepted (which produces decisions) and Implemented, or Rejected                                                           |

**Tickets** (`tickets/`): working documents that split an accepted proposal into steps an agent carries out from
start to finish, each in one commit. They are deleted when the work is finished: the reasons stay in the decisions,
the state in the living documents, the detail in the git history.

## When to update what

| What changes in a pull request                                | What to update                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| A package, a layer, a flow, the place where some data lives   | `architecture.md`                                            |
| The organization of the code, an important file, a weak point | `code-tour.md`                                               |
| A decision is made or changes                                 | A new decision record, and the list in `decisions/README.md` |
| An open question is answered                                  | Remove it from `roadmap.md`, write the decision record       |
| A new term, or a term that changes meaning                    | `glossary.md`                                                |
| A rule that must never be broken                              | `invariants.md`, through a decision record                   |
| A piece of work moves forward or a package is released        | `roadmap.md`                                                 |
| A command, a port, a variable, a script, a workflow           | `running/`                                                   |
| A proposal changes state                                      | Its own status line, and its line in `proposals/README.md`   |
| A ticket starts or ends                                       | Its line in the index of its piece of work                   |

## Writing rules

- **Clear English, without abbreviations.** Spell out framework terms ("server rendering", "dependency injection",
  "single-page application", "continuous integration", "pull request"). Protocol and format names stay as they are
  (HTML, HTTP, JSON, URL, CSS, MDX, SQL), and so do product and feature names (npm, pnpm, Vite, React Router,
  Drizzle ORM, OpenAPI, "API routes"). Proposal
  identifiers stay `RFC-NNNN`, because the code refers to them.
- **No em dash.** Use a comma, a period, a colon or parentheses.
- **One word, one meaning.** Use the words of the [glossary](glossary.md), in the documents and in the code.
- **Short sentences, simple words.** Readers may not speak English as their first language.
- **Link instead of repeating.** Each fact lives in one document; the others point to it.

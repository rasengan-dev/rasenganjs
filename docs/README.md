# Rasengan.js engineering documentation

This folder documents how Rasengan.js is built, why it is built that way, and what is planned. It is written for
the people and the agents who work on the framework itself.

The documentation for people who build applications with Rasengan.js is a different thing: it is the
documentation site, in `apps/docs-v2`, published at https://rasengan.dev.

## Where to start

| I want to…                                                        | Read                                     |
| ----------------------------------------------------------------- | ---------------------------------------- |
| Understand what Rasengan.js is and is not                         | [design/01-vision-and-scope.md]          |
| Run the repository on my machine, or publish a release            | [running/]                               |
| See the system as it is today                                     | [architecture.md]                        |
| Know the rules that must never be broken                          | [invariants.md]                          |
| Understand a word                                                 | [glossary.md]                            |
| Know where the project stands, what is left to build or to decide | [roadmap.md]                             |
| Find my way in the code                                           | [code-tour.md]                           |
| Know what really happens in an important flow, step by step       | The [flows], by package                  |
| Know why a choice was made                                        | The [design steps], then the [decisions] |
| Propose an important change                                       | A [proposal]                             |
| See the measurements behind a decision                            | The [experiments]                        |
| Follow a piece of work in progress                                | The [tickets]                            |

[design/01-vision-and-scope.md]: design/01-vision-and-scope.md
[running/]: running/README.md
[architecture.md]: architecture.md
[invariants.md]: invariants.md
[glossary.md]: glossary.md
[roadmap.md]: roadmap.md
[code-tour.md]: code-tour.md
[flows]: flows/README.md
[design steps]: design/README.md
[decisions]: decisions/README.md
[proposal]: proposals/README.md
[experiments]: experiments/README.md
[tickets]: tickets/README.md

## Three kinds of documents

- **Living**: the current state. Documents: `architecture.md`, `invariants.md`, `glossary.md`, `roadmap.md`,
  `code-tour.md`, `flows/`, `running/`. Updated **in the same commit** as the code that makes them wrong. Each one
  says when it was last updated.
- **Frozen**: the reasons. Documents: `design/` (once accepted), `decisions/`, `experiments/`. Never rewritten. A
  decision that changes gets a new decision record that replaces the old one. `experiments/` keeps the results of
  experiments made to decide.
- **Proposals**: before deciding. Documents: `proposals/`. Draft, then Under discussion, then Accepted (which
  produces decisions) and Implemented, or Rejected.

**Tickets** (`tickets/`): working documents that split an accepted proposal into steps an agent carries out from
start to finish, each in one commit. They are deleted when the work is finished: the reasons stay in the decisions,
the state in the living documents, the detail in the git history. **An accepted proposal is always split into
tickets before any code is written.**

## When to update what

- A package, a layer, a flow, the place where some data lives: `architecture.md`.
- A step of a flow that has a flow document (what runs, where, in which order): that document in `flows/`, and its
  line in `flows/README.md`.
- The organization of the code, an important file, a weak point: `code-tour.md`.
- A decision is made or changes: a new decision record, and the list in `decisions/README.md`.
- An open question is answered: remove it from `roadmap.md`, write the decision record.
- A new term, or a term that changes meaning: `glossary.md`.
- A rule that must never be broken: `invariants.md`, through a decision record.
- A piece of work moves forward or a package is released: `roadmap.md`.
- A command, a port, a variable, a script, a workflow: `running/`.
- A proposal changes state: its own status line, and its line in `proposals/README.md`.
- A proposal is accepted: its decision records, then its tickets in `tickets/rfc-NNNN/`, before any code.
- A ticket starts or ends: its line in the index of its piece of work.

## Writing rules

- **Clear English, without abbreviations.** Spell out framework terms ("server rendering", "dependency injection",
  "single-page application", "continuous integration", "pull request"). Protocol and format names stay as they are
  (HTML, HTTP, JSON, URL, CSS, MDX, SQL), and so do product and feature names (npm, pnpm, Vite, React Router,
  Drizzle ORM, OpenAPI, "API routes"). Proposal
  identifiers stay `RFC-NNNN`, because the code refers to them.
- **No em dash.** Use a comma, a period, a colon or parentheses.
- **One word, one meaning.** Use the words of the [glossary](glossary.md), in the documents and in the code.
- **Short sentences, simple words.** Readers may not speak English as their first language.
- **Lines stay under 120 characters.** A table is only for short cells (a name, a state, a date, a link). When a
  cell holds a sentence, write a list instead. Long links in a table become reference links (`[RFC-0001]`, defined
  under the table).
- **Link instead of repeating.** Each fact lives in one document; the others point to it.

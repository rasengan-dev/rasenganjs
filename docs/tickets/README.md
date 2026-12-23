# Tickets

Working documents that split an accepted [proposal](../proposals/README.md) into steps that an agent carries out
from start to finish, each in one commit. One folder per piece of work (`rfc-NNNN/`), with an index (`README.md`)
that tracks the state of each ticket.

**Tickets come before code.** When a proposal is accepted, its decision records are written, then its tickets. The
implementation starts only once the tickets exist, and follows them one by one.

They are **deleted when the work is finished**: the reasons stay in the decisions and the proposal, the state in
the living documents, the detail in the git history.

| Piece of work                          | State       |
| -------------------------------------- | ----------- |
| [RFC-0018: a router of our own][r0018] | Done        |
| [RFC-0019: developer tools][r0019]     | In progress |
| [RFC-0020: loaders, one model][r0020]  | To do       |

[r0018]: rfc-0018/README.md
[r0019]: rfc-0019/README.md
[r0020]: rfc-0020/README.md

## Template of a ticket

```markdown
# NN: Title

|            |                     |
| ---------- | ------------------- |
| Depends on | NN                  |
| Where      | The folders touched |
| RFC-NNNN   | The section         |

## Context

## Read before starting

## To do

## Out of scope

## Finished when

## Documentation to update

## Commit
```

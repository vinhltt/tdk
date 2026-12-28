# Dependency Graph Section

Shared rules for the `## Dependency Graph` section that a host skill writes right
after a table with a number column and a dependency column. The host skill names
the table and the item name.

## Source

The table is the only source. Never add, drop, or infer a dependency here; when
the graph looks wrong, correct the table and derive the section again. The
section informs readers. No skill schedules work from it.

## Read The Dependency Cells

- Split a cell on commas.
- An empty cell, `none` or `n/a` in any case, `—`, `–`, and `-` mean no dependency.
- A value that matches the number or the key of a row is an **internal**
  dependency on that row. The key of a slice that was merged into another row,
  with or without a note such as `(in 002)`, is an internal dependency on the row
  that contains it.
- Drop a repeated dependency and a dependency of a row on itself.
- Any other text is an **external** dependency. Number external dependencies `X1`,
  `X2` in order of first appearance, one per distinct text. Write the text
  without quotes, brackets, parentheses, and `|`, cut to 40 characters.

## Check For A Cycle

Check before the host skill writes any file, unless it defines a rollback. When
internal dependencies form a cycle, write nothing and, unless the host skill
defines a repair, STOP with the line below. It starts and ends with the lowest
number in the cycle. As in the longest chain, each arrow points from a dependency
to the item that needs it; here 003 needs 002, 004 needs 003, and 002 needs 004:

```text
Dependency cycle: 002 → 003 → 004 → 002
```

## Assign Waves

An item without internal dependencies is in wave 1. Any other item is in the
wave after the highest wave among its internal dependencies. An external
dependency never changes a wave.

Work through the items in an order where every dependency already has a wave.
Note the wave of each item before writing the list.

## Write The List

```markdown
## Dependency Graph

Generated from the dependency table. Do not edit this section.

- Wave 1: 001
- Wave 2: 002 (after 001)
- Wave 3: 003 (after 002), 004 (after 002; needs X1 Vendor contract)
- Longest chain: 001 → 002 → 003 (3)
```

- One bullet per wave, items in number order, separated by `, `. Use the numbers
  exactly as the table writes them.
- Notes go in one pair of parentheses after the number, in this order, separated
  by `; `: `after` with all internal dependencies in number order, `needs` with the
  external ones, then any note the host skill defines. An item without notes has
  no parentheses.
- The last bullet is the longest chain of internal dependencies with its item
  count. Between chains of equal length, take the one with the lowest numbers,
  compared from the first item on. Without internal dependencies it is the first
  item alone: `- Longest chain: 001 (1)`.

## Draw The Diagram

Add one Mermaid block after the list only when the table has at least one
dependency, internal or external:

```mermaid
flowchart LR
  N001["001 photo-store"]
  N002["002 photo-upload"]
  N003["003 photo-gallery"]
  N004["004 photo-print"]
  X1(["Vendor contract"])
  N001 --> N002
  N002 --> N003
  N002 --> N004
  X1 -.-> N004
```

- Item nodes are `N` plus the number, labeled with the number and the item name.
  Leave `"` out of labels.
- Write one edge per line, from the dependency to the item that needs it: `-->`
  for internal, `-.->` for external. Order the edges by the item that needs the
  dependency, then by the dependency; external edges come last.
- Draw every direct dependency, also one that a longer path already implies.
- Do not use `subgraph`, `style`, `class`, or colors, and do not show status.

## Check Before Writing

- Every row of the table is in exactly one wave.
- Every internal dependency of an item is in an earlier wave.
- The diagram has one edge per dependency read from the table, no more and no
  fewer.

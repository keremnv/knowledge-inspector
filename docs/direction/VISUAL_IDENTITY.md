# Visual identity

For discussion, 2026-12-22. **Nothing here is decided.** The owner allows deep changes, with a rationale. It comes before the prototype.

## 1. The interface, zoomed out

Three jobs, at two levels. Everything designed so far is one of these six places.

| | Find | Put together | Read one |
| --- | --- | --- | --- |
| **Definitions** (what kinds exist) | Catalogue: a tree with search | Definition canvas | Definition Reader |
| **Things** (what is recorded) | Tables | Instance canvas | Thing Reader |

One screen has one place for each job: left, middle, right. Today's KI has the same three. New: the catalogue, a definition canvas that is a working set, and Readers that know about concepts.

```
Workspace
├─ Bar            what is open, ontology switch, level switch, appearance
├─ Find (left)    Catalogue | Table
│                 search, filters, set in view, rows
├─ Canvas         Definition canvas | Instance canvas
│                 marks, lines, folded items, routes with counts
│                 helpers: find, filter, groups, arrange
└─ Reader (right) Definition | Thing | Row | Link
                  heading, values with their row, linked groups shown in place, actions
```

*Assumed, not decided:* one level is shown at a time, across all three places, as the schema view and record canvas already alternate.

## 2. What has to be told apart

Only marks that can share a canvas need to differ at a glance: a concept beside its tables; a thing beside a plain row.

## 3. Proposal: two rules

1. **Round is meaning, square is storage.** Concepts and things are round. Tables and rows are square.
2. **Outline is a kind, solid is one of them.** Concepts and tables are outlines. Things and rows are solid.

Four marks, no legend beyond two sentences, no colour. Most lines follow without a rule of their own:

| Between | It is |
| --- | --- |
| round and round | a link from the ontology |
| square and square | a join |
| round and square | a mapping: the bridge to the data |

The rest:

- **Supertype:** the one line needing its own form. Proposed: ends in a hollow triangle, as in UML.
- **Folded item:** a small solid bead on the line.
- **A concept with no things of its own:** a dashed outline, as in Palantir.
- **Not connected, or can't be read:** said in words under the name, never by shape alone.

## 4. What this changes

- **Selection moves outside the mark.** Today the selected disc becomes hollow and dotted, so selecting changes what a mark looks like it *is*. A ring around the mark leaves its meaning alone and frees hollow and dashed.
- **A plain database becomes square.** Its rows are discs today. This is the largest visible change, and the one to argue about. For it: the same row looks the same with or without an ontology. Against it: the disc is what KI looks like.
- **Text sizes.** The smallest step is 0.56rem, about 9 px. Counts and states add words to the canvas, so about 11 px is a better floor.

## 5. Kept

The quiet field, names inside marks, thin lines, light that lifts and never dims, greys only. Circles, squares and lines are also simple to draw natively.

**Colour:** none for now. If the prototype shows a need, one accent with one meaning, never a colour per kind: an ontology can have 342 kinds.

## 6. To settle

1. The two rules.
2. Square rows in a plain database.
3. Selection as a ring outside.
4. Then: type, density and the look of the panels.

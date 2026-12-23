# Components: what is built, and what is only on paper

2026-12-22. One list to check against, so that nothing designed is lost and nothing built goes unrecorded. **Where the code is and what each part may depend on** is in `docs/ARCHITECTURE.md` on the code branches; **why** is in `docs/DECISIONS.md` there and in the notes linked here. "From" says where the idea was taken from.

**Three states.** *Settled:* built, used in the application, tested. *Prototype:* built to be judged, likely to change. *Paper:* designed, not built.

## 1. Settled: shared by everything

| Component | What it is | Where |
| --- | --- | --- |
| Button, Field, Menu, MenuButton, Chip | Every control in a panel; one drawing each | `src/ui/controls.tsx`, all states at `/controls` |
| Dock | A panel at the edge, with a handle, resizable | `src/panels/Overlay.tsx` |
| Table header, search, footer, rows | The left panel's anatomy | `src/panels/tableChrome.tsx`, `table.css` |
| Reader header, content, actions, disclosure | The right panel's anatomy | `src/panels/ReaderChrome.tsx`, `ReaderDisclosure.tsx` |
| Bar | The canvas's verbs, at the foot | `src/panels/Instrument.tsx` |
| Selection | A mark's own edge becomes moving dots; a dotted one's own dots set off | `src/canvas/SelectionRing.tsx`, `src/canvas/dots.ts` |
| Lines passing beneath a mark | Says a line goes on, not in | `src/canvas/PassThrough.tsx` |
| Renderer | A scene drawn, dragged, animated; G6 inside | `src/g6` |
| Design layers | Greys, sizes, type, motion, light, meanings | `src/design` |

## 2. Settled: the record level

| Component | Note |
| --- | --- |
| Table list; table with filters, sorting, column menu, paging | Tables find |
| Record canvas; find on the canvas; `show` | A working set |
| Record Reader; references both ways; JSON and text values | Reads one |
| Schema view | To become the definition canvas of a plain database |

## 3. Prototype: definitions (`/definitions`, branch `unify/one-canvas`)

Since 2026-12-23 its canvas is section 2's, through the one component both pages share, and so are find, `show`, Back and the keys. Each behaviour and where to change it: `docs/CANVAS_BEHAVIOUR.md` on that branch. [What differed before](CANVAS_SURFACES.md).

| Component | From | Designed in |
| --- | --- | --- |
| Marks: round, square, outline, solid, dotted, listed square; the arrowhead and the cup; the small signs in panels | A broken outline for "no data of its own": Palantir's interfaces. The cup: set theory | [Visual identity](VISUAL_IDENTITY.md) |
| Catalogue: a tree by broader kind, with search; short levels start open | The research on indented lists | [Definition canvas](STAGE_3A_DEFINITIONS.md) |
| Definition canvas: a working set that starts with the whole, or those linked to the most others | KC-Viz; van Ham and Perer | the same, section 3 |
| "+3" on a mark: what is not shown | van Ham and Perer | the same |
| A count, "not connected", "can't be read", under a name while one looks at it | KI's own | the same, section 5 |
| Definition Reader: description, properties, links as sentences, some of its things, read from | Palantir's Object View, for order and grouping | [Defaults](STAGE_3_DEFAULTS.md) |
| Folding an item onto its line (*off for now, owner, 2026-12-23*) | Palantir's Vertex; KI judges it from structure | [Parts and lists](STAGE_3B_PARTS.md) |
| Show its tables: the bridge to the data | KI's own | [Review](REVIEW.md), section 4 |
| Switch between ontologies | Decided: one at a time | [Defaults](STAGE_3_DEFAULTS.md), 3d |

## 4. Built, and hidden

| Component | Note |
| --- | --- |
| Reading level: a table of a concept's things, and a thing's Reader in sentences | Works on Ossie since 2026-12-08, behind a flag. Its Reader and list are the start of section 5's |

## 5. Paper: things

| Component | From | Designed in |
| --- | --- | --- |
| Level switch: definitions or things, one at a time across all three places | KI's own | [Visual identity](VISUAL_IDENTITY.md), section 1 |
| Table of a concept's things, with a column chosen to name them | Palantir's Object Explorer; the naming is KI's | [Definition canvas](STAGE_3A_DEFINITIONS.md), section 4 |
| Thing Reader: every value with the row it came from | Palantir's lesson from Gotham's merges | [Defaults](STAGE_3_DEFAULTS.md) |
| Linked groups shown in place, each openable | Object View | [Parts and lists](STAGE_3B_PARTS.md), section 7 |
| Routes with counts: filter, then add | Search Around | [Defaults](STAGE_3_DEFAULTS.md), 3c |
| Folding among things | Vertex | [Parts and lists](STAGE_3B_PARTS.md) |
| Groups by kind and by value in `find` | Gotham's Histogram | [Defaults](STAGE_3_DEFAULTS.md), 3c |
| Two or more things side by side | Palantir's comparison | the same |
| Draw the links among what is placed | Palantir | the same |
| Which concepts have things placed, marked on the definition canvas | KI's own | [Definition canvas](STAGE_3A_DEFINITIONS.md), section 4 |

## 6. Paper: not designed far enough to build

- **Layouts** beyond the prototype's stand-in: tree, layers, regions by kind.
- **Transitions,** and the physics the owner has mentioned. Folding, which he had asked to review, is off for now (2026-12-23).
- **Relationships of three or more.** The Reader lists them; no mark yet. No real export has one.
- **Keeping an arrangement,** a chosen name, and settings.
- **Loading part of an ontology:** one with parts KI cannot read is still refused whole. One with no mapping opens since 2026-12-22.

**How the paper ones get built:** each when a prototype needs it, from the settled parts, on real data. A component moves up this list only with a test and an entry in `DECISIONS.md`.

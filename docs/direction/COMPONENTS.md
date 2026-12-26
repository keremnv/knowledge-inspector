# Components: what is built, and what is only on paper

2026-12-26. One list to check against, so that nothing designed is lost and nothing built goes unrecorded. **Where the code is and what each part may depend on** is in [ARCHITECTURE.md](../ARCHITECTURE.md); **why** is in [DECISIONS.md](../DECISIONS.md) and in the notes linked here. "From" says where the idea was taken from.

**Three states.** *Settled:* built, used in the application, tested. *Prototype:* built to be judged, likely to change. *Paper:* designed, not built.

## 1. Settled: shared by everything

| Component | What it is | Where |
| --- | --- | --- |
| Button, Field, Menu, MenuButton, Chip | Every control in a panel; one drawing each | `src/ui/controls.tsx`, all states at `/controls` |
| Dock | A panel at the edge, with a handle, resizable | `src/panels/Overlay.tsx` |
| Table header, search, footer, rows | The left panel's anatomy | `src/panels/tableChrome.tsx`, `table.css` |
| Reader header, content, actions, disclosure | The right panel's anatomy | `src/panels/ReaderChrome.tsx`, `ReaderDisclosure.tsx` |
| Bar | The canvas's verbs, at the foot | `src/panels/Instrument.tsx` |
| Menus over the bar's words: `show`, `arrange` | Seven rules, the same for find's list and the column menus: [CANVAS_BEHAVIOUR.md](../CANVAS_BEHAVIOUR.md#menus) | `src/panels/ShowMenu.tsx`, `src/ui/oneMenu.ts` |
| Selection | A mark's own border breaks into moving dots, and closes again; a dotted one's own dots set off | `src/canvas/SelectionRing.tsx`, `src/canvas/dots.ts` |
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

## 3. Definitions (`/definitions`)

Built and tested; the look and some of its parts are still being tried by the owner. Its canvas is section 2's, through the one component both pages share, and so are find, `show`, Back and the keys. Each behaviour and where to change it: [CANVAS_BEHAVIOUR.md](../CANVAS_BEHAVIOUR.md). [What differed before](CANVAS_SURFACES.md).

| Component | From | Designed in |
| --- | --- | --- |
| Marks: round, square, outline, solid, dotted, listed square; the arrowhead and the cup; the small signs in panels | A dotted outline for "no data of its own": Palantir's interfaces. The cup: set theory | [Visual identity](VISUAL_IDENTITY.md) |
| Catalogue: a tree by broader kind, with search; short levels start open | The research on indented lists | [Definition canvas](STAGE_3A_DEFINITIONS.md) |
| Definition canvas: a working set that starts with the whole, or those linked to the most others | KC-Viz; van Ham and Perer | the same, section 3 |
| "+3" on a mark: what is not shown | van Ham and Perer | the same |
| A count, "not connected", "can't be read", under a name while one looks at it | KI's own | the same, section 5 |
| Definition Reader: description, properties, links as sentences, some of its things, read from | Palantir's Object View, for order and grouping | [Defaults](STAGE_3_DEFAULTS.md) |
| Folding an item onto its line (*off for now, owner, 2026-12-23*) | Palantir's Vertex; KI judges it from structure | [Parts and lists](STAGE_3B_PARTS.md) |
| Show its tables: the bridge to the data | KI's own | [Review](REVIEW.md), section 4 |
| Switch between ontologies | Decided: one at a time | [Defaults](STAGE_3_DEFAULTS.md), 3d |
| Any Ossie files by themselves: an ontology, a mapping, a semantic model | KI's own | [The Ossie half](OSSIE_HALF.md), [OSSIE_DOCUMENTS.md](../OSSIE_DOCUMENTS.md) |
| Tables, joins and metrics as the files write them | KI's own | the same |
| Six arrangements: near, tree, layers, sides, rings, groups. *Being tried* | `layers`: Sugiyama's steps | the same |
| A switch in `show` for each type of line. *Being tried* | KI's own | the same |
| A second border for a kind that is only its narrower kinds. *Being tried* | Palantir's interfaces | DECISIONS.md, 2026-12-25 |
| Black, dark or light | Source's own | the same |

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

- **Regions with a name** for `groups`, and any arrangement for Source's records or schema.
- **The physics** the owner has mentioned. Folding is off for now (2026-12-23).
- **Relationships of three or more.** The Reader lists them; no mark yet. No real export has one.
- **Keeping an arrangement,** a chosen name, and settings, for longer than a browser tab. Within one, what is placed and where survives a refresh.
- **Evaluating part of a mapping:** as written, a document is shown without the parts KI cannot read. Over a database, a mapping with one wrong part is still refused whole.

**How the paper ones get built:** each when a prototype needs it, from the settled parts, on real data. A component moves up this list only with a test and an entry in `DECISIONS.md`.

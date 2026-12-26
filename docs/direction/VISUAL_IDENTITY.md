# Visual identity

2026-12-22. The owner allows deep changes, with a rationale. **Decided, to be tried in the prototype:** the two rules (section 3), square rows and tables in a plain database, and selection as a dotted ring outside the mark. He may revisit the last two. **On trial, agreed:** three sizes, and small marks in the panels (section 5a). The owner saw the whole screen sketched and agreed with its layout. How this is encoded: [DESIGN_ARCHITECTURE.md](DESIGN_ARCHITECTURE.md), which also corrects two points here.

**To look at:** every sign is drawn at `/controls#marks`.

**As it is now (2026-12-26).** Sections 1 to 6 are the discussion as it went. Where they differ, this holds, and [DECISIONS.md](../DECISIONS.md) has the reasons:

| | Now | Since |
| --- | --- | --- |
| Round and square, outline and solid | As in section 3, on definitions. Source still draws discs | 12-22 |
| "Is a kind of" | A cup, 6 long by 12 wide, joined at both ends | 12-23 |
| Selected | The mark's own border breaks into dots that go round at one speed, and closes again | 12-25 |
| Dotted, at rest | Stated, with nothing recorded or verified behind it. Nothing is dashed | 12-22 |
| A second border, thinner, inside | A kind with no table of its own, whose narrower kinds have them. *Being tried* | 12-25 |
| Pointed at | The field inside warms, borders as they were. Never on what is selected. Neighbours too only if asked for in `show` | 12-25 |
| Borders | In light and dark the grey of the lines; in black, stronger | 12-25 |
| Behind it all | Black, dark or light, chosen in the bar. Black at first | 12-25 |
| Sizes | 9 and 11. Mono on the canvas is 8 | 12-23 |
| Faces | Jost, and Red Hat Mono for what is near the data | 12-23 |

**Changed by the owner after first seeing it (2026-12-22):**

- **"Is a kind of" is a cup,** `⊂`, from set theory, its open side to the broader kind. As thick as its line and joined to it. An arrowhead, `->`, says only which way a link or a join was declared, so an arrow has one meaning. (A hollow arrowhead as in UML was used until the owner proposed the cup, the same day.)
- **Selection is never a second border.** The mark's own edge becomes the dots, so section 4's ring outside the mark is withdrawn.
- **The room inside a square is used,** so storage differs by more than its corners. The listed square (name on top; columns or values below) is drawn beside two others. The owner leans to it, with one text size and mono for fields, for now. Since 2026-12-23 it is drawn tight round its text, with one spacing from the title to every row (owner).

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

**Decided 2026-12-22:** one level is shown at a time, across all three places, with a quick switch, as the schema view and record canvas already alternate. Side by side would halve the space and complicate a lot. Accepted cost: a concept and its things are never seen together.

## 2. What has to be told apart

Only marks that can share a canvas need to differ at a glance: a concept beside its tables; a thing beside a plain row.

## 3. Two rules (decided)

1. **Round is meaning, square is storage.** Concepts and things are round. Tables and rows are square.
2. **Outline is a kind, solid is one of them.** Concepts and tables are outlines. Things and rows are solid.

Corners are sharp, as in the rest of KI. Four marks, no legend beyond two sentences, no colour. Most lines follow without a rule of their own:

| Between | It is |
| --- | --- |
| round and round | a link from the ontology |
| square and square | a join |
| round and square | a mapping: the bridge to the data |

The rest:

- **Supertype ("is a kind of"):** the one line needing its own form. A tapered line, section 3a.
- **Folded item:** a small solid bead on the line. *Off for now (owner, 2026-12-23).*
- **A concept with no things of its own:** a dashed outline, as in Palantir. *Changed by the owner, 2026-12-22:* a dotted one; when it is selected, the same dots move.
- **Not connected, or can't be read:** said in words under the name, never by shape alone.

## 3a. "Is a kind of"

It needs its own form because it is not a link between things: it says that every judgment *is* a record. It also has a direction, and mistaking the ends reverses the meaning.

The first proposal, UML's hollow triangle, was borrowed for familiarity and is **withdrawn**. KI already decided that arrows have one meaning per level (2026-12-07: a declared direction). A second arrow would break that.

| | For | Against |
| --- | --- | --- |
| **A. Hollow triangle** | Known from UML | A second meaning for arrows |
| **B. Tapered line**, wide at the broader kind | The wide end is the broader kind; no arrowhead; a study found tapering easier to read than arrowheads | New to most people; the thickest line on the canvas |
| **C. Double line** | Clearly not a link | Says nothing about direction |
| **D. Words in the mark**, no line | Nothing to learn; tidy with 32 subtypes | The connection can't be seen or followed on the canvas |
| **E. Nesting** the narrower kind inside the broader | Direct | Fails when a kind has two supertypes: CTM's `Judgment` is both a `Record` and a `Citable` |

**Decided 2026-12-22: B first**, with D tested beside it in the prototype. The study is Holten and van Wijk (2009), on reading direction in graphs generally, not hierarchies; known here from later papers by the same authors and a summary, not read in full.

## 4. What this changes

- **Selection moves outside the mark.** Today the selected disc becomes hollow and dotted, so selecting changes what a mark looks like it *is*. A ring around the mark leaves its meaning alone and frees hollow and dashed.
- **A plain database becomes square.** Its rows are discs today. This is the largest visible change, and the one to argue about. For it: the same row looks the same with or without an ontology. Against it: the disc is what KI looks like.
- **Text sizes.** The smallest step in the panels is 0.56rem, about 9 px. *Corrected 2026-12-22:* link names on the canvas are smaller still, 7 px. Counts and states add words to the canvas, so about 11 px is a better floor.

## 5. Kept

The quiet field, names inside marks, thin lines, light that lifts and never dims, greys only. Circles, squares and lines are also simple to draw natively.

**Colour:** none for now. If the prototype shows a need, one accent with one meaning, never a colour per kind: an ontology can have 342 kinds.

## 5a. Type, density and panels (agreed to trial)

*Changed 2026-12-22: the smallest size is 9 px, not 11, giving four sizes (9, 11, 13, 16). Later the same day: only 9 and 11, tried and preferred by the owner. See [the architecture](DESIGN_ARCHITECTURE.md#6-decided-2026-12-22).*

**Three sizes instead of five.** Today: about 9, 10, 11, 12 and 15 px. 71 of the 118 places that set a size use the two smallest. With 11 px as the floor, the lowest three become one, so the scale simplifies rather than just growing:

| Size | For |
| --- | --- |
| 11 px | Labels, counts, controls, table cells, text on marks |
| 13 px | What is read: values in the Reader, prose |
| 16 px | What a panel is about |

Differences inside a size come from ink (full or muted) and one heavier weight. Jost for words, DM Mono only for identifiers and recorded characters.

### Which is which (owner, 2026-12-25; in use everywhere since 2026-12-26)

> "in my head mono is closer to data, jost is closer to abstraction, and everything else"

| In mono: what stands in the data or in a file | In Jost: what it means, and what KI says |
| --- | --- |
| Names of tables and columns, and of joins, which are columns | Concepts, links, properties, and the types properties have |
| Values, keys, and the types a database gives its columns | The name of one thing, wherever it was read from: it names a mark |
| How many were counted; "not connected" where that count would stand | Numbers in KI's own sentences ("3 columns", "2 links") |
| Expressions, queries, addresses, names of files | Titles, controls, sentences |

In the code it is one element, `src/ui/Data.tsx`; on the canvas it is with the sizes. Not yet by it: Source's schema draws tables as discs with their names in Jost, until Source takes the new marks.

### The mono beside Jost (2026-12-23)

What to judge by, most important first:

1. **Characters are told apart at 9 px:** `I l 1 |`, `O 0`, `rn m`, and a visible underscore. Mono is for recorded characters, so misreading one is a wrong fact.
2. **It looks the size it is.** The height of its small letters against Jost's: too near 120% and 9 px looks like 11, too low and it is hard to read.
3. **It weighs the same.** Its strokes against Jost's, so neither looks bold on black.
4. **It is narrow enough.** Most monos are 0.6 em wide, 21 characters in the widest table; at 0.5 em it is 25.
5. **It is quiet and related:** round and plain, no letter that draws the eye.
6. **It has the letters data uses:** accents and Turkish at least, Greek and Cyrillic if possible.
7. **It can travel:** open licence, file usable in a native app.

Measured from the font files (regular weight, share of Jost's), and drawn as a table at 9 px:

| | Small letters | Stroke | Width | Notes |
| --- | --- | --- | --- | --- |
| DM Mono (now) | 108% | 105% | 0.60 | `f` has a tail; no Greek or Cyrillic |
| Red Hat Mono | 106% | 91% | 0.60 | Plainest and nearest to Jost; thin on black |
| IBM Plex Mono | 112% | 100% | 0.60 | Has Cyrillic; tried and removed 2026-12-22 |
| Source Code Pro | 106% | 102% | 0.60 | Greek and Cyrillic; less round |
| M PLUS 1 Code | 113% | 100% | 0.50 | Narrow, still clear |
| Space Mono | 108% | 98% | 0.61 | Draws attention; tried and removed 2026-12-22 |
| JetBrains Mono, Geist Mono, Commit Mono | 115 to 120% | 105 to 112% | 0.60 | Look larger than they are |
| Martian Mono, Azeret Mono | 120 to 130% | 126 to 138% | 0.65 to 0.70 | Too large, heavy and wide |

**Proposal:** keep DM Mono. If tables feel wide, try M PLUS 1 Code; if the fields feel loud, try Red Hat Mono. *The owner chose to try Red Hat Mono (2026-12-23); it is in use. In tables it is 8 px, the one text under 9, by his choice; since that evening a table's name is the same mono at the same size.*

**Found on the way:** KI loads only the basic Latin files of both fonts. `ş ğ İ ł ő ž` are in the fonts but not loaded, so they are drawn in whatever the machine has. Both need their `latin-ext` files. *Done the same day.*

**A table is two rooms** (2026-12-23), after Vertex's object card: the name in one, the fields in the other, every line of words 7 px clear of every line drawn. See [what their screens look like](research/PALANTIR_SOURCES.md).

**Density.** Controls stay 26 px high. The added size is paid for by showing less at once, not by tighter rows: groups start closed when large.

**Panels.** As now: flat, sharp, divided by thin lines, no cards, no shadows, words rather than icons. Two additions:

1. **The marks appear in the panels.** A small circle or square, outlined or solid, stands before anything that can be placed: in the catalogue, in tables and in the Reader. The rule is learned once.
2. **The bridge has a fixed place.** Every Reader ends with where it was read from, marked with a square. A value read from another row says so beside it.

**Reader order:** what it is; what can be done; its values; its linked groups, opened in place; where it was read from.

## 6. To settle

1. The register of signals, in [the architecture](DESIGN_ARCHITECTURE.md#the-register).
2. Whether a selected mark also turns hollow: the owner decides later.

**Not here:** trees, layouts and other forms the canvas can take. They are their own discussion ([README](README.md#open)). A tree layout would also show "is a kind of" by position.

# Stage 3: the remaining questions

2026-12-21. Covers 3b, 3c and 3d of the [direction record](README.md). The owner's steer: these matter less than 3a, and Palantir's experience should answer what KI doesn't have to answer itself. So each row says what Palantir does, then a default for KI.

**Everything here is a proposed default except 3d, which is decided.** Links are in the [source library](research/PALANTIR_SOURCES.md).

## 3b. What becomes a mark, a line or a property

| Case | Palantir | Default for KI |
| --- | --- | --- |
| Relationship to a value | A property | **Property**, in the Reader |
| Relationship between two things | A link | **Line** |
| Connection recorded in its own table, with no other data (`PlaylistTrack`) | A many-to-many link, backed by its own data | **Line**; the Reader gives its row |
| Relationship with its own data (dates, role, status) | An object that backs the link, drawn as the line, with its properties one click away | **A mark that can be folded onto the line** (below) |
| Three or more things in one relationship | Not available: a link type joins two types, so an object stands in the middle | **A small mark with one line per role**. No real export has one yet |
| Yes/no flag (SAP `delivery blocked`) | A boolean property | **Property**, shown when recorded. No record means "not recorded", never "no" |
| Several links between the same two things | Separate link types, each with its own name | **Separate lines**, each named |
| Supertypes | Interfaces: abstract, no data of their own, marked with a dashed outline | **One mark**, shown as its most specific kind, with the others in the Reader. Concepts with no things of their own look different on the definition canvas |
| Arrows | Point one way by default; changed per link type or per graph | As decided 2026-12-07: only where a direction is declared |
| A join and an ontology relationship | Links should be real relationships, not join keys | **Never drawn alike** |

**Folding.** In Chinook, `InvoiceLine` sits between `Invoice` and `Track`. In CTM, `Citation` sits between `Finding` and what it cites. A person following evidence wants "Finding — cites — Span"; a person checking a citation wants the citation itself. So a thing that links exactly two others, with nothing pointing at it, starts folded onto the line between them ([why](STAGE_3B_PARTS.md)), and unfolds on request (decided 2026-12-22). Palantir does the same, but a builder has to set it up. KI can offer it from structure alone, which fits working without curation.

## 3c. Operations

| Operation | Palantir | Default for KI |
| --- | --- | --- |
| Move outward | A menu of linked types with counts; filter first, or add all | **The same:** routes with counts, filter, add all. When there are many, open them as a table first |
| Draw links among what is placed | Its own command | **The same** |
| Select, or fetch | Separate | **The same** |
| Move a whole set | Pivot; the filters stay as a constraint | **The same**, in tables |
| See what is on the canvas | *Histogram:* counts by type and property; filter to, or filter out | **Extend today's canvas `find`** with groups by kind and by value. It counts only what is placed |
| Compare | Two objects side by side; two sets through charts | **Two or more things side by side.** Comparing sets is left out |
| Look at one thing | A panel beside the graph, or its full page | **The Reader**, as now |
| Shortest path, multi-step searches, functions | Available | **Left out:** questions to phrase go to SQL or an agent |
| Timeline and map | Available | **Left out** for now |
| Arrange, undo, save | Many layouts; history; saved graphs, lists and selections | Stages 4 and 5 |

**One workspace.** Foundry spreads this over several applications. Gotham is closer to KI: one graph, with *helpers* around it (Histogram, Selection, Search Around, Table, Timeline, History), each acting on what is on the graph. KI's tables, Reader and `find` are already helpers in that sense. *Default:* new abilities arrive as helpers to the canvas, not as pages.

## 3d. Several ontologies over the same data

**Decided 2026-12-21:** one ontology at a time, with a switch. Comparing is left for later.

- Palantir is stricter: an ontology belongs to one space, and links between ontologies aren't supported.
- *Default:* each ontology keeps its own canvas arrangement, since the things on it are that ontology's.

## What Palantir's experience adds to decisions already made

**"A mark is an identity" has been learned the hard way.** Gotham first merged duplicate objects by moving their properties onto one of them. It then no longer knew which value came from which original, and merges couldn't be cleanly undone. The redesign kept each original as an *Atom* and grouped them in a *Bag*. KI's thing and its rows have the same shape. The lesson to carry over: **every value in the Reader keeps its link to the row it came from**, not only the thing as a whole. The NVIDIA run found KI falling short here: "read from" names only the identifier's columns.

**Names, again.** Palantir's advice on making an ontology usable is mostly about names, descriptions, aliases and hiding technical fields. It confirms how much rests on curation that KI's inputs lack.

**Some anti-patterns are things KI will be handed**, not things it can prevent: technical columns kept as properties; one type standing for several; versions stored as separate objects; links that are only join keys. KI doesn't judge them (out of scope), but the interface has to stay usable when they appear.

## What stays KI's to work out

- Starting without curation: names, importance, grouping.
- A bridge that can fail. Palantir ingests and checks data before anyone explores it; KI reads it as it is.
- Taking files from anyone, rather than owning the platform they were built in.
- Counts and searches without an index behind them.

## For stage 6

Palantir tests an ontology with *drills*: unseen questions, people who didn't build it, general tools only. It watches where they hesitate, what they search for and which links they try. The same method suits KI, with one change: KI also cares about what a person understands without having been given a question.

# Review before the prototype

> **Kept as it was before anything was built.** The prototype it leads up to is built and on `main`; the canvas kept G6, behind a boundary; where things stand is in the [README](README.md#roadmap).

2026-12-21. One page to review instead of eight. If a story in section 1 feels wrong, a decision behind it is wrong; say which, and the detail is linked. **D** = decided by the owner, **P** = proposed.

## 1. What we have designed, as three stories

**Someone is handed an ontology and nothing else (NPD, 342 concepts).** KI opens on definitions. A searchable list holds all 342 as a tree (P). The canvas starts with the most connected few, and says that is why they are there: Company, Wellbore, Field, ProductionLicence, Discovery (P). Each says how many links aren't shown (P). They follow Field to Wellbore and open its Reader: description, properties, links, subtypes. Every concept reads "not connected", because no mapping was supplied; nothing reads 0 (P).

**Someone asks why a patient was judged eligible (CTM).** KI opens on concepts such as Judgment, Finding and Citation. They open the table of judgments (P) and place one. It is one mark, although it is read from two rows (D). They follow "has Finding", then "rests on Citation". Citation starts folded onto the line, so it reads Finding — cites — Span (D). The Reader shows each value with the row it came from (P), and the rows are one step away in tables (D).

**Someone opens a plain database (AdventureWorks, 71 tables).** They never hear of Ossie (D). The definition canvas holds tables, starting with the most connected: Product, SalesOrderHeader, Person (P). A row is a mark (D). It is called "Product 776" with a preview of its values, until the person picks which column names a product (D). KI has always worked that way: a name is never inferred from a schema.

## 2. Decided

[DECISIONS.md](../DECISIONS.md), 2026-12-21, and the [settled list](README.md#settled).

- Ossie is the only thing KI reads. Every document is optional. Converters are deterministic and invisible.
- KI works without curation, and never derives a name.
- A mark is an identity at the ontology's level. Rows without a thing can still be placed, visibly as rows.
- One ontology at a time, with a switch.
- Generating, repairing and judging ontologies is out of scope.

## 3. What this review found

| | Finding | Now |
| --- | --- | --- |
| 1 | **The link between levels has no design.** It is settled as crucial, yet the definition canvas proposal never says how a concept is shown to rest on its tables. | Decided, section 4 |
| 2 | **Parts and lists were missed.** CTM is full of them: a span is part of a source, a citation is item *n* of a finding. | Partly decided, section 4 |
| 3 | The framing said concepts populated only through subtypes show no count; the later proposal said they do. | Fixed: they show a count |
| 4 | "Label choice" was described as new. It exists: a person picks the naming column per table, for the length of a tab. | What is new is choosing it for a concept, and keeping it |
| 5 | **No test data covers the hardest case:** a real-sized database, with an ontology and mappings, with nothing curated. | Plan in section 5 |
| 6 | KI's own Chinook and CTM examples are in Ossie's old shape. | *2026-12-22:* KI reads both shapes, and a new Chinook demo is in the current one. The older two still work |

## 4. Two proposals to fill the gaps

**Showing what a concept rests on (D, 2026-12-21).**

- The definition Reader always says it, in words: "Customer is read from `customers`; account tier from `segment`". It needs no database.
- On the definition canvas it is one command on a concept: *show what this is read from*. Its tables appear, visibly a different kind of mark, joined by mapping lines. They are not there by default, because every concept would bring its tables along.
- It works in reverse: from a table, *show what reads this*.
- A mapping line can end on a link, not only on a concept (`PlaylistTrack` grounds "Playlist includes Track").

**Parts and lists (D, 2026-12-22).** Linked things are listed in place in the Reader, and items that only lead somewhere start folded. Names and details over time are still proposed: [things that belong to other things](STAGE_3B_PARTS.md).

## 5. Datasets

| Case | Tests | Have it? |
| --- | --- | --- |
| **Mondial** | **An ontology others wrote, over its own real data** | **Yes, public; downloaded, not kept in Git** |
| NPD ontology | Definitions at size, and nothing else (the owner did not take to it) | Yes, public |
| AdventureWorks | A plain database at a real size | Yes, public |
| CTM and Chinook | The full chain, with hand-written mappings | Yes; old shape |
| NVIDIA export of the six-table fixture | The full chain, uncurated | Yes, in the private folder; tiny and synthetic |
| **NVIDIA export of AdventureWorks** | **The full chain, uncurated, at a real size** | **To make** |
| SAP Business Partner | Rare Ossie constructs | Yes, public; no data |
| BIRD `codebase_community` | Messy data: NULLs, orphans, 741k rows | Yes, private folder |

The missing one can be produced with the setup that already ran. By simple scaling from the first run (6 tables, 22 minutes, $0.068), 71 tables would take about four hours and cost about $1. AdventureWorks is synthetic and MIT-licensed, so unlike the first fixture its exports can live in the repository.

Until the prototype is done, keep the private downloads.

## 6. Before the prototype: the visual identity

Proposal, with the interface zoomed out: [VISUAL_IDENTITY.md](VISUAL_IDENTITY.md).

To discuss with the owner, who allows deep changes with a rationale. What the current look has to absorb:

- **One kind of mark has to become about five.** Today everything is the same grey disc, and weight comes from fill. We now need to tell apart a thing, a plain row, a concept, a table, and a concept with no things of its own.
- **One kind of line has to become about four:** a link, a join, a mapping, a supertype.
- **The obvious signals are taken.** A hollow, dotted disc means selected, so Palantir's dashed outline for abstract types would clash. There is no colour in the language at all.
- **More words on the canvas.** Counts and states add text to a type scale whose smallest step is about 9 px.

What seems worth keeping: the quiet field, solid discs with their names inside, thin lines, light that lifts and never dims.

**Dependencies, with a native (GPUI) app in mind.** The rule: if KI can do without a dependency, it does.

| Dependency | Used for | Prospect |
| --- | --- | --- |
| AntV G6 and G | The canvas, in 15 files, with a history of workarounds | The one that matters. A native app would replace it anyway |
| `@antv/util` | One type | Drop |
| `@radix-ui/colors` | Grey values, in one file | Copy the values used, drop |
| `jsonc-parser` | JSON reading, in one file | Look at it later |
| Three monospaced fonts | A trial; only DM Mono is in use | Drop two |
| React | All panels | Stays for the web app; keep logic out of it |

**Proposed:** the prototype draws its own canvas, without G6. It is thrown away, but it tells us whether KI can do without G6.

## 7. Order from here

1. The owner reviews sections 1 and 4.
2. In parallel, an agent produces the AdventureWorks export.
3. The visual identity discussion (agreed to trial), then [where it lives in the code](DESIGN_ARCHITECTURE.md) (built 2026-12-22).
4. The prototype: the definition canvas, on NPD, AdventureWorks and the new export; and folding on the instance canvas, on CTM and Chinook.
5. Stage 4.

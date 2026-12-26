# Direction: Knowledge Inspector with Ossie as its spine

**Where this stands:** [the roadmap below](#roadmap). What is built and what is only on paper: [COMPONENTS.md](COMPONENTS.md). How the canvas behaves now: [CANVAS_BEHAVIOUR.md](../CANVAS_BEHAVIOUR.md). Brought up to date 2026-12-26, when all of it went to `main`.

**The other pages here are dated studies.** They keep the reasons and what was found at the time. Where one differs from the pages above or from [DECISIONS.md](../DECISIONS.md), those hold.

Running record of the design discussion that began 2026-12-19, and the place where its stages are written up. It does not replace [DECISIONS.md](../DECISIONS.md) or [ROADMAP.md](../ROADMAP.md): decisions settled here are copied into DECISIONS.md, and the roadmap is replaced when the plan is ready to schedule.

Earlier experiments, on branches of their own: `research/ossie-auto-ontology` ([NVIDIA findings](https://github.com/keremnv/knowledge-inspector/blob/research/ossie-auto-ontology/docs/research/OSSIE_AUTO_ONTOLOGY_FINDINGS.md)) and `research/unity-ontology` ([Unity findings](https://github.com/keremnv/knowledge-inspector/blob/research/unity-ontology/docs/research/UNITY_ONTOLOGY_FINDINGS.md)).

## Purpose (unchanged)

From the [README](../../README.md): KI supports people in developing their own understanding of connected information through direct exploration. The canvas is a spatial working set. It is meant to be casual; questions you ask by pointing are answered in the interface, and questions you would have to phrase go to SQL or an agent. It does not automate interpretation.

The expansion keeps that purpose and widens what can be explored: not only records and their references, but the meaning a model gives them, at several levels, with the bridge between levels visible.

KI as it was when this began, a SQLite viewer that focuses on relations (today's Source), is evidence about a way of exploring (tables to get in, a Reader for one thing, a canvas as a working set, following relations), not a codebase the expansion has to fit. The fit is settled at that abstract level; lower-level decisions follow Ossie.

## Settled

1. **Ossie is the only representation KI understands.** One or more files: semantic models, ontologies, mappings. KI does not care who produced them.
2. **Each document is optional.** A semantic model alone, an ontology alone, both, or both with a mapping. Mappings are shown when present; without them, each document is explored on its own.
3. **KI is primarily an Ossie consumer.** To be usable on a plain database, it may also include deterministic database-to-Ossie converters, its own or others'. They never infer an ontology, and they are invisible to the user, who sees their database, not Ossie.
4. **The link to the underlying data is crucial and is shown.** Ossie describes data but does not contain records, so KI also needs read-only access to the data.
5. **Out of scope:** generating ontologies, enriching or repairing them, judging their completeness or mapping coverage, general database management, and operations: nothing is run or written from KI (owner, 2026-12-24).
6. **Ossie churn stops at intake.** KI reads Ossie at one boundary into a small internal model of its own (concepts, relationships with roles, datasets, fields, mappings, identifiers), and everything else is written against that model. This is KI's view of what it read, not a second format; decisions are phrased in that vocabulary, not in Ossie's keys.
7. **Not a database browser.** Abstraction and information loss in conversion are acceptable.
8. **KI works without curation.** Real inputs rarely say what a thing is called, what matters most or how things group. Everything KI offers needs a fallback that is derived honestly and says where it came from. The owner's most important point of the four that Palantir's split leaves to KI (2026-12-21). Test: does it still work on the NVIDIA and Unity exports, and on a plain database, with nothing curated?
9. **Fewer dependencies.** If KI can do without one, it does, above all where it would complicate a later native (GPUI) app. That app is a long-term prospect, not planned work (owner, 2026-12-21).

## Roadmap

| Stage | Work | Status |
| --- | --- | --- |
| 1 | Purpose and representational boundaries | Settled (above) |
| 2 | What information each Ossie layer makes available | [Done](STAGE_2_INVENTORY.md), with a census of real exports; open to revision |
| 3 | Exploration operations: what a mark can be; nodes, edges and properties; following, expanding, moving between levels, comparing | **Definitions:** built, at `/definitions`. **Things** (a concept's objects, and the way to them): on paper, and later ([the Ossie half](OSSIE_HALF.md)) |
| — | Visual identity, and a prototype of the definition canvas | Done, and grown past a prototype: one canvas shared with Source, on KI's own terms (2026-12-23), any Ossie files by themselves, six arrangements, black, dark and light (2026-12-25). On `main` since 2026-12-26 (#39). What is still on trial says "Being tried" in DECISIONS.md |
| 4 | Architecture, components, data access | **The immediate goal** (owner, 2026-12-24): what KI physically is. [Framing](STAGE_4_FRAMING.md), all proposals until discussed. **First: [the Ossie half](OSSIE_HALF.md)** (owner, 2026-12-25) |
| 5 | Interface, navigation and canvas. **Before starting: remind the owner to try Palantir's free Developer Tier** (he asked, 2026-12-21), to see layout, crowding and counts first-hand | Pending |
| 6 | Implement and evaluate | Pending |

### Next

The owner's order so far: stage 4 before the things side (2026-12-24), and within it the half that is only the Ossie files first (2026-12-25). No order is settled among these:

- **Definitions, as he uses them.** Small changes, each found in [CANVAS_BEHAVIOUR.md](../CANVAS_BEHAVIOUR.md). The likely next one to try is light on grooves (DECISIONS.md, 2026-12-25, "Vinyl").
- **What is on trial:** which of the six arrangements stay and what they are called, the switches for lines, the second border.
- **The rule for mono and Jost,** worked out for all of KI ([visual identity](VISUAL_IDENTITY.md#which-is-which-the-rule-to-settle-owner-2026-12-25)).
- **What the Ossie half still leaves open** ([its list](OSSIE_HALF.md#open)).

Later, each his to raise:

- **What one opens,** a folder perhaps, and how KI exists on a machine ([stage 4](STAGE_4_FRAMING.md#later-how-it-exists-on-a-machine)). Put aside 2026-12-24.
- **Seeing data on the ontology.** Being worked out since 2026-12-26: [the data contract](DATA_CONTRACT.md), with sketches. **Before it is built, he looks at Palantir's free Developer Tier** (reminded 2026-12-26).
- **One workspace:** definitions, schema and records as levels of one place.
- **Source takes the new marks** ([roadmap](../ROADMAP.md) item 18).
- **Folding,** off for now (item 17).

Stage 3 was first put before architecture, because Source assumes a mark is a record with a verified identity; left unsettled, stage 4 would inherit that by default. It still holds for the things side.

Planned order inside stage 3:

- **3a. Definitions, instances and the way between them.** Began as "what can a mark be?". Working hypothesis (agreed 2026-12-21): take Palantir's split of definition, set and instance, inside one workspace. Definitions have their own canvas, like today's schema view, and their own Reader; instances keep theirs; a definition appears among instances only as a route with a count. Three questions remain, in the [framing](STAGE_3A_FRAMING.md): working without curation, how the two canvases connect, and how the bridge from a thing to its rows appears when it fails.
  Proposal for the rest: [the definition canvas](STAGE_3A_DEFINITIONS.md), which also covers partial acceptance.
  Research: [how Palantir separates types from objects](research/PALANTIR.md).
- **3b. Nodes, edges and properties.** At the definition level, reconciled with the instance-level key-shape decisions of 2026-12-07. In Ossie every attribute is a relationship to a value type, and relationships can be unary or n-ary with roles; joins in a semantic model are a different kind of thing from relationships in an ontology.
- **3c. The operations.** Following, expanding, pivoting a set, moving between levels, comparing, keeping context.
- **3d. Several ontologies over the same data.** Decided 2026-12-21: one at a time, with a switch; comparing is left for later.

Built: [where the design lives in the code](DESIGN_ARCHITECTURE.md), after the [visual identity](VISUAL_IDENTITY.md). Decided 2026-12-22, in [things that belong to other things](STAGE_3B_PARTS.md): linked things are shown in place. Items that only lead somewhere were to start folded; folding is off since 2026-12-23.

Proposed defaults for 3b and 3c, drawn mostly from Palantir: [the remaining questions](STAGE_3_DEFAULTS.md). Palantir's public material, by question: [source library](research/PALANTIR_SOURCES.md).

## How the discussion works

- **Research serves a named question.** State the question, read what bears on it, decide. Research is an input, not the agenda. Format and producer research is done; research on presentation and exploration is ahead (spatial sensemaking, expand-on-demand graph exploration, ontology visualisation and ORM notation, coordinated views, product precedents), taken up question by question.
- **Every abstract claim is walked through a case:** Chinook (simple), CTM (rich, self-produced), Graduate Job Watch (real, messy), the NVIDIA and Unity exports (producer-supplied, imperfect). Chinook was chosen as a demo and is too clean to judge with; [the test database survey](TEST_DATABASES.md) recommends NPD, Ossie's SAP Business Partner example, BIRD `codebase_community` and AdventureWorks, beside CTM.
- **Each decision is written down when made:** question, options and what each implies, decision, what it reopens.

## Open

- What remains of the [3a framing](STAGE_3A_FRAMING.md#7-to-decide) for things: the trust rule, and how a thing says it cannot be traced to its rows.
- Where a person's own choices (labels, arrangement) are kept beyond the browser tab, and an identity for things that survives an edit to the documents (stage 4).
- Partial acceptance. **As written, settled** (2026-12-25): a document with parts KI cannot read is shown without them, and says so ([OSSIE_DOCUMENTS.md](../OSSIE_DOCUMENTS.md)). **Over a database, open:** the reading still refuses a mapping whole when a part of it is wrong.
- **Layouts and the forms the canvas can take.** Six arrangements are built to be tried ([OSSIE_HALF.md](OSSIE_HALF.md#forms-the-canvas-can-take)); a coverage matrix and definitions side by side are not. Source's records have none: roadmap items [13 and 14](../ROADMAP.md), with earlier research in [CANVAS_PRESENTATION.md](../CANVAS_PRESENTATION.md), written for the record canvas only.
- **Bringing today's separate pages into the one workspace** (raised by the owner 2026-12-22, for a later discussion). Decided already: one workspace, two levels, one shown at a time ([visual identity](VISUAL_IDENTITY.md), section 1). Open: whether a database's own schema is one more thing the ontology switch offers, so that the schema view and the definition canvas become one; whether rows and things share a canvas; what is carried when the level is switched; and what opens first, with and without an ontology. Best discussed once the things side exists to try.
- Authoring: whether KI ever edits knowledge. Not discussed since 2026-12-19.
- The data plane: which databases, consistency of reads, credentials (stage 4).

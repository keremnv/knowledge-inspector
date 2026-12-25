# Direction: Knowledge Inspector with Ossie as its spine

**To review where this stands, read [REVIEW.md](REVIEW.md) first.** What is built and what is only on paper: [COMPONENTS.md](COMPONENTS.md).

Running record of the design discussion that began 2026-12-19, and the place where its stages are written up. It does not replace [DECISIONS.md](../DECISIONS.md) or [ROADMAP.md](../ROADMAP.md): decisions settled here are copied into DECISIONS.md, and the roadmap is replaced when the plan is ready to schedule.

Started on branch `direction/ossie-spine`. Earlier experiments: `research/ossie-auto-ontology` ([NVIDIA findings](https://github.com/keremnv/knowledge-inspector/blob/research/ossie-auto-ontology/docs/research/OSSIE_AUTO_ONTOLOGY_FINDINGS.md)) and `research/unity-ontology` ([Unity findings](https://github.com/keremnv/knowledge-inspector/blob/research/unity-ontology/docs/research/UNITY_ONTOLOGY_FINDINGS.md)).

## Purpose (unchanged)

From the [README](../../README.md): KI supports people in developing their own understanding of connected information through direct exploration. The canvas is a spatial working set. It is meant to be casual; questions you ask by pointing are answered in the interface, and questions you would have to phrase go to SQL or an agent. It does not automate interpretation.

The expansion keeps that purpose and widens what can be explored: not only records and their references, but the meaning a model gives them, at several levels, with the bridge between levels visible.

KI as it is today is a SQLite viewer that focuses on relations. It is evidence about a way of exploring (tables to get in, a Reader for one thing, a canvas as a working set, following relations), not a codebase the expansion has to fit. The fit is settled at that abstract level; lower-level decisions follow Ossie.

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
| 3 | Exploration operations: what a mark can be; nodes, edges and properties; following, expanding, moving between levels, comparing | In progress: [3a framing](STAGE_3A_FRAMING.md) |
| — | Review; visual identity discussion; prototype of the definition canvas ([plan](REVIEW.md#7-order-from-here)) | In progress: built on Chinook 2026-12-22, `/definitions` on branch `prototype/definition-canvas`. NPD's 342 concepts the same day, then Mondial, a real ontology over its own database. 2026-12-23: the two canvases are one, on KI's own terms ([what became of each difference](CANVAS_SURFACES.md)), with the fold and `arrange` as movements, on branch `unify/one-canvas`. The owner's first look: "much better matched". Next: [the order below](#next-in-order) |
| 4 | Architecture, components, data access | **The immediate goal** (owner, 2026-12-24): what KI physically is. [Framing](STAGE_4_FRAMING.md), all proposals until discussed. **First: [the Ossie half](OSSIE_HALF.md)** (owner, 2026-12-25) |
| 5 | Interface, navigation and canvas. **Before starting: remind the owner to try Palantir's free Developer Tier** (he asked, 2026-12-21), to see layout, crowding and counts first-hand | Pending |
| 6 | Implement and evaluate | Pending |

### Next, in order

Proposed 2026-12-23; the owner has not settled the order. *2026-12-24:* he put stage 4 first, ahead of the things side.

1. **Finish definitions.** Small changes as the owner notices them: every behaviour and where to change it is in `docs/CANVAS_BEHAVIOUR.md` on `unify/one-canvas`. Folding is off for now (owner, 2026-12-23); if and how it comes back is open. *The evening of 2026-12-23:* the owner's own changes are in (`efe596e`: the cup joined at both ends, only the mark pointed at brightens, tables all in mono at 8). Every test passes. Proposed: call the look done here and go on to 2 and 3.
2. **Bring the branches to `main`.** The definitions work and the one canvas are on `unify/one-canvas`, and this record on `direction/ossie-spine`. Nothing is merged without him.
3. **The things side** (the rest of stage 3): the things of a concept as a table, a thing in the Reader with the row each value came from, following links with counts. The backend for it exists, hidden since 2026-12-08.
4. **One workspace** (his to raise): definitions, schema and records as levels of one place.
5. **Source takes the new marks,** with that.
6. **Stage 4,** architecture and data access. **Then the reminder** to try Palantir's Developer Tier, before stage 5.
7. **Stage 5,** layouts among it (tree, dependency graph, regions), **and stage 6,** trying it on real work.

Stage 3 comes before architecture because today's canvas engine assumes a mark is a record with a verified identity; left unsettled, stage 4 would inherit that by default.

Planned order inside stage 3:

- **3a. Definitions, instances and the way between them.** Began as "what can a mark be?". Working hypothesis (agreed 2026-12-21): take Palantir's split of definition, set and instance, inside one workspace. Definitions have their own canvas, like today's schema view, and their own Reader; instances keep theirs; a definition appears among instances only as a route with a count. Three questions remain, in the [framing](STAGE_3A_FRAMING.md): working without curation, how the two canvases connect, and how the bridge from a thing to its rows appears when it fails.
  Proposal for the rest: [the definition canvas](STAGE_3A_DEFINITIONS.md), which also covers partial acceptance.
  Research: [how Palantir separates types from objects](research/PALANTIR.md).
- **3b. Nodes, edges and properties.** At the definition level, reconciled with the instance-level key-shape decisions of 2026-12-07. In Ossie every attribute is a relationship to a value type, and relationships can be unary or n-ary with roles; joins in a semantic model are a different kind of thing from relationships in an ontology.
- **3c. The operations.** Following, expanding, pivoting a set, moving between levels, comparing, keeping context.
- **3d. Several ontologies over the same data.** Decided 2026-12-21: one at a time, with a switch; comparing is left for later.

Built, awaiting review: [where the design lives in the code](DESIGN_ARCHITECTURE.md), on branch `architecture/scene-and-layers`. It follows the [visual identity](VISUAL_IDENTITY.md), agreed to trial and not drawn yet. Decided 2026-12-22, in [things that belong to other things](STAGE_3B_PARTS.md): linked things are shown in place, and items that only lead somewhere start folded.

Proposed defaults for 3b and 3c, drawn mostly from Palantir: [the remaining questions](STAGE_3_DEFAULTS.md). Palantir's public material, by question: [source library](research/PALANTIR_SOURCES.md).

## How the discussion works

- **Research serves a named question.** State the question, read what bears on it, decide. Research is an input, not the agenda. Format and producer research is done; research on presentation and exploration is ahead (spatial sensemaking, expand-on-demand graph exploration, ontology visualisation and ORM notation, coordinated views, product precedents), taken up question by question.
- **Every abstract claim is walked through a case:** Chinook (simple), CTM (rich, self-produced), Graduate Job Watch (real, messy), the NVIDIA and Unity exports (producer-supplied, imperfect). Chinook was chosen as a demo and is too clean to judge with; [the test database survey](TEST_DATABASES.md) recommends NPD, Ossie's SAP Business Partner example, BIRD `codebase_community` and AdventureWorks, beside CTM.
- **Each decision is written down when made:** question, options and what each implies, decision, what it reopens.

## Open

- What remains of the [3a framing](STAGE_3A_FRAMING.md#7-to-decide): the definition canvas as a working set, the trust rule, grounding states. Then nodes, edges and properties (3b).
- Where a person's own choices (labels, arrangement) are kept, and an identity for things that survives an edit to the documents (stage 4).
- Partial acceptance (an ontology with no mapping or identifiers is accepted since 2026-12-22; the rest is open): whether a document part KI cannot evaluate rejects only that part, shown as unsupported, or the whole input. Undecided; under today's all-or-nothing rule no real producer export loaded.
- **Layouts and the forms the canvas can take** (tree, dependency graph, coverage matrix, regions by kind; overlaps and crossings). Six arrangements are built to be tried ([OSSIE_HALF.md](OSSIE_HALF.md#forms-the-canvas-can-take)). Marked by the owner: roadmap items [13 and 14](../ROADMAP.md), held on 2026-12-16 until the ontology interface "because layouts must be done considering ontology ui", and in the discussion this record grew from. Earlier research, with three directions: [CANVAS_PRESENTATION.md](../CANVAS_PRESENTATION.md), written for the record canvas only. To discuss after the visual identity; the prototype's simple placement decides nothing.
- **Bringing today's separate pages into the one workspace** (raised by the owner 2026-12-22, for a later discussion). Decided already: one workspace, two levels, one shown at a time ([visual identity](VISUAL_IDENTITY.md), section 1). Open: whether a database's own schema is one more thing the ontology switch offers, so that the schema view and the definition canvas become one; whether rows and things share a canvas; what is carried when the level is switched; and what opens first, with and without an ontology. Best discussed once the things side exists to try.
- Authoring: whether KI ever edits knowledge. Not discussed since 2026-12-19.
- The data plane: which databases, consistency of reads, credentials (stage 4).

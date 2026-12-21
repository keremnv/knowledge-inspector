# Direction: Knowledge Inspector with Ossie as its spine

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
5. **Out of scope:** generating ontologies, enriching or repairing them, judging their completeness or mapping coverage, and general database management.
6. **Ossie churn stops at intake.** KI reads Ossie at one boundary into a small internal model of its own (concepts, relationships with roles, datasets, fields, mappings, identifiers), and everything else is written against that model. This is KI's view of what it read, not a second format; decisions are phrased in that vocabulary, not in Ossie's keys.
7. **Not a database browser.** Abstraction and information loss in conversion are acceptable.

## Roadmap

| Stage | Work | Status |
| --- | --- | --- |
| 1 | Purpose and representational boundaries | Settled (above) |
| 2 | What information each Ossie layer makes available | [Done](STAGE_2_INVENTORY.md), with a census of real exports; open to revision |
| 3 | Exploration operations: what a mark can be; nodes, edges and properties; following, expanding, moving between levels, comparing | Next |
| 4 | Architecture, components, data access | Pending |
| 5 | Interface, navigation and canvas | Pending |
| 6 | Implement and evaluate | Pending |

Stage 3 comes before architecture because today's canvas engine assumes a mark is a record with a verified identity; left unsettled, stage 4 would inherit that by default.

Planned order inside stage 3:

- **3a. What a mark can be.** Can a working set hold definitions (concepts, datasets) as well as instances (rows, things), and can they be mixed? How does the rule "every mark and line is backed by a recorded row" generalise? A candidate: every mark is backed by something declared or recorded, and says which. Owner's starting point (2026-12-21): definitions fit naturally on a canvas like today's schema view, beside the instance canvas. Open within that: whether the definition canvas is an overview (as the schema ring is) or a working set (needed beyond a few dozen tables or concepts), whether a definition and its instances can ever sit together, and which canvas is the entry point when an ontology is present.
  Research: [how Palantir separates types from objects](research/PALANTIR.md).
- **3b. Nodes, edges and properties.** At the definition level, reconciled with the instance-level key-shape decisions of 2026-12-07. In Ossie every attribute is a relationship to a value type, and relationships can be unary or n-ary with roles; joins in a semantic model are a different kind of thing from relationships in an ontology.
- **3c. The operations.** Following, expanding, moving between levels, comparing, keeping context.

## How the discussion works

- **Research serves a named question.** State the question, read what bears on it, decide. Research is an input, not the agenda. Format and producer research is done; research on presentation and exploration is ahead (spatial sensemaking, expand-on-demand graph exploration, ontology visualisation and ORM notation, coordinated views, product precedents), taken up question by question.
- **Every abstract claim is walked through a case:** Chinook (simple), CTM (rich, self-produced), Graduate Job Watch (real, messy), the NVIDIA and Unity exports (producer-supplied, imperfect). Chinook was chosen as a demo and is too clean to judge with; a small set of test databases is to be chosen for stage 3 walkthroughs (criteria: real data, an ontology with mappings or a route to one, awkward structure, a range of sizes, a licence that allows fixtures). Candidates: Ossie's SAP Business Partner example (Ossie-native, no data), an ontology-based data access benchmark (NPD or RODI), a text-to-SQL database (Spider or BIRD) for the plain-database path, and CTM.
- **Each decision is written down when made:** question, options and what each implies, decision, what it reopens.

## Open

- What a mark can be, and nodes, edges and properties (3a, 3b).
- Partial acceptance: whether a document part KI cannot evaluate rejects only that part, shown as unsupported, or the whole input. Undecided; under today's all-or-nothing rule no real producer export loaded.
- Authoring: whether KI ever edits knowledge. Not discussed since 2026-12-19.
- The data plane: which databases, consistency of reads, credentials (stage 4).

# Unity Ontology → Ossie → Knowledge Inspector: findings (2026-12-21)

Experiment 2 on branch `research/unity-ontology` ([plan](UNITY_ONTOLOGY_EXPERIMENT.md); predecessor: [NVIDIA findings](OSSIE_AUTO_ONTOLOGY_FINDINGS.md)). Inputs are Unity Catalog's public synthetic knowledge demo. Generated data, exports, logs and screenshots are kept in a private run folder outside the repository. Nothing here is implemented; the roadmap delta is for the owner's review.

## What ran

- **Pins:**
  - Unity Catalog `b71d00c6a4ce56a24d05c8c3d056de25d1f749cf`;
  - `apache/ossie-converters` `fb84844e4a24c2db009b94573c3584e628661fc1`, with its Ossie submodule `7a4b0845ecfd11ffbbe1d23cc086398debf96a61` (spec `0.3.0.dev0`);
  - KI at `dce1fde`.
  - No model calls and no keys.
- **Offline:**
  - the seeded showcase generator (30 tables, 2,023 rows; deterministic, and byte-identical to the Parquet the live demo loaded);
  - the official OWL converter on the authored `acme-enterprise.ttl`, checked with the pinned validator;
  - two SQLite projections for KI, plus KI's deterministic semantic model of each.
- **Live:**
  - the demo server only. The host had no JDK 17+, Bun or buf, so the server ran in a JDK 21 container with its ports published on loopback only; the Unity server itself binds all interfaces.
  - commands: `showcase`, `ontology`, `typed-pages-ui`, three Turtle exports (full, `customers` domain, `ontology-demo` domain), and `derive-ontology --dry-run --emit-ttl`;
  - the official converter on each export;
  - read-only API dumps of pages, typed fields, links, snippets and table metadata.
- **Native web UI:** after the owner approved installing its toolchain, it ran inside the same container. A small forwarder made it reachable on loopback only. The six task families were walked in Chrome.

## Findings

### The physical catalog declares no keys

Showcase tables are registered as external Parquet with every column nullable and no constraints. Primary and foreign keys exist only as generator instructions. KI's projection was therefore made in two forms:
- a **reconstruction** with keys and foreign keys taken from the generator spec;
- a **faithful keyless** copy.

In the keyless copy, KI's Source level shows and searches rows, labelled "no primary key". It gives them no record identity and no references, and infers no keys, which is consistent with the existing identity rule. KI's `semantic_model_from_sqlite.py` writes `primary_key: []` for keyless tables, which the pinned validator rejects (the field is optional, but must not be empty).

### Ossie conversion keeps definitions and loses all grounding

All five converted documents pass the pinned validator: the authored Turtle, three live exports and the derived ontology. None of them can be read by KI as a reading.

| Construct | Native Unity | Turtle export | Official Ossie conversion |
| --- | --- | --- | --- |
| Class → table, property → column | typed fields and data-mapping links | `uc:mapsTo`, `uc:mapsToColumn` | **dropped without a warning** |
| Grade of binding (column, whole table, none) | distinct | distinct | all become the same value relationship |
| Identity / keys | none declared | none | no `identify_by` |
| Join for a relationship | none (joins live in separate SQL snippets) | none | none |
| Subclass | link | `rdfs:subClassOf` | `extends`, kept |
| Sub- and equivalent relationship | links | `rdfs:subPropertyOf`, `owl:equivalentProperty` | **dropped without a warning** |
| Inverse | raw axiom text (one names an undeclared IRI; one uses a namespace that matches no page) | string literal | lost |
| OWL restriction | reported unsupported at import | absent | when converting the authored file directly: **becomes a new self-relationship plus a `requires`** |
| SKOS concept page (Churn), synonyms, scope notes | page | exported | dropped (an individual) |
| Concept names | display names | labels on page-UUID IRIs | names become mangled UUIDs; labels survive only inside verbalisations |
| Snippets: rules, metrics, join hints | present | **not exported** | — |

Unity's own vocabulary types (`skos:Concept`, `uc:Page`, `uc:Table`, `dcat:Dataset`, domains) turn into extra entity types. The deterministic derived ontology finds relationships by column naming: 33 of the generator's 38 foreign keys, with no false positives. The column behind each one appears only in its prose definition.

### No grounded reading can exist without new semantics

KI requires a mapping, and it says so: `reading_mapping_not_unique` (also through `ki open … --reading`). A diagnostic mapping cannot be made from the supplied bindings alone. The pinned validator rejects an expression mapping for a concept without an identifier ("has no simple identifier and requires referent_mappings"), and no relationship has a join binding. Adding `identify_by` or joins would be inventing semantics, so that path was stopped. Even with a mapping, KI's pre-#850 ontology shape would be the next blocker (as found in the NVIDIA run).

### What the inspection tasks showed

| Task | Native Unity | Ossie | KI |
| --- | --- | --- | --- |
| Definition → source | concept → table → exact column; row identity not stated | definitions only | Source rows only; no concept-to-row route |
| Hierarchy | subclass links; membership only in prose | `extends` | not available |
| Roles and inverses | cardinality; sub/equivalent links; no joins | sub/equivalent and inverse lost | rows reached through the reconstructed foreign keys, not attributable to any relationship |
| Incomplete grounding | three grades distinct | flattened | not available; the data has no NULLs (despite join notes saying some keys are null) |
| Cross-domain context | pages and snippets with SQL and table links | concept pages dropped, snippets never exported | out of scope |
| Routes | concept-first native; no row-first route | — | row-first only; two same-named definitions over one table differ only by UUID in exports |

No task needed a graph. Hierarchy and roles read naturally as disclosures on a definition.

### The native Unity web UI

| Task | Actions | What the UI showed |
| --- | --- | --- |
| Definition → source | 2 (search or Pages → class) | A class page lists its table, plus a properties table with **data-mapping and column-mapping columns**. No row values anywhere; the table page lists only columns, all nullable. |
| Hierarchy | 0 extra | "Child of" rows in the class's relationships section; membership only in prose. |
| Roles | +1 per relationship | Sub- and equivalent relationships show in both directions, but on each relationship's own page: the class page lists the three as peers. The inverse appears as raw N-Triples text that names an undeclared IRI. These sections load asynchronously. No join anywhere. |
| Incomplete grounding | 1 | One properties table shows a column binding, a table-only binding ("—") and no binding ("— —"). This was the clearest display of grounding states in either tool. |
| Context | 1 | The concept page has a definition, body and synonym, but no links; the rule it depends on is a snippet found only through search. |
| Reverse: table → definitions | 5 (scanned 43 pages in batches of 10) | Both same-named classes, told apart by domain. Property pages bound to the table's columns are **not** listed, and neither are snippets. |
| Domain graph | 1 | A dense force layout. The text list below it carries the information. Column bindings, sub-relationship links and grounding grades are not shown: an unmapped property looks like a mapped one. |

The native pages answered every definition task. The graph added nothing those pages lacked, and it lost the grounding grade. The native reverse route is incomplete and slow, which supports KI's existing direction from a row to whatever reads it.

## Candidate requirements

1. When an Ossie document cannot be a reading, say which part is missing: the mapping, an identifier, or a join. Today the loader gives a generic error.
2. *Owner decision:* allow a valid ontology with no mapping to be inspected as definitions only (concepts, hierarchy, roles, multiplicity), marked "no source binding". No evaluation would change.
3. Keep "not mapped", "mapped to a table only", "mapped to a column" and "recorded NULL" distinct in wording, whenever a document carries them. Unity's properties table, with its mapping columns, shows this works. This extends NVIDIA requirement 4.
4. Show reading identity wherever two readings define the same name over the same table. This reconfirms NVIDIA requirement 7.
5. For keyless tables, say in the Reader that rows have no identity, so readings and links cannot attach. Do not propose keys.
6. Format-test script: omit `primary_key` for keyless tables.

## Proposed roadmap delta (refinement only)

The order 10 → 11 → (8, 15) → (13–14) is kept.

- **8 / 15:** add the ontology-only case to Ossie intake diagnostics (requirement 1). Put definition-only acceptance (requirement 2) beside the open decision on partial acceptance.
- **15:** extend the shared grounding-state vocabulary with "bound to a table only" (requirement 3), and keep reading identity in lists (requirement 4).
- **Source Reader:** keyless wording (requirement 5), if the owner agrees.
- **13–14:** this run gave no evidence for a graph, tree or new canvas item. Unity's own domain graph lost information that its pages showed.
- **Upstream, not KI:**
  - Unity's planned native Ossie export would need to carry table and column bindings, and keys where declared.
  - The OWL converter should warn when it drops `uc:` annotations and sub- or equivalent properties, and should not turn a restriction into a self-relationship.
- **Outside the Ossie boundary:** snippets, join hints, metric SQL, rules, domains and search.

Compared with NVIDIA: NVIDIA supplied mappings with over-confident identities and unmarked inferred edges. Unity supplies honest definitions with explicit column bindings, but no identity and no joins, and conversion drops the bindings. Both point to the same KI needs: say exactly why part of a document cannot be grounded, and keep the grounding states distinct.

## Limits

- One synthetic showcase with no NULLs.
- The Unity web UI was walked once in one browser, so its action counts come from a single run.
- The derived ontology was a dry run only.
- The keyed projection is a labelled reconstruction from the generator spec.
- No timings were measured.

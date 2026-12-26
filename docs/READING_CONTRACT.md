# Reading contract v1 (specification)

**Status: backend implemented 2026-12-07** (`adapters/reading/`; roadmap item 15, step 2), with the choices listed in §8; the reading level in the Source workspace 2026-12-08 (step 3, §9). Written 2026-12-07 from the decisions of 2026-12-07 in [DECISIONS.md](DECISIONS.md), the [ontology draft](ONTOLOGY_FOUNDATION.md), the [format test](format-test/README.md) and the [evaluation walkthrough](EVALUATION_WALKTHROUGH.md). It replaced the `/world/*` contract and `adapters/world/server.py`, removed 2026-12-08; [API_CONTRACT.md](../API_CONTRACT.md) points here. Where this page and a decision disagree, the decision wins and this page is corrected.

A **reading** says what a store's tables mean: the things it is about, how they relate, and how each is made from rows. KI evaluates a reading over a Source capture and serves the result read-only, so a person can open the store through those things and trace each back to the rows that back it. The reading is never trusted for what the rows contain: every thing and link is backed by recorded rows in this capture, or reported as unresolved or unknown.

Terms: a **capture** is Source's private, frozen copy of the database (generation, session, digest; see the Source contract). A **thing** is a concept and its identifier values. A **link** is a relationship and a tuple of roles. A **backing** is a recorded row that a thing or link was read from.

## 1. Readings

### 1.1 Format

A reading is two [Apache Ossie](https://github.com/apache/ossie) documents, spec `0.3.0.dev0` or a compatible later version:

- an **ontology** (concepts, relationships with roles and verbalisations, `identify_by`, annotations), in either spelling Ossie has used for its list and names (`ontology`/`concept`, or `concepts`/`name` since), and
- a **mapping** (concept mappings: object mappings and link-mapping trees) whose `semantic_model_ref` names the store's semantic model.

The **semantic model** is KI's: written from the capture (tables, primary keys, declared unique keys, declared foreign keys), as [format-test/semantic_model_from_sqlite.py](format-test/semantic_model_from_sqlite.py) does. A reading may supply its own; it is then compared with KI's, and any table, field or key it names that the capture does not have is a load error. Descriptions and `ai_context` in a supplied semantic model are shown as the reading's.

Other formats (LinkML, Palantir, dbt, an Auto Ontology export, CTM's own declaration) are converted to Ossie before KI sees them; the converter's name and version become part of the origin.

### 1.2 Supplying readings

Readings are given at startup (`ki open STORE --reading PATH`, or `adapters/source/server.py --reading PATH`, once per reading). `PATH` is a mapping document, or a directory holding exactly one `*.mapping.{json,yaml,yml}`; the ontology and any semantic model are found through the mapping's `ontology_ref` and `semantic_model_ref`, beside it. **An ontology may come without a mapping** (2026-12-22): `PATH` is then the ontology document, or a directory with one `*.ontology.*` and no mapping. All of it is definitions, each `not_mapped`. Ossie files with no database at all are not readings: `ki open FILES` shows them as written ([OSSIE_DOCUMENTS.md](OSSIE_DOCUMENTS.md)). JSON is always read; YAML needs PyYAML, which the installed application does not depend on. No endpoint accepts a reading, a path or SQL, as with Source. A session may hold several readings over one capture.

### 1.3 Identity and origin

- `reading_id`: `rd1:` SHA-256 of framed `[ki.reading.v1, source_namespace, reading_digest]`.
- `reading_digest`: SHA-256 of the canonical JSON of the ontology and the mapping (keys sorted, YAML comments dropped), and of the supplied semantic model if any.
- `origin`: from the ontology's `ki:origin` annotation, `{kind, note}` with `kind` one of `producer`, `reader`, `extraction`, `agent`, `converted`, or `unstated` when absent. A converted reading adds `{converter, converter_version, from_format}`. Origin is shown, never ranked, and never establishes authorship or endorsement.

### 1.4 Acceptance

A reading is checked once, at load, and is **accepted** or **rejected** with diagnostics. Rejection never yields a partial reading. Checks, beyond Ossie's own validator:

1. Ossie schema and reference checks (fields, relationships, roles, concepts) across the three documents.
2. **Role types:** the concept of every mapped object is the role's concept or a subtype of it. (Ossie's validator does not check this.)
3. **Supported expressions:** `DATASET.FIELD`, optionally `WHERE ( condition )` where the condition is a conjunction of comparisons (`==`, `<>`, `<`, `<=`, `>`, `>=`) between fields of the same dataset and literals, and `IS NULL` / `IS NOT NULL`. Fields inside conditions are checked. All expressions of one object mapping, and of one path through a link-mapping tree, read one dataset.
4. **Identifiers:** a concept's `identify_by`, followed to its columns through the mapping, is exactly a declared key of the dataset's table: its primary key, or a declared UNIQUE constraint. An entity type with no `identify_by`, of its own or through a subtype, cannot be mapped; unmapped, it is a definition like any other. (Until 2026-12-22 it had the whole reading refused, and with it every ontology converted from OWL that declares no keys. No producer export we have declares them all.)
5. **Annotations** in the `ki:` namespace (§1.5) name relationships and roles that exist.

Elements outside the evaluated subset are **accepted as definitions** and never evaluated: `derived_by`, `requires`, metrics, computed fields (any expression that is not a field reference), and `nonportable_dialects`-only expressions that are not plain column references. Each is served with `evaluation: "definition_only"`.

### 1.5 KI annotations

Carried as Ossie `annotations`; Ossie does not interpret them.

| Annotation | On | Meaning |
| --- | --- | --- |
| `ki:origin` | ontology | Origin (§1.3). |
| `ki:label` | entity concept | The relationship whose value labels a thing. Without it, a thing is labelled by its identifier values. |
| `ki:part_of` | entity concept | The mandatory ManyToOne relationship to the owner of which this thing is a part. |
| `ki:ordered_list` | entity concept | `{owner, position}`: this concept is item `position` of the owner's list; both are identifying relationships. |
| `ki:text_selector` | entity concept | `{field, text, start, end, unit, end_exclusive}`: the thing selects `[start, end)` of the text of `field`. `unit` is `unicode_code_point` in v1. |

## 2. Evaluation

Rules 1–8 of “How a reading is evaluated over a capture” (DECISIONS.md), as obligations of a conforming backend.

**Things.** For each object mapping, every row of its dataset that passes its conditions yields a thing: the concept and the identifier values read from that row. A thing is created only if its table's key named in §1.4 is **verified** in this capture: the primary key's identity, or the declared unique key's (`unique_identity`, verified by Source on first use like the primary key). Things are not created for a key in any other state; the reason is Source's verdict (`no_declared_key`, `budget_exceeded`, `invalid`, …).

**Links.** For each path through a link-mapping tree that names a relationship, every row that passes all conditions on the path yields a role tuple. A tuple with a null role yields no link (a null reference is a recorded absence, shown at the Source level).

**Link identity.** A link of a `ManyToOne` or `OneToOne` relationship is identified by all roles but the last; the last is its value. Any other link is identified by its whole tuple. Relationships are sets: rows yielding the same identity yield one link with several backings, served with `recorded_times`.

**Backing.** Every thing and link carries its backings: `{table, record_id, key, columns}`, where `record_id` is the Source `sr1:` handle of the row (handed out by this answer, as Source does), `key` the row's verified key cells, and `columns` the columns read. The same backing under two readings means one recorded fact read two ways; names stay per reading.

**Resolution.** Each entity role of a link is `resolved` (a thing with that identity exists in this capture under this reading), `unresolved` (none exists; the recorded identifier values are served) or `unknown` (the target concept's table is not verified, or a budget ran out before it could be checked). An unresolved or unknown link is served, never dropped, never matched by label.

**Facets.** A link whose relationship is ManyToOne or OneToOne, whose first role is the thing, and whose backing row is a backing of that thing, is a **facet** of the thing: served inside the thing, not as a separate link (key shape 1).

**Direction.** A link is `recorded_on` the role whose thing shares its backing row (`0` for a facet or a list item's target), or `null` when the backing row backs no role's thing (a connection table). From a thing, links recorded on its role are **outgoing**: what its row records. All others are **incoming**: a count over this capture.

**Meaning.** Evaluation yields only things and links backed by rows. It never derives links (`derived_by`, transitive closure, inverse or symmetric copies), never computes values (metrics, computed fields) and never checks `requires` against rows. Annotations select, group and order recorded results only.

**Generations.** Every result belongs to one `reading_id` and one Source context. A new capture is evaluated afresh. Things and links are matched across captures only by identity (thing IDs below are stable across captures of one namespace under one reading); handles and backings are never carried over.

**Budgets.** Evaluation of one answer runs under Source's per-operation budgets (5 s, 10 million VM steps). Counts follow Source's incoming-count states: `exact` (zero is an observed absence in this capture under this reading), `unavailable` with a reason, `not_checked`. Never a silent zero.

### 2.1 Text selection

For a thing whose concept has `ki:text_selector`: resolve the `field` link to its thing, read the `text` value from the field's backing row, and check that the field resolves, that the value is complete (not refused by Source's TEXT limit), and that `0 ≤ start ≤ end ≤ length in code points`. If so, serve `available` with the code-point bounds and the UTF-16 offsets of the same positions. Otherwise serve `unavailable` with a reason (`field_unresolved`, `value_unavailable`, `out_of_range`, `start_after_end`) and the recorded offsets. Never search the text for matching words.

## 3. Endpoints

Served by the Source service, beside `/source/v1/*`. Every read requires the Source context's `session` and `generation` and a `reading` (a `reading_id` from `/reading/v1/readings`). Responses are `{context: ReadingContext, data}`; errors are `{error, detail?}` with Source's status codes. Collections take `limit` 1–100 (default 50) and `offset`, and report `has_more` and `next_offset`. All are `GET`.

| Endpoint | Parameters | `data` |
| --- | --- | --- |
| `/reading/v1/readings` | — | Every reading of the session: `reading_id`, `name`, `description`, `origin`, `reading_digest`, `state` (`accepted` or `rejected`), `diagnostics[]`. Needs no `reading`. |
| `/reading/v1/catalogue` | `limit`, `offset` | Concepts and relationships (§4.2) with their evaluation state, the identity state of their tables and, for concepts, a count. |
| `/reading/v1/things` | `concept`; optional `identifier` (typed values, as Source's `mode=primary_key`); `limit`, `offset` | A window of things of the concept, ordered by identifier values, each with its facets. With `identifier`, the one matching thing or none. Subtypes are included. |
| `/reading/v1/thing` | `id` | One thing: identifier, label, facets, part-of owner, list position, backings, and per relationship it plays a role in, the count of its outgoing and incoming links. |
| `/reading/v1/links` | `thing`, `relationship`, `role` (the role the thing plays); `limit`, `offset` | The links of that relationship in which the thing plays that role, each with its other roles, resolution, `recorded_on`, backings and `recorded_times`; plus the count and its state. |
| `/reading/v1/selection` | `thing` | The text selection of a thing whose concept has `ki:text_selector` (§2.1). |
| `/reading/v1/backed` | `record` (a Source `sr1:` handle) | Everything this row backs under the reading: things and links, with the columns each reads. The bridge from the Source level. |

Thing IDs are handed out like Source handles: `/thing` and `/links` accept a thing ID this session has handed out, and `/things?identifier=` finds a thing by its values.

## 4. Shapes

Exact value encoding follows Source (“Exact values and identities”): a scalar is a Source cell (`storage_class`, `exact`, …); INTEGER as decimal strings, REAL as binary64 hex, TEXT exact.

### 4.1 Context

`ReadingContext`: the Source context fields (`session`, `source_namespace`, `generation`, `capture_digest`, …) plus `reading_id`, `reading_digest`, `name`, `origin`, `ossie_version`.

### 4.2 Catalogue

- **Concept**: `concept`, `type` (`EntityType`, `ValueType`), `extends[]`, `subtypes[]`, `description`, `iri`, `ki` (its KI annotations), `identifier` (`{relationships[], table, columns[], key_kind: primary|unique}` or null), `identity` (the table's Source state, or `unavailable` with reason), `count` (state and value), `evaluation` (`evaluated` or `definition_only`).
- **Relationship**: `id` (`Concept.name`), `roles[]` (`{concept, name}`; the first is the declaring concept), `multiplicity` or null, `link_identity` (`prefix` or `tuple`), `verbalizations[]` (exactly as written; KI generates none), `description`, `iri`, `evaluation`, `definition` (the `derived_by` or `requires` text when `definition_only`).

### 4.3 Thing

`id` (`rt1:` SHA-256 of framed `[ki.reading.thing.v1, source_namespace, reading_digest, concept, ordered typed identifier values]`; no capture digest, so stable across captures), `concept`, `identifier[]` (`{relationship, value}`; a nested entity identifier as a thing reference), `label` (cell or null, with `label_source: declared|identifier`), `facets[]` (`{relationship, value}`, value a cell or a thing reference with resolution), `part_of` (thing reference or null), `list` (`{owner, position}` or null), `backings[]`.

A **thing reference** is `{id, concept, identifier[], label, resolution}`; for `unresolved` and `unknown`, `id` is null and `identifier` holds the recorded values.

### 4.4 Link

`id` (`rl1:` SHA-256 of framed `[ki.reading.link.v1, source_namespace, reading_digest, relationship, identity roles]`), `relationship`, `roles[]` (`{role, concept, value}`, value a cell or thing reference), `recorded_on` (role index or null), `recorded_times`, `backings[]`.

### 4.5 Backing

`{table, record_id, key[], columns[]}`; `record_id` is null with Source's reason when the row has no handle (identity budget), in which case `key` still holds the cells.

## 5. What carries over from World, and what does not

Carried over: an evaluation over Source's captured bytes, never a second acquisition; reading attribution with a digest; “a count of zero in this reading”; one identity per occurrence; grounding per value; disclosure of incomplete previews.

Not carried over: World's bare referents, every value on an assertion, revision/BASE/stale and the other generic adapter compatibility values, governance, demands, obligations, warrants and candidate collections. No producer of `/world/*` was known, so World was removed without a deprecation step (2026-12-08).

## 6. Not in v1

- Comparing two captures under one reading (identities allow it later).
- Evaluating `derived_by`, metrics or computed expressions, and checking `requires` against rows.
- Several dataset expressions in one mapping path (joins inside a mapping).
- Text selectors in units other than code points; quote selectors.
- Readings supplied or edited over HTTP.
- Keyless tables (key shape 5): readable at the Source level only.

## 7. Conformance

All seven items pass (`python3 -m unittest adapters.reading.test_reading -v`): 1 and 4–7 over Chinook in CI; 2 and 3 locally, with `KI_CTM_STORE` set to the CTM store.


A backend conforms when, over the test readings in [format-test/](format-test/) and the stores named there:

1. **Chinook:** 275 artists, 347 albums, 3,503 tracks, 18 playlists, 412 invoices, 2,240 invoice lines, 8 employees; 8,715 `Playlist.includes` links; 2,525 `Track.composer_text` facets (978 null composers yield none); 7 `Employee.reports_to` links; 0 unresolved.
2. **CTM** (`local-runs/ctm-current`, captured 2026-12-01), with [ctm.mapping.pk.yaml](format-test/ctm/ossie/ctm.mapping.pk.yaml): 384 sources, 1,074 interpretations, 4,199 judgments, 12,006 findings, 15,973 citations (1,453 span, 2,615 source, 4,995 finding, 2,587 interpretation, 3,306 clause, 1,017 fact), 7,037 spans, 1,916 source fields; 0 unresolved; `Record` is identified by `records.id`, a declared unique key (Source verified it over 5,657 rows on 2026-12-07). With [ctm.mapping.yaml](format-test/ctm/ossie/ctm.mapping.yaml), which selects the kinds by `records.kind` from `records` and identifies them by `records.id`, the same counts must hold.
3. **The walk:** finding `…inclusion#inc.0` has 2 citations; citation 0 cites span `note:trec-2022-1@trec2022#s0` (outgoing, recorded on the citation); the span's field resolves to (`note:trec-2022-1@trec2022`, `text`); selection `available`, [0, 62) code points and UTF-16; the span has 399 incoming citations, exact.
4. **Two readings:** `Album.listed_under` and reading B's `Album.credited_to` for album 1 share one backing; `/backed` for that `Album` row lists both, each under its own reading.
5. **Unresolved:** an invoice line with `TrackId` 999999 is a thing; its `lists_track` link is served `unresolved` with the recorded value.
6. **Refreshed capture:** after the walkthrough's four changes, track 1 has the same thing ID in both captures and its `on_album` facet has a new value.
7. **Rejection:** a mapping that puts a `Pair` into a role played by `Judgment` is rejected (§1.4, 2); a reading whose identifier is not a declared key is rejected (§1.4, 4).

## 8. Choices made in implementation (2026-12-07)

Where the specification above was silent or loose, the backend chose as follows (recorded in DECISIONS.md, “Reading backend”).

- **One identity across a concept and its supertypes.** A thing's identity is its *root* (the topmost concept, itself or a supertype, that declares `identify_by`) and the identifier values; thing IDs hash the root. A `records` row read as `Record` and as `Source` is one thing with `concepts: ["Record", "Source"]` and `concept` the most specific of them. `/things?concept=` includes subtypes without counting a thing twice.
- **Identifying relationships are links.** Each thing's identifier yields links of its identifying relationships (`Citation.holder`, `Record.id`), read from the same row, so a finding's citations are its incoming `Citation.holder` links. They are not repeated as facets: the identifier shows them.
- **Values match typed and byte-exact**, as Source matches keys: integer `5` and text `'5'` are different identities, and text compares by its bytes, never by a column's collation or affinity.
- **Things in a window carry their facets and references resolved**, each reference with `resolution` and, when not resolved, `reason`: `no_thing`, `other_concept` (a thing with that identity exists but not as the role's concept) or `identity_not_verified`.
- **Catalogue additions:** a relationship's `sources` (for each: `table`, `columns`, `roles[]` with the `concept` that stands in it there, which may be narrower than the declared one, and its `columns`, and its own `count`), `count` (its links) and `unresolved` (links with a role that does not resolve), with Source's count states; `evaluation` is also `not_mapped` (in the ontology, no mapping) or `not_applicable` (a value type). `/things` adds `identity` (the key state of each source table) and `incomplete` (a source table's key is not verified, so some things may be missing).
- **Links are grouped per mapping path.** Rows of one link-mapping path that yield the same tuple are one link (`recorded_times`, at most 20 backings listed); the same tuple from two different paths is listed twice. No test reading has that case.
- **Direction is per row.** A link recorded on a connection table's row (`Playlist.includes` from `PlaylistTrack`) is recorded on no role, so it is incoming for both ends, as §2 says. The presentation may want to call these something other than incoming.
- **Budgets.** Each answer runs under one request cap of Source's per-operation budget (5 s, 10 million VM steps); every count is cut to what is left and is `unavailable` or `not_checked` when it runs out. Keys are verified before the cap, each in its own window, on first use.
- **Out of the evaluated subset, not yet served as definitions:** concept `requires` are served on the catalogue entry as written; metrics and computed fields of a supplied semantic model are ignored (a field whose expression is not one of the table's columns is skipped).

## 9. The reading level in the Source workspace (2026-12-08)

Roadmap item 15, step 3 (`src/source/SourceReading.tsx`, `src/api/reading.ts`). Recorded in DECISIONS.md, "Reading level".

- **A level switch, not a second page.** When `ki open` was given readings, the tables dock shows a switch: `tables` and the reading's name (each reading's name when there are several). Nothing else in the workspace changes; with no readings there is no switch.
- **The dock at the reading level** lists the reading's kinds of thing (entity concepts it evaluates) with their exact counts, supertypes and whether every source table's key is verified, then one kind's things in pages of 50. Concepts named by the reading but read from no table are listed by name only. A rejected reading shows its diagnostics and nothing read through it.
- **A thing opens in the Reader**, as a record does, with the same Back history. The Reader shows, in order: the text it selects (an excerpt with the selection marked, sliced in UTF-16 from the backing record's exact text); its identifier; what its own row records, as the reading's own verbalisations filled with the recorded values; its list position; how it relates (every role it plays, with the total and, when both are non-zero, how many are on its own row and how many elsewhere; expandable into pages of 20 links, each a sentence with its row); the rows it is read from; and a disclosure with the reading's name, origin and digest.
- **Sentences are the reading's own.** A facet or link is said with the verbalisation that starts from the thing's role (or the first that parses); `this` stands for the thing. With no usable verbalisation, the relationship's name is shown, never a sentence made up. References that resolve lead to their thing; unresolved and unknown ones show the recorded value marked "not found" or "not checked".
- **No "incoming" in the presentation.** A role's links are counted together; direction appears only as "on its own row" and "elsewhere", so a connection table's row (`PlaylistTrack`) is simply elsewhere for both ends. This settles the question left open by §8.
- **Rows and things lead to each other.** A backing row opens at the Source level as the record itself; the record's Reader then says what the row is in the reading ("This row is Album 1"), from `/backed`.
- **Readings are asked for after the workspace's first Source reads answer.** The service refuses requests beyond its 8 concurrent slots (`source_server_busy`) rather than queueing them, and a page load already fills several; a record link opened at startup was refused when the readings request joined them.
- **A thing on the canvas is its rows.** Its Reader offers "show on canvas": every row it is read from with a verified identity is placed, as records, in one update; "remove" takes those marks off. A reading adds no marks of its own (roadmap item 9).
- **Not yet:** searching things, and choosing a thing's label column (labels are the reading's `ki:label` or the identifier values).

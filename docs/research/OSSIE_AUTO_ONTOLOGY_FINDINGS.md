# Ossie and NVIDIA Auto-Ontology: research findings (2026-12-21)

Research branch `research/ossie-auto-ontology` ([brief](../../AGENTS.md)). This is a scrubbed summary: the controlled fixture, its schema, the exports and the per-task evidence are kept in a private run record outside the repository. Nothing here is implemented; the roadmap delta at the end is for the owner's review.

## What ran

- NVIDIA Auto-Ontology at `80e2cd11` via its own Docker Compose (local override: loopback ports, renamed containers, pgAdmin off), with NVIDIA-family models through OpenRouter (chat `nvidia/nemotron-3.5-lightning`, embeddings `nvidia/nemotron-3.5-embed-1b` at 2048 dimensions, rerank `nvidia/nemotron-3.5-rerank-8b`). The upstream clients were probed first: chat and structured output, embeddings with NVIDIA's `extra_body` (`input_type` honoured) and the `/rerank` schema all worked without a shim.
- Source: a small synthetic SQLite fixture mounted read-only in the backend and ingestion containers. Ingestion, then semantic compilation, completed successfully. One term fell back to a placeholder after the model returned no structured result three times. The whole run cost under $0.10.
- Exports: native, Ossie core, and Ossie with ontology and mapping (`POST /api/model/export`); also the official offline converter (`apache/ossie-converters` `fb84844`, Ossie submodule `7a4b084`, spec `0.3.0.dev0`), validated with the pinned validator.
- KI: the archive's deterministic model compared with `semantic_model_from_sqlite.py` output (same tables, keys, foreign-key pairs and directions). Every reading was loaded with KI's real loader and evaluator, and the six prescribed inspection tasks were walked through the Source level, the API and the hidden reading level in the workspace.

## Findings

### Interoperability is broken by an unversioned spec change

Ossie #850 (2026-12-11) renamed the ontology document's `ontology` list to `concepts` and each concept's `concept` to `name`. The version string stayed `0.3.0.dev0`. As of the run:

| | Shape read or written | Pinned validator |
| --- | --- | --- |
| KI reading loader (`adapters/reading/reading.py`) | pre-#850 only | — |
| Auto-Ontology in-app export (pins converter `ba8c7b8`, 2026-12-03) | pre-#850 | fails |
| Offline converter `fb84844` | post-#850 | passes |

So the export that KI can parse is the one the validator rejects, and vice versa. KI's message ("a list of concepts is required") does not say which shape it expected.

### KI rejects valid Ossie that a real producer writes

All of the following pass Ossie's validator. KI rejects the whole reading at load; each is local to the loader.

1. Entity object mappings written in the shorthand `{expression: dataset.field}` for a concept identified by one relationship (KI requires `referent_mappings`).
2. Fields whose only expression is a `nonportable_dialects` entry, even when that entry is a bare column in `ANSI_SQL`. The reading contract already promises `definition_only` for non-column dialect expressions, but KI does not read these at all.
3. `primary_key` naming *fields* whose expression is a differently named column; KI compares the names to columns.
4. A dataset `source` written as a catalog-qualified string (`<database>.main.<table>`). KI accepts the structured `{kind: table, identifier: [main, <table>]}` form.
5. One unsupported filter expression (a boolean literal `TRUE`) in one link mapping rejects every other concept and relationship of the reading.

### The Auto-Ontology → Ossie path loses or invents what KI needs to show

- Every declared foreign key, its direction and its composite column pairs survived. Distinct foreign keys between the same two tables survived as distinct relationships; `joins` was empty, so the converter's one-join-per-table-pair limit did not apply in this run.
- **Declared UNIQUE keys were all dropped**, which matches the converter's documented limitation.
- **Producer-inferred relationships became plain Ossie relationships.** Natively, every semantic foreign key records `method` (`declared` or `meaning_judged`), containment, vector distance, rationale and whether it is used in join paths. After conversion, two inferred edges looked exactly like declared foreign keys, and their provenance remained only inside the opaque `NVIDIA_AUTO_ONTOLOGY` extension. On the small fixture, one inferred edge contradicted a recorded NULL reference; the other agreed with the true relationship by coincidence, so no check of results alone could reveal it.
- **The converter's identity rule can produce wrong identities.** When a primary-key column is also part of a composite foreign key, the concept is identified *through that link*, which led to wrong identities. One concept was identified by its current version, and another by its last run, which is NULL on some rows. Links into such concepts are then declared in the ontology but left without a mapping. KI's identifier check (reading contract §1.4, rule 4) **correctly rejected both**, the one place where KI's own checks caught a real representation defect.
- Datasets and fields are renamed into snake-case display names chosen by the model. Verbalisations are mechanical, and no origin is stated.

### What the inspection tasks showed

- **The Source level answered all six tasks** with keys, directions, composite pairs and an explicit `null_reference` state.
- **The readings added names and grouping but never a fact the rows lacked.** Where a reading could not answer a task, the cause was its representation: a property left unmapped, a value kept only as a unary "true" filter (a recorded false then looks like "not recorded"), a link without a mapping, or a wrong identity. KI reported each of these as not mapped, as none, or as a rejection; it never invented an answer.
- **Reading-level friction, seen in the real workspace:**
  - Things are labelled by opaque identifiers when no `ki:label` is given.
  - "read from" names only the identifier columns, although the API knows each facet's columns.
  - A NULL value on the thing's own row and "no link recorded" are both worded "none in this capture".
  - Two readings with the same name cannot be told apart in the level switch.
  - Comparing two observations means opening two Readers in turn.
- **Moving between levels is what worked best:** thing → backing row, then "This row is …" back to the thing. Back history across levels was not tested.

## Candidate requirements

1. Load any valid Ossie reading of the supported spec revision or revisions, and say which revision or shape was detected.
2. When part of a reading is outside what KI evaluates, say exactly which part and why, without hiding the rest. Today rejection is all-or-nothing by contract; changing that is the owner's decision.
3. Show a relationship's provenance (declared, inferred by the producer, unstated) wherever the document carries it, and never present an inferred edge as declared.
4. Distinguish in words: recorded NULL on this row, no link recorded, not mapped by this reading, unresolved.
5. Show which columns back each statement, not only the identifier.
6. Give things a usable label when the reading supplies none, and say where the label came from.
7. Tell readings apart everywhere they are listed (name, origin, digest).
8. From one row, see what each loaded reading says it is (`/reading/v1/backed` already serves this per reading).

## Proposed roadmap delta (not a rewrite; for the owner)

The agreed order stays: 10 → 11 → (8, 15) → (13–14). Proposed refinements inside items 8 and 15:

- **8 / 15, Ossie intake.** A single normalisation step in the loader: detect the pre- and post-#850 shapes, accept the object-mapping shorthand, read plain-column dialect expressions as columns, resolve key fields through their expressions, and resolve catalog-qualified sources by a stated rule. Each step is reported in the diagnostics. Pin the Ossie commit KI supports in the reading contract.
- **15, reading contract §1.4 (owner decision).** Whether an unsupported expression rejects one mapping path (served as `unsupported`, like `definition_only`) or the whole reading.
- **15, reading level UI (already a draft and hidden).** One shared vocabulary of states for the Source and reading Readers (requirement 4); backing columns per statement; fallback labels; reading identity in the switch.
- **Upstream, not KI.** Report to `apache/ossie-converters`: the identity rule for primary keys that overlap foreign keys; loss of provenance for inferred relationships; the in-app exporter pinned to a pre-#850 converter. Propose a portable Ossie annotation for relationship provenance.
- **Research question, not scheduled.** Comparison of readings over the same rows (requirement 8). In this run, the object-first, investigation-first and comparison-first routes all ended in the Reader on a backing row. That suggests one Reader with a "seen through" choice (tables, reading A, reading B) rather than a second route. No task needed a graph view. If views come, the evidence favours views of a selection over new kinds of canvas item, which would keep item 9's "a node is a recorded row".

Out of scope, as the brief says: coverage or completeness scoring, repairing the NVIDIA ontology, generation, general database browsing and agent evaluations.

## Limits

One small synthetic fixture, one compilation, one model family; on data this small, inference from coinciding values is likely more common than on real data. No timings were measured; action counts come from a single walk. The reading level was reached with its local flag on.

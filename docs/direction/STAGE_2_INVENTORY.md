# Stage 2: what Ossie makes available

Draft, 2026-12-21. Read from the Ossie specification at [`apache/ossie@ac32edb`](https://github.com/apache/ossie/tree/ac32edb) (2026-12-21; `0.3.0.dev0`, after #850 and #704): `core-spec/spec.md`, `ontology/ontology.md`, `docs/spec_changes.md`. Part of the [direction record](README.md).

The question for this stage: **what can a person explore, given Ossie documents and the data they describe?** No decisions about presentation are made here. Section 7 lists what the inventory implies for stage 3.

Every construct below is classed as one of two kinds:

- a **definition**: something a document says, which exists without any data;
- an **instance**: something that exists only when data is read.

For each, the inventory records what it carries, how its instances arise, what KI can check against the data, and what Ossie cannot say.

## 1. Documents

Three kinds, each one JSON or YAML document, recognised by their root keys:

| Document | Says | Refers to |
| --- | --- | --- |
| Semantic model | Datasets bound to tables, their fields, keys, joins and metrics | Tables, by `source` |
| Ontology | Concepts, relationships with roles, rules | Nothing (IRIs optionally point to external vocabularies) |
| Mapping | How fields populate concepts and relationships | One ontology and one semantic model, by `name` (and optionally `iri`) |

- One semantic model per document. There is no bundle format and no reference from one model to another.
- A semantic model and an ontology are related by at most one mapping (#823). Several semantic models can map into one ontology through separate mappings, and one model can map into several ontologies.
- Embedded mappings (`ontology_mappings` inside an ontology) are deprecated but still valid.

**So an input is a small graph of documents**, not one file: models and ontologies as nodes, mappings as the edges between them. Anything from a lone semantic model to several models grounding several ontologies is valid.

## 2. Semantic model (Ossie layer 1)

| Construct | Carries | Kind | Instances arise from | KI can check against data |
| --- | --- | --- | --- | --- |
| Model | `name`, `description`, `ai_context` | Definition | — | — |
| Dataset | `name`; `source` (a string whose meaning is consumer-specific, or `{kind: table, identifier: [...]}`); optional `primary_key` and `unique_keys` (naming fields); `description`; `ai_context`; `fields`; `metrics` | Definition | The rows of its source | The source exists; a declared key holds (Source's verification) |
| Field | `name`; `expression` (portable `sql` over source columns, or opaque `nonportable_dialects`); `datatype`; `display_name`; `label`; `description`; `dimension.is_time`; `extended_metadata` | Definition | A value in each row | A plain column reference traces to one column; a computed expression does not |
| Relationship (a join) | `name`; `from`, `to`; `from_columns`, `to_columns` (fields, equal in number and order); `cardinality` (`ManyToOne` default, `OneToMany`, `OneToOne`) | Definition | Pairs of rows whose fields are equal | Whether the database declares it as a foreign key; whether each value resolves; NULLs |
| Metric (dataset- or model-scoped) | `name`; aggregate `expression`; `datatype`; `description`; `extended_metadata` | Definition | A computed aggregate | Not evaluated (decision of 2026-12-07) |
| `ai_context`, `extended_metadata`, `nonportable_extensions` | Descriptive and vendor data | Definition | — | — |

Points that matter later:

- **Names resolve like SQL views (#486).** Field expressions read source columns; keys, joins and metrics name fields. A key is found in the data only by following each field to its expression.
- **A join is not a constraint.** Cardinality "is informational and does not imply referential integrity". Many-to-many is unsupported, so a join table appears as a dataset with two joins.
- **The model says nothing portable about where a join came from.** There is no place to say whether it was declared in the database or inferred by a producer; only vendor extensions could carry it.
- **Keys are optional.** A dataset without `primary_key` is valid, so keyless tables can be described, but their rows have no identity.

## 3. Ontology (Ossie layer 4)

| Construct | Carries | Kind | Instances arise from |
| --- | --- | --- | --- |
| Ontology | `name`, `description`, `ai_context`, `requires`, `prefixes`, `annotations` | Definition | — |
| Concept | `name`; `type` (`EntityType` or `ValueType`); `extends` (one or more supertypes); `identify_by`; `derived_by`; `requires`; `iri`; `annotations`; the relationships it plays the first role in | Definition | Entity objects, or values of a value type: through a mapping, or by derivation |
| Built-in concepts | `Any`, `Boolean`, `Date`, `DateTime`, `Decimal`, `Float`, `Integer`, `String` | Definition | — |
| Relationship | `name` (identified as `Concept.name`); additional `roles` (zero or more; the first role is the containing concept); `multiplicity` (`ManyToOne`: the last role is determined by the others; `OneToOne`: binary only); `verbalizes` (required, one or more sentence patterns); `derived_by`; `requires`; `iri`; `annotations` | Definition | Links (tuples of role players): through a mapping, or by derivation |
| Role | `concept` (its player); `name` (required where the player alone is ambiguous); `annotations` | Definition | A position in each link |

What the ontology's shape allows, all of it valid:

- **Every attribute is a relationship to a value type.** "Track is named String" is a binary relationship, exactly like "Track is on Album".
- **Identity goes through relationships.** An entity object cannot be referenced directly. `identify_by` names one or more binary relationships (a compound identifier is several), so objects are referenced by values.
- **Arity varies:** unary (a flag: "Person files married filing joint"), binary, or n-ary ("Person purchased Vehicle on Date").
- **A concept can play several roles in one relationship**, told apart by role names ("Store ships to Store:destination").
- **Multiple supertypes.**
- **Derived concepts and relationships** have a population defined by rules (`derived_by`), not by data.
- **Relationships have set semantics, and links contain no NULLs.** A NULL in the data is the absence of a link, not a link to nothing.
- **Verbalisations** give each relationship sentences in the model's own words, possibly one per direction.
- **IRIs** let several ontologies state that they mean the same external concept. They don't prove that the concepts agree.

**Worked case: KI's Chinook reading** (`docs/format-test/chinook/ossie`, still in the pre-#850 shape). It has 7 entity types, 7 value types and 23 relationships. **17 of the 23 relate a concept to a value type**: 7 of those are identifiers and 10 are attributes. Only 6 relate one entity type to another. Drawn naively, most of the ontology's "relationships" would be attributes.

## 4. Mapping (the bridge)

| Construct | Carries |
| --- | --- |
| Mapping document | `name`, `ontology_ref`, `semantic_model_ref`, `concept_mappings` |
| Concept mapping | `concept`; `object_mappings` and/or `link_mappings` |
| Object mapping | An `expression` over fields (value types, or entity types with a simple identifier), or nested `referent_mappings` that build an object from its identifying relationships (compound identifiers) |
| Link mapping | A tree: each node maps one more role (`object_mapping`) and may name the `relationship` whose links end at that depth. Depth equals arity, so one tree populates a unary relationship, a binary one and two ternary ones sharing their first roles. |

Mapping expressions are SQL over `DATASET.FIELD`. A plain field reference, optionally filtered, lets each object and link trace to the rows that back it (KI's evaluator supports exactly this subset). Any other expression can only be shown as a definition.

The mapping has **two faces**:

- **At the definition level**, it says which datasets and fields ground which concepts and relationships. This can be shown with no data at all.
- **At the instance level**, together with the data, it says which rows back which objects and links.

**The chain from a concept to the data has four steps:**

> concept → mapping expression → field → field expression → source column → `source` table

Each step can break:
- a mapping expression that is not a plain field reference;
- a field defined only in a non-portable dialect;
- a key that names a field whose column has a different name;
- a `source` string whose meaning is consumer-specific.

Three of the five rejections in the NVIDIA run sat in this chain.

## 5. What KI supplies that Ossie does not

| Need | Why Ossie cannot provide it |
| --- | --- |
| The records | Ossie describes data; it contains none. Needs read-only data access (the data plane, stage 4). |
| Verified identity | Keys are declared, not proven; producers such as Auto-Ontology mark uniqueness from sampled rows. |
| Whether a join is real | Joins are informational. Only the database says whether a foreign key is declared and whether a value resolves or is NULL. |
| Counts and incoming references | Properties of this data, not of the model. |
| Origin and provenance | No portable place in the semantic model; only `annotations` in the ontology (`ki:origin` today). |
| A consistent view while exploring | Today's SQLite capture; an open question for other databases. |

## 6. The grid

| Layer | Definitions (exist without data) | Instances (exist only with data) | Instances arise from | KI verifies |
| --- | --- | --- | --- | --- |
| Semantic model | Datasets, fields, keys, joins, metrics | Rows; values; pairs of joined rows | The source tables | Keys hold; joins resolve; NULLs; whether a join is a declared constraint |
| Ontology | Concepts, supertypes, relationships with roles, verbalisations, rules, IRIs | Things (a concept plus identifier values); values; links | A mapping over data (derivation is not evaluated) | Through the mapping only |
| Mapping | Which fields ground which concepts and relationships | Which rows back which things and links | Evaluation over the data | Identifier maps to a verified key; values resolve |

Today's KI covers one row of this grid. The schema view shows definitions (tables) and the record canvas shows instances (rows), on two separate canvases.

## 7. What this implies for stage 3 (observations, not decisions)

1. **Definitions exist without data; instances never do.** An ontology with no mapping is purely definitions. A semantic model without data access is too. Anything that can be explored must therefore be able to stand on the definition side.
2. **There are two kinds of "relationship".** A join is a structural equality between fields; an ontology relationship is a statement of meaning with roles and sentences. They answer different questions and shouldn't be confused in any view.
3. **Most ontology relationships are attributes**, so the question of what becomes a node, an edge or a property (3b) is unavoidable at the concept level.
4. **The mapping has a definition-level face.** "Customer is grounded in `customers.segment`" can be shown before, or without, evaluating anything.
5. **An input is a graph of documents.** Several models and ontologies can coexist, so choosing which ontology to explore a model through (today's "reading") is part of the exploration, not just a load-time option.
6. **Trust has different sources at each level.** A row is backed by recorded data. A definition is backed by a document and its origin. A thing is backed by both: the concept that defines it and the rows it's read from. This is the material for generalising the "backed by a recorded row" rule in 3a.

## 8. Not yet checked

- How real exports fill these constructs: which optional fields NVIDIA, Palantir and Celonis actually populate. The NVIDIA and Unity exports are in private run folders outside the repository.
- The expression language (`core-spec/expression_language.md`) beyond what the mapping subset needs.
- Layers 2 and 3 (the query interfaces). They are assumed irrelevant to exploration; not reviewed.

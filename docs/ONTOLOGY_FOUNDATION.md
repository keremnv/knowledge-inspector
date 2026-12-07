# Entering a store through its ontology

**Goal (agreed 2026-12-07).** The ontology layer lets a person open a store through the things it is about, and trace every one of those things back to the rows that back it, under a reading whose origin is shown.

A database is shaped for storage; people talk about something else (a Chinook Track row is both a track and its listing on an album; a CTM assessment spans five tables; an organisation's “customer” lives in several systems). Most organisations hold that mapping implicitly, in people, application code and reports. Palantir makes it explicit and hides storage behind it. KI makes it explicit and keeps both levels and the bridge between them visible. Source mode is the physical level and World mode a reading; this item grows the reading until it can carry a store like CTM.

Research draft for roadmap item 8, 2026-12-01. The first question for a reader opening CTM is “where do I find what a finding cites?” Today the schema can show every reference out of the evidence table. A declared reading can explain who is citing what, then take the reader to the particular citation and its text. The person inspecting the result should be able to check each step against the same capture.

## What Palantir contributes

Foundry gives applications a shared vocabulary of object types, properties and link types. An object type describes a kind of thing in the domain. A link type gives a relationship named endpoints and a direction in which to traverse it. Action types describe operations people can perform on objects. For KI the valuable design choice is that an application can start from a domain question before the reader knows the storage schema. A declaration supplies that vocabulary. KI can inspect the result of a producer action while the producer retains responsibility for executing it. [Palantir Ontology core concepts](https://www.palantir.com/docs/foundry/ontology/core-concepts/)

| Foundry concept | Proposed reading in KI | What the reader can inspect |
| --- | --- | --- |
| Object type and object | A declared kind and a particular instance | Kind, declared key mapping and backing row when verified. Several kinds or roles may draw on one table. |
| Property | A named value with a declared source | Column, original SQLite storage class and exact value. A display label may repeat. |
| Link type and link | A named relation and a particular occurrence with participants | Role names, direction, backing occurrence and endpoint evidence. Two citations to one span can have different positions. |
| Action type | Context about how a producer created a record, when documented | Producer attribution and any recorded evidence of the act. A type definition alone says nothing about who performed a particular act. |

CTM adapted the object, link and action ideas to immutable, attributed acts. Its canonical records are JSON in `records`. CTM generates object and part tables transactionally for SQL readers. Its ontology distinguishes a source version, an interpretation and a judgment. A finding is an addressable part of a judgment. Treating every generated table as an independent domain kind would conceal that ownership. These are producer-specific meanings. KI needs an explicit mapping to present them for this store. See the CTM checkout’s `docs/ONTOLOGY.md` §§1–6, `docs/RELATED_WORK_NOTES.md` and `ctm/actions.py`.

## Existing KI contract

Start with the existing reader declaration. In Chinook, one Track row backs both a track entity and a track_on_album occurrence. Composer is a scalar role. The artist and album keys have separately declared meanings. This is already a counterexample to assigning one semantic node per physical row. Inspect the declaration’s origin, digest, type, key, label and role mappings through World reading attribution. The external declaration channel alone establishes neither authorship nor endorsement. [Chinook declaration](../examples/chinook/declaration.json) · [API contract](../API_CONTRACT.md#optional-reading-attribution)

Source supplies the capture, typed cells, verified handles and observations of declared foreign keys. It can establish that a value resolves in this generation. The label “cites” comes from a reading. A reader can inspect its backing row whether or not they accept that interpretation. Keep the reading identity alongside the capture context when opening a semantic result. The existing prepare_world_from_capture handoff can evaluate a declaration on those bytes. Session-specific reading routes still require design. [Source and World contract](../API_CONTRACT.md) · [Current inspection workflow](../README.md)

## A finding, its citation and the text it selects

On 2026-12-01 the local CTM store contained 7,037 span rows. A read-only join found evidence position 0 for finding `judgment:t22conv:R2:read:NCT00112151:inclusion#inc.0` pointing to `note:trec-2022-1@trec2022#s0`. That span selects [0, 62) in the note version’s field named `text`. The following SQL reproduces the path without copying the note into this document.

```sql
SELECT e.holder, e.position, s.ref, f.source, f.name, s.start_offset, s.end_offset
FROM evidence AS e
JOIN span AS s ON s.ref = e.span
JOIN source_field AS f ON f.source = s.source AND f.name = s.field
WHERE e.holder = 'judgment:t22conv:R2:read:NCT00112151:inclusion#inc.0'
  AND e.position = 0;
```

In a proposed catalogue the reader chooses Finding, opens its definition and follows its citations. A citation is item n of its holder's evidence list (key holder and position); it has no address of its own in CTM. CTM permits eight target kinds, with exactly one target column populated per evidence row. For the span case, follow the composite reference to the source field. Source can show the three rows and the resolved declarations. Only the producer’s span convention licenses highlighting a substring.

W3C Web Annotation distinguishes the target resource from the selector that addresses part of it. Its position selector counts Unicode code points from zero and excludes the end position. CTM adopts that convention for one field of one source version. Check the exact TEXT, field identity and bounds before highlighting. Convert code-point positions to browser string offsets on the original text before rendering. A supplementary character before the span, a combining mark inside it and a repeated phrase make good test cases. On a missing target, out-of-range end or unavailable full value, show the recorded offsets and the reason selection is unavailable. Searching for matching words could select a different occurrence. [W3C Text Position Selector](https://www.w3.org/TR/annotation-model/#text-position-selector)

## Relations: when an occurrence is a thing

Systems model a relation on one of four rungs: (1) a property pointing at something (foreign-key column, RDF triple, LinkML slot with a class range); (2) a typed link whose instances are key pairs (Palantir link types, many-to-many join tables); (3) an edge with its own identity and properties (property graphs, Fabric IQ relationships, Wikidata statements, RDF 1.2 reifiers); (4) the relation as a thing with roles, n-ary and keyed (Chen's ER relationships, UML association classes, Palantir object-backed links, LinkML `represents_relationship` with `relational_role`, Biolink associations). Everyone starts at 1 or 2 and adds 4 when occurrences matter. KI's declarations are already rung 4 (a relation names its source, `key_columns` and roles); KI must still say which rung the data stores and never invent an occurrence identity. Placement: Chinook Source and CTM single-valued links are rung 1, sql_orient `g_edges` and Cairn edges rung 3, Chinook relations rung 4. CTM `evidence` is an ordered list of its holder (key holder and position, no address in CTM's own `address` table).

Decided 2026-12-07 ([decisions](DECISIONS.md)): two things only if there are two identities, and the key's shape says what an occurrence is: (1) an entity's own key, a facet of that entity; (2) the owner's key plus a position, an ordered list of the owner; (3) exactly its endpoints, a connection identified by the pair; (4) a key of its own or data besides its endpoints, a thing; (5) no key, readable and counted but never addressed. Being a thing is separate from being drawn as a node. Direction is decided too: recorded, meant and read directions are kept apart, names come from the reading or a role-based fallback, and in a reading an arrow shows only a declared direction. Open: whether KI acts on a relation's meaning (categories, transitivity) or only shows it. This also decides part of roadmap item 9.

## First design review

1. Sketch a catalogue entry for Finding beside one for Chinook Track. Each needs a definition, the declaration supplying it, its mapping and a way to browse the backing rows. Include an unmapped table so physical browsing remains reachable.
2. Walk the citation above from its named role to the exact source field and back. At each step identify whether the Reader is showing a domain instance, a relation occurrence, a part or a physical record. Place a Source record only when its identity was verified in this capture. A keyless row can still be read.
3. Repeat with two external readings naming the same role differently, an unresolved endpoint and a refreshed capture. Retain the selected reading, disclose unresolved evidence, and require fresh grounding for new bytes. A failed or budget-limited read leaves the result unknown.
4. Compare the existing declaration format with what that walkthrough requires. It already covers named entity and relation sources, keyed occurrences and roles. Candidate extensions include owned parts, a choice of target kind per occurrence and a selector bound to a versioned field. Decide which belong in a declaration and which a producer adapter should supply before specifying an import format.

**Lead to follow (Kerem, 2026-12-07): LinkML as a format to borrow.** LinkML declares a model once and generates JSON Schema, SQL DDL, SHACL and other artefacts from it. That is the pattern `ctm/ontology.py` implements by hand (one declaration generating the record schema, tables, views and notes). Evaluate it against the support matrix (Chinook, CTM, sql_orient, a Cairn store) before extending KI's own declaration format. It is relevant to both projects: for CTM as the authoring language behind `layout.py`; for KI as the reading format, in three pieces matching a reading's two levels and bridge: schema-automator (`schemauto import-sql`) drafts the physical schema from a SQLite file, a LinkML schema states the things people talk about, and a linkml-map transformation specification (`class_derivations`, `populated_from`) states how each is made from rows, close to what the Chinook declaration already does. Unchecked: whether linkml-map can express one row backing two things, kinds selected by a column value, composite keys, relation occurrences with their own identity and text selectors; its SQL backend is experimental. First test: write the Chinook declaration and CTM's finding → evidence → span path as a linkml-map specification. [LinkML](https://linkml.io/) · [schema-automator](https://linkml.io/schema-automator/) · [linkml-map](https://linkml.io/linkml-map/)

Open decisions are who supplies and versions CTM’s machine-readable mapping, how a person selects between readings, and whether a part first opens within its owner or in its own Reader. The first review can use the catalogue and Reader alone. Canvas shape, arrangement and overlap belong to the later presentation work.

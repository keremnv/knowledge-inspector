# Test databases for the stage 3 walkthroughs

Draft, 2026-12-21. Part of the [direction record](README.md). It answers the README's open item: choose a small set of test databases. The criteria are real data, an ontology with mappings or a route to one, awkward structure, a range of sizes, and a licence that allows fixtures.

Every candidate below was fetched from its official source into a private folder outside the repository. Each was then measured there:

- **Structure:** loaded into a local Postgres 17 or opened read-only as SQLite, and counted by script. AdventureWorks and Wide World Importers (WWI) were read from Microsoft's own DDL instead.
- **Ontologies:** every one that ships in OWL was run through the official Ossie OWL converter (`apache/ossie-converters@fb84844`), then checked with the validator of `apache/ossie@ac32edb`.

Nothing was downloaded into the repository. Licence statements are a reading of the published terms, not legal advice.

## 1. Summary

| Candidate | Data | Ontology | Mapping | Size | Licence for a fixture |
| --- | --- | --- | --- | --- | --- |
| Ossie SAP Business Partner | none | Ossie | Ossie | 3 datasets, 11 concepts | Apache-2.0: yes |
| NPD benchmark | MySQL and Postgres dumps (real data) | OWL 2 QL | R2RML and Ontop OBDA | 70 tables, 257k rows, 342 classes | Apache-2.0 (repository) and NLOD (data): yes, with attribution |
| RODI | Postgres dumps per scenario | OWL per scenario | only in its NPD scenario (R2RML) | 30–38 tables, 5k–27k rows, 20–59 classes | MIT (framework); data under separate terms: unclear |
| BSBM, relational version | generated MySQL dump | RDF vocabulary, not shipped with the generator | D2RQ, not obtained | 10 tables, 58k rows at 1,000 products | Apache-2.0 (generator); output is synthetic: yes |
| Spider, `college_2` | SQLite | none | none | 11 tables, 35k rows | CC BY-SA 4.0: share-alike |
| BIRD, `codebase_community` | SQLite, plus column-description CSVs | none | none | 8 tables, 741k rows | CC BY-SA 4.0: share-alike |
| Wide World Importers | SQL Server `.bak` or `.bacpac` only | none (two Power BI `.pbix` files) | none | 52 tables in the project, rows not measured | MIT: yes, but needs SQL Server |
| AdventureWorks (OLTP) | CSVs and a T-SQL install script | none | none | 71 tables, 759k rows | MIT: yes |

**No candidate has all three of real data, an ontology and an Ossie-readable mapping.**

- NPD comes closest. Its mapping is R2RML, and no official converter reads R2RML.
- SAP is the only one with all three Ossie documents, and it has no data.

## 2. Awkward structure

The figures below are measured, except where marked:

- "FKs with NULLs" means declared foreign keys whose referencing column holds at least one NULL.
- A "join table" is a table whose composite primary key lies within its foreign-key columns.

| Candidate | Tables without PK | Composite PKs | Composite FKs | Join tables | Self-references | Table pairs with 2+ FKs | FKs with NULLs (cells) | Dangling references |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NPD (Postgres dump) | 0 | 46 | 0 | 3 | 1 | 3 | 10 (5,081) | not declared |
| RODI `conference_structured` | 0 | 7 | 0 | 5 | 0 | 4 | 7 | — |
| RODI `cmt_structured` | 0 | 19 | 0 | 16 | 1 | 2 | 8 | — |
| RODI `mondial_rel` | 2 | 23 | 14 | 15 | 1 | 3 | 15 | — |
| BSBM (generated) | 0 | 2 | no FKs declared | 2 | 1, undeclared (`parent`) | several, undeclared | not measured | — |
| Spider `college_2` | 0 | 6 | 3 | 3 | 0 | 1 | 0 | 49 of 100 sections name a time slot that does not exist (undeclared reference) |
| BIRD `codebase_community` | 0 | 0 | 0 | 0 | 1 declared, 1 undeclared | 2 | 7 (153,066) | 88 orphan rows across 6 FKs |
| WWI (from DDL) | 21 (17 are temporal history tables) | 0 | 0 | 0 | 3 | 10 | 20 nullable FKs; data not read | not measured |
| AdventureWorks (from DDL and CSVs) | 0 | 23 | 1 | 12 | 0 (the employee hierarchy is a `hierarchyid`, not an FK) | 4 | 13 (138,488) | not measured |

**Notes:**

- **RODI's variants change the schema.** `conference_nofks` has the same 30 tables and 6,270 rows as `conference_structured`, but no foreign keys at all. The `_renamed`, `_denormalized` and `_mixed` variants rename and restructure the same content.
- **BSBM declares only primary keys.**
  - Every reference is implicit: product to producer, offer to product and vendor, review to product and person, and product type to its parent.
  - Every table's `publisher` column refers to a different table depending on the row.
- **In Spider `college_2`,** `section.time_slot_id` cannot be declared as a foreign key, because `time_slot`'s primary key has four columns.
- **In BIRD `codebase_community`:**
  - `posts.AcceptedAnswerId` is an undeclared self-reference, and 1 of its 14,697 values dangles.
  - `PostTypeId` refers to no table at all.
- **Across all 166 Spider databases:**
  - the median is 4 tables and 39 rows;
  - 41 have a table without a primary key, and 80 have a composite key;
  - 7 have composite FKs, and 23 have two or more FKs between the same tables;
  - 12 have orphaned references, and 7 are empty.
  Several are known schemas: Spider includes Chinook and a Sakila variant.
- **Across BIRD's 11 dev databases:**
  - 8 have orphaned references, and 2 have tables without a primary key;
  - `european_football_2` has 31 FKs, 22 of them nullable, from one match table to the player table.

## 3. What the official converters keep

### Ontologies (OWL → Ossie)

Every ontology converted and validated. None declares `owl:hasKey`, so **no output has an `identify_by`**. Without it, a mapping cannot give their entity types an identity.

| Source | Source axioms | Output | Reported as dropped | Dropped without a report |
| --- | --- | --- | --- | --- |
| NPD `npd-v2-ql.owl` | 342 classes, 142 object and 238 data properties, 528 restriction superclasses, 33 subproperty and 4 inverse axioms, 51 disjointness axioms, 855 individuals | 342 entity types and 1 value type, 649 binary relationships (5 with a multiplicity), 37 role names, 70 `requires`; validator passes | 628 individuals, 636 individual property values, 7 of the 33 subproperty axioms, 1 self-subclass axiom; 29 names changed to avoid clashes | 26 subproperty axioms, the inverses, the disjointness axioms |
| RODI conference | 59 classes, 68 properties, 13 subproperty and 21 inverse axioms, 13 equivalences, 24 functional properties | 56 entity types and 2 value types, 82 relationships (28 with a multiplicity), 2 role names | equivalences kept as superclasses (9), unsupported restrictions, ranges and superclasses, 12 inverse-functional properties | subproperty and inverse axioms |
| RODI Mondial | 20 declared classes (41 named in subclass axioms), 71 properties, 21 inverse axioms, 6 qualified cardinalities | 50 entity types and 1 value type, 79 relationships (49 with a multiplicity), 5 role names | qualified cardinalities, 6 domains, restrictions | inverse axioms |
| RODI cmt | 30 classes, 60 properties, 20 inverse axioms, 27 disjointness axioms | 30 entity types and 3 value types, 63 relationships (21 with a multiplicity) | inverse-functional properties | inverse axioms, disjointness axioms |

- These results match the Unity run: classes, properties and labels survive, and so does some cardinality.
- Subproperty and inverse axioms are mostly lost without a warning.
- Concept counts differ from the declared classes for two reasons. The converter adds a root `Thing` when a property has no domain. Mondial also names classes in subclass axioms that it never declares.

### Mappings

- **No official converter reads R2RML, Ontop OBDA or D2RQ**, so no shipped mapping survives into Ossie.
- The mappings show what a converter would face. Of NPD's 1,177 R2RML triples maps:
  - every one is an `rr:sqlQuery` view, and none is a plain table;
  - 90 read more than one table;
  - 593 have a `WHERE`, mostly value filters (`=` or `<>`) and join conditions.
  RODI's NPD scenario has 1,188 triples maps of the same kind.
- **Ossie's mapping subset is narrower.** It is a field reference, optionally with a filter. So even a faithful converter would have to:
  - turn each view into a dataset;
  - turn each join view into a semantic-model relationship;
  - recover identities from the subject URI templates. NPD has 1,177 templates and no `owl:hasKey`.

### Other formats

- **SAP is already Ossie.** All three documents pass the validator. It fills constructs that neither the NVIDIA nor the Unity export filled:
  - a 4-field composite primary key, and a matching 4-part `identify_by`;
  - 4 filtered mapping expressions (`DATASET.FIELD WHERE (...)`) and 11 plain ones;
  - `derived_by` and `requires`;
  - a unary relationship, and 2 relationships with two verbalisations;
  - 8 value types.
  It is post-#850 in shape. It has no joins, and its `source` strings name tables that do not exist anywhere.
- **WWI's semantic model is two `.pbix` files.** The official Microsoft converter reads `model.bim`, TMDL or PBIP, not `.pbix`, so I did not try it.
- **For Spider, BIRD and AdventureWorks, the only route to Ossie is a deterministic database-to-Ossie converter** (README decision 3). Such a converter gives a semantic model and no ontology.

## 4. Recommendation

Four, chosen so that each covers what the others lack:

1. **NPD:** real data, a real ontology and a real mapping in a format Ossie cannot read yet.
   - At 70 tables and 257k rows, with 46 composite keys and nullable references, it is the most realistic case.
   - It tests an ontology without a usable mapping, and shows exactly where the route to the data ends.
   - Its licences allow a fixture, with an NLOD attribution for the data.
   - RODI's NPD scenario adds nothing beyond it.
2. **Ossie's SAP Business Partner example:** the only all-Ossie input.
   - It fills the constructs that the real exports leave empty: composite identifiers, filtered mappings, derivations, unary and multiply-verbalised relationships, and value types.
   - It has no data, so it is the definition-side test case.
   - Apache-2.0, and small.
3. **BIRD `codebase_community`:** real, messy public data for the plain-database path.
   - 741k rows, a declared and an undeclared self-reference, 153k NULL reference cells, 88 orphans, and several FKs between the same tables.
   - Column descriptions ship alongside.
   - CC BY-SA 4.0. It should be kept as a separately licensed fixture with attribution, or fetched by checksum rather than committed.
4. **AdventureWorks (OLTP):** a business-shaped schema with an unambiguous MIT licence.
   - 71 tables in 5 business schemas plus `dbo`, 23 composite keys, 12 join tables, one composite FK, 13 FKs with NULLs, and `BillOfMaterials` with two FKs to `Product`.
   - It ships as CSV and DDL, so a read-only SQLite copy can be built deterministically, with no SQL Server.
   - The data is synthetic but realistic.

**Gaps and reserves:**

- **No keyless tables.** None of the four has a table without a primary key, which is the case KI shows as "no primary key".
  - RODI Mondial has two. Its data licence is unclear, so it is downloaded and never kept in the repository. *2026-12-22: in use this way as `examples/mondial`, with a mapping written for KI.*
  - BIRD `superhero` has two, under the same terms as `codebase_community`.
  - WWI has 21, but needs SQL Server.
- **A small reserve:** Spider `college_2` (35k rows) is a good case for composite foreign keys and an undeclared, half-dangling reference.

**Not recommended:**

- **RODI's other scenarios:** they have no mappings, and their data terms are mixed.
- **BSBM:** its vocabulary and mapping were not obtainable from the original site, and it declares no foreign keys.
- **WWI:** its data needs SQL Server.

## 5. Sources

| Candidate | Source checked | Licence evidence |
| --- | --- | --- |
| SAP Business Partner | `apache/ossie@ac32edb`, `examples/` | Apache-2.0 headers in each file |
| NPD | `ontop/npd-benchmark@5b1eeb3` (v1.10.1) | Apache-2.0 `LICENSE`. The data is from the NPD FactPages, which the directorate (now Sodir) publishes under NLOD. |
| RODI | `chrpin/rodi@64ae74b` | MIT for the framework. The `LICENSE` says scenario data has separate terms; the NPD scenario ships LGPL-3.0 text. Mondial is CC BY 3.0 for its original release, and free for research and education otherwise. *2026-12-22: its page today says only that CC BY 3.0 holds, for Mondial as a whole.* |
| BSBM | the `Tpt/bsbm-tools` mirror of SourceForge `bsbmtools` v0.2, compiled from source in a network-less container | Apache-2.0 according to SourceForge. The original specification site no longer resolves. |
| Spider | the official `spider_data.zip` (Google Drive link on the Yale page) | CC BY-SA 4.0 on the project page |
| BIRD | the official `dev.zip` (dated 2024-06-29) from the link on the project page | CC BY-SA 4.0 on the project page |
| WWI, AdventureWorks | `microsoft/sql-server-samples@f0c567a`, plus the WWI release assets | MIT (`license.txt`) |

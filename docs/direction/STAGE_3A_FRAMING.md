# Stage 3a: definitions, instances and the way between them

Framing, 2026-12-21. Part of the [direction record](README.md). Builds on the [stage 2 inventory](STAGE_2_INVENTORY.md) and the [Palantir note](research/PALANTIR.md).

The **working hypothesis** (section 1) is agreed as a starting point. Points marked **decided** are recorded in [DECISIONS.md](../DECISIONS.md) under 2026-12-21. Everything marked *proposed* is not decided. Nothing here is about layout, which is stage 5.

## 1. Working hypothesis

3a began as "what can a mark be?". Palantir's split gives an answer worth building on: definitions and instances are explored in different places, and a definition appears among instances only as a way to move. KI takes that split of units and responsibilities, but inside **one workspace**, not several applications.

| Unit | What it is | Where it is explored |
| --- | --- | --- |
| **Definition** | A concept or a dataset; its properties, links, supertypes and grounding | Definition canvas; definition Reader |
| **Set** | Many instances of one definition, filtered | Table, over rows or things; *pivot* moves the whole set across a link |
| **Instance** | One row, or one thing | Instance canvas; Reader |

Also taken from Palantir:

- **Definitions are where a person starts.** Concepts if an ontology is supplied, tables if not.
- **On the instance canvas a definition is a route, never a mark:** "Album → Track (10)".
- **Selecting what is placed and retrieving what is not are separate commands**, and linking what is already placed is its own command.
- **Links are grouped by kind in the Reader**, with previews.
- **A link that has its own data may be drawn as an edge** (taken up in 3b).

Not taken: authoring, governance, actions and functions; saved multi-step analyses; application lineage.

Three questions remain, and Palantir answers them only in part. The first is the most important.

## 2. Working without curation

> Everything taken from Palantir needs a fallback that KI derives honestly when nothing has been curated, and that says where it came from.

### 2.1 Why this is structural

It is tempting to read missing names as a defect of early exports. Three checks say otherwise.

**Palantir does not solve the problem; it makes the builder solve it.** Creating an object type requires choosing a [title key](https://www.palantir.com/docs/foundry/object-link-types/create-object-type/), the property whose value names each object.

**Ossie has no standard place for that answer.** `display_name` exists on semantic-model fields and metrics, where it renames the field. Nothing in the ontology says which relationship names a thing. KI's own `ki:label` annotation does, but no real export carries annotations. The official Palantir converter's source never reads a title key, so **a carefully curated Palantir ontology also arrives in KI without one.**

**Definitions can lose their names too.** In the Unity run, converted concept names became mangled UUIDs.

So "nothing says what this is called" is the normal case, not the exception.

One correction to how we first put it: exports are not bare everywhere. **Descriptions are well filled**: 96 of NVIDIA's 106 fields and 90 of its 102 relationships, and every Unity relationship. What is missing is *which value names a thing, what matters most, and how things group*. A definition Reader has good material; an instance's label does not.

### 2.2 Can a label be derived?

Two obvious rules, tried on the published schemas of AdventureWorks (71 tables) and Chinook (11 tables):

| Rule | Works for | Goes wrong |
| --- | --- | --- |
| **A single text column declared unique** | AdventureWorks: 20 of 71 tables, mostly a real `Name`. Chinook: 0 of 11. | Unique is not the same as naming. The same rule picks `CreditCard.CardNumber` and `Employee.NationalIDNumber`. |
| **The first text column** | Tables such as Product, Department and Artist | `Password` is labelled by `PasswordHash`, `Person` by `PersonType`, `Invoice` by `BillingAddress`. 24 AdventureWorks tables and 2 Chinook tables have no text column at all. |

(Counted by script over the DDL. Unique indexes were counted as unique keys; computed columns were not.)

Neither rule is safe to present as a name. Picking the column *called* `Name` would do better on these two, but it is a guess from names, which the decisions of 2026-12-07 rule out.

**Decided:** KI never derives a *name*. It always has something honest to show instead:

> **kind + identifier**, with a **preview** of recorded values, each shown with its property's name.

`Invoice 98 · BillingAddress "…" · InvoiceDate …` claims nothing false. The same value shown alone, as if it were the invoice's name, does.

### 2.3 Fallbacks, one by one

Sources, in order of preference:

1. **Declared** in the supplied documents.
2. **Chosen** by the person, as a view setting. It changes what KI displays, never the document or the data.
3. **Structural**: follows from keys, types or declared order, and can be checked.
4. **Raw**: the identifier or name exactly as recorded.

| Palantir relies on | If declared | Otherwise (*proposed*) |
| --- | --- | --- |
| Title key | `ki:label` | The person's choice of property; else kind + identifier + preview |
| A type's display name | The concept's `name` | The same name, verbatim, with its description beside it. A name that is a UUID is shown as one, shortened. |
| Description | `description` | Nothing. Absence is not filled. |
| Prominent properties | — (no Ossie construct) | All properties in declared order, identifier first. Palantir's own default is similar: with none marked prominent, it lists every property that isn't hidden. |
| Type groups | — (no Ossie construct) | What is structural: one ontology per document, supertypes, database schemas. No inferred topics. |
| A name for each side of a link | A verbalisation starting from that side | The relationship's name and the side the reader stands on (decided 2026-12-07) |
| Configured Object View | — | One standard Reader for everything |

**Where the source is said.** On every mark it would be noise, and the decision of 2026-11-26 ("exceptions in labels, not sentences") argues against it. *Proposed:* kind + identifier is the normal state and is silent. A declared or chosen label shows as a name, and the Reader says once which of the two it is.

### 2.4 The test

For anything stage 3 proposes: **does it still work on the NVIDIA and Unity exports, and on a plain database, with nothing curated?** If it only works on Chinook's hand-written reading, which has a `ki:label` on five of its seven entity types, it doesn't work.

## 3. One workspace: how the two canvases connect

Foundry hands a person from one application to another; Gotham, with one graph and helpers around it, is closer to KI. KI keeps the working set, so the connection has to be designed.

**Moves (*proposed*).** Each one names what it carries:

| From | To | Carries |
| --- | --- | --- |
| A concept | Its set of things, in a table | The definition. Never "place all of them on the canvas". |
| A concept or dataset | What grounds it, or what it grounds | The mapping |
| A thing or row on the canvas | Its definition | The instance stays placed and selected |
| A thing or row | Related instances, by route | The link, with a count |
| A set | A linked set (pivot) | The filter, as a constraint |

**Each canvas remembers its own arrangement.** Moving between them clears neither.

**Is the definition canvas an overview or a working set?** By size: Chinook has 7 entity types, Unity 30 tables, AdventureWorks 71 tables, NPD 342 classes and 649 relationships. A picture of everything stops working somewhere in that range. *Proposed:* it is a working set, like the instance canvas, and "show all" is an action on it that suits small inputs. Then both canvases follow the same rules, and today's schema ring becomes that action.

**An idea to test:** the definition canvas could mark which definitions currently have instances placed on the other canvas. The two working sets would then explain each other without mixing.

## 4. The bridge, including when it fails

This is KI's distinctive part. Foundry's object side shows no rows, and has nothing left unresolved. Gotham does tie each value to its source (corrected 2026-12-21; see the [Palantir note](research/PALANTIR.md)), but over data it has already taken in. What has no counterpart is a bridge that can fail and says so.

**A definition's grounding.** Walking the cases gives more states than "mapped" and "not mapped", and each means something different to a person:

| State | Case |
| --- | --- |
| Evaluated: *n* things, possibly 0 | Chinook, every entity type |
| No mapping supplied | Unity, everything |
| Mapping supplied, but it leaves this out | NVIDIA: links into two wrongly identified concepts, declared but not mapped |
| Mapped, expression not supported | Any expression that is not a field reference |
| Mapped, but the identifier is not a verified key | The same two NVIDIA concepts, identified through the wrong link; KI rejected both |
| Defined by a rule KI does not run | SAP `Customer`, which is `derived_by` |
| Populated only through its subtypes | CTM `Citable` |
| No access to the data | Any input without a database |

**Only the first, and a concept populated through its subtypes, is a number** (corrected 2026-12-21). *Proposed rule:* every other state shows no count, and none may look like zero. This is also the material for the open question of partial acceptance: these states are what KI would show instead of rejecting a whole document.

**An instance's grounding.** Already decided for references: resolved, unresolved, unknown. The NVIDIA run found one pair still confused: a NULL recorded on the row, and no link recorded at all.

**Is a mark a row or a thing?** The decision of 2026-12-08 says a mark is a recorded row, and a thing is placed as its rows.

- For a thing read from one row the two are the same mark, so the question is only what it is called and what the Reader opens with.
- They differ when a thing is read from several rows. CTM has this today: a `Judgment` takes its identity from `records` and its links from `judgment`. One judgment, two rows.

Options:

- **A. Keep it.** Two marks, one judgment. Simple and true to storage, but it shows a person two things where the ontology says one.
- **B. One mark per identity.** The judgment is one mark, and its Reader lists both rows. This extends "two things only if there are two identities" (2026-12-07) from relations to marks. It needs placement and memory keyed by thing as well as by row.

**Decided: B.** The owner's reason goes further than the two-row case: what is on the canvas should be closer to the ontology than to the database, and the low-level view of the data is better reached through tables. Palantir works the same way: graph nodes are objects, and an object type can be backed by [several datasources](https://palantir.com/docs/foundry/object-permissioning/multi-datasource-objects/) matched on its primary key.

**Rows without a thing.** With an ontology in use, some rows have none: Chinook's `Genre`, `Customer` and `MediaType` are in no concept, and KI rejected two of NVIDIA's identities.

- **Tables only.** The canvas holds nothing but things. Clean, and what Palantir's documentation implies.
- **Placeable, visibly as a row.** Supplying an ontology then never takes away something a person could do without it, and following `Track` to its `Genre` still leads somewhere.

**Decided: the second** (2026-12-21).

## 5. The trust rule, generalised

Today: is every mark and line backed by a recorded row?

*Proposed:* **every mark and line is backed by something declared or recorded, and says which.**

| Mark or line | Backed by |
| --- | --- |
| Row; reference between rows | Recorded data |
| Dataset, join, concept, link, supertype | The document that declares it, and its origin |
| Mapping line | The mapping document |
| Thing | Both: the concept that defines it and the rows it is read from |

On the instance canvas the original rule still holds exactly: nothing appears there that no row backs.

## 6. Walked through the cases

**Chinook (simple, curated by hand).** The definition canvas has 7 entity types and 6 links; the other 17 relationships are properties. It shows one thing the hypothesis had not considered: `PlaylistTrack` grounds no concept. It grounds the *link* `Playlist includes Track`. So **mapping lines attach to links as well as to concepts.** Three of the 11 tables (Customer, Genre, MediaType) aren't in the reading at all, and stay reachable as tables.

**CTM (rich, self-produced).** This is where routes get harder. `Citation cites Citable` leads to a concept with no things of its own; its things are sources, interpretations, judgments, findings, spans, pairs, clauses and facts. **A route has to split by the kinds actually found**: "cites → Span (3), Fact (1)". A thing can also have several concepts at once (a source is a `Record` and `Citable`), so "its definition" can be more than one.

**Unity (definitions only).** Everything in it lives on the definition canvas: `RetailCustomer` under `Customer`, five links, five properties. There are no routes to instances, and the Reader has to say why: no mapping supplied. If the database is opened alongside, both sides appear with no lines between them. **KI must not draw `Customer` to `customers` because the names match.**

**SAP (all Ossie, no data).** `Customer` is defined by a rule, a business partner that has a customer number, and its mapping deliberately leaves it unmapped. KI doesn't run such rules, so `Customer` has a definition and no things of its own; what KI can show is the business partners and the customer numbers recorded for them. `delivery blocked` is a unary flag, neither a property nor a link: the rule proposed for 3b needs a third case.

**NVIDIA (complete mapping, nothing curated).** The section 2 test. Definitions read well because descriptions are filled. Things are UUIDs, so kind + identifier + preview carries the whole experience.

**A plain database.** No ontology, so the definition canvas is today's schema view and nothing else changes. The hypothesis costs these users nothing.

## 7. To decide

In order; the first two shape the rest.

1. ~~**Curation**~~ Decided 2026-12-21: KI never derives a name. Where chosen labels are kept is left to stage 4.
2. ~~**Marks**~~ Decided 2026-12-21: an identity (B). Rows without a thing can still be placed, visibly as rows.
3. **The definition canvas** as a working set, with "show all" as an action.
4. **The trust rule** as generalised in section 5.
5. **Grounding states:** the list in section 4, and "no count unless evaluated".

## 8. What this reopens

- **2026-12-08, "What a node is":** replaced for inputs with an ontology. A node is an identity backed by recorded rows.
- **2026-12-07, the test "is every mark and line backed by a recorded row?":** generalised as in section 5.
- **Label choice**, deferred on 2026-12-08, is now the only way to name a thing the documents don't name. It already exists for tables: a person picks the naming column, for the length of a tab, and a name is never inferred from a schema (owner decision O17). What is new is choosing it for a concept, and keeping it.
- **"Filters that come from relationships"**, skipped earlier in the roadmap, returns as pivot (3c).

## 9. Research this calls for

Each reading answers one question:

- **Section 3, two connected working sets:** coordinated multiple views; spatial sensemaking.
- **Section 3, the definition canvas at 300 classes:** expand-on-demand graph exploration; ontology visualisation surveys.
- **Section 2, identifying things without names:** how tools for unfamiliar data present records (previews, "snippets", entity summarisation).

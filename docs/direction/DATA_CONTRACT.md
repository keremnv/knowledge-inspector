# The data contract: what KI asks of whatever holds the data

2026-12-26. Part of the [direction record](README.md). A document only: nothing here is built. It continues [stage 4](STAGE_4_FRAMING.md) below the boundary, and replaces its table "What changes from today" where they differ.

## Said by the owner, 2026-12-26

- **KI is as independent as Ossie is,** and has adapters of its own for most cases: "we synchronise with ossie's independence, architecturally we are as independent as it is, but then build our own adapters to cover 90% of use cases, for example, postgre".
- **Data is explored from the concepts,** on the definitions page as it is. The map answers with numbers when one thing is picked ("yes, this feels quite natural").
- **No rows on the canvas,** as a limit to start from: "would they need to see joins, connections on individual rows, im not sure, i think we should follow that intuition, allow us to establish limits".
- Without an ontology, tables are shown as they are.
- Source is left as it is. Small matters of look come last.

What follows is worked out from that. What is proposed and not yet confirmed is under [To settle](#to-settle).

## Where it sits

```
canvas, lists, Reader        asks for things
KI applies the mapping       turns things into rows          <- Ossie files say how
──────────── the contract: a few questions about rows ────────────
an adapter for each kind of source:  SQLite · Postgres · Snowflake · ...
```

KI asks for **rows and applies the mapping itself**. If it asked for things, every source would have to understand Ossie, and a database without an ontology could not take part.

**The contract speaks Ossie's words:** dataset, field, key. Never table, schema or SQL. In Ossie a dataset says where it lives in `source`, a string whose meaning is left to whoever reads it. Reading it is the adapter's work, so what is particular to one database never gets above the line.

An adapter does two things: it **describes itself** in those words, and it **answers**. The first is the invisible converter KI was to have for plain databases.

## What we show, and what each stage asks

One path in Chinook. The names and numbers are Chinook's own; the pages are drawn, not built.

**1. Open.** The map. Its numbers are those the source already has or can count quickly. Where it has neither there is none, so opening never starts a costly question.

![The concepts of Chinook with a number under each](sketches/1-open.png)

**2. A concept.** Its Reader ends with its things, a few at first.

![Customer selected, with its properties, links and first things in the Reader](sketches/2-concept.png)

**3. One of its things.** The same sections in the same order, with values. The map keeps still and becomes about this one: its name stands under its concept, and each concept it is linked to says how many are its. Only one step away, since each further step is a larger question.

![Gonçalves in the Reader; on the map, 1 of 8 employees and 7 of 412 invoices](sketches/3-thing.png)

**4. What it is linked to.** A link to one is named at once; a link to several opens as a list.

![The seven invoices billed to Gonçalves, as a list](sketches/4-linked.png)

**5. The same, without an ontology.** Tables, joins and rows in the database's own words. KI does not call a table a concept.

![The same five as tables, with one row of Customer in the Reader](sketches/5-no-ontology.png)

**6. A source that can say less.** An invented case. Each part says what is missing where it would stand, and the rest is there.

![A link without a number, a value that is not allowed, and an employee not found](sketches/6-less.png)

**What things are called.** By the property the ontology says names them; else by the concept and its key, `Invoice 98`. Never by a guess. In a list, one called by its key has its first properties beside it, in the file's order.

## The four questions

### 1. Describe

*What is there, and what can you do?*

- **Datasets,** each with its fields, their types, its declared keys, and the joins between datasets. The same shape as an Ossie semantic model.
- **How many rows** each has, if the source already knows without counting: exact, about, or nothing.
- **What it can do** beyond these four questions ([below](#what-a-source-may-also-offer)).

When Ossie files are given, KI asks about *their* datasets instead. For each, the source says: here, not here, or not allowed; and which fields it can read. A field can be a calculation written for one kind of database. An adapter that cannot run it says so, and KI shows it as written, without values.

One dataset or field that is wrong puts itself out of use, and not the whole.

### 2. List

*Some rows of this dataset, these fields, and then the next ones.*

- In the order of its key where that is cheap, else in the source's own order. The answer says which.
- The next ones are asked for as "after this one", not "skip 500". Skipping gets slower the further one goes, and repeats or misses rows when the data changes in between. A source without an order gives its own mark for where it was.
- Always with a limit, and the answer says whether there is more.

### 3. Match

*The rows of this dataset where these fields have these values.*

- **By a key:** one thing, or many at once, so that twenty names in a list are one question and not twenty. KI asks for one row more than it expects: that is how it learns that a key is not one.
- **By anything else:** what points at a thing. One value at a time, and paged as a list is.
- What counts as equal is what that database itself would join on.

### 4. Count

*How many rows would match?* The answer is a number, "about" a number, or not known. A source says beforehand which it is:

| | On the map and beside a link |
| --- | --- |
| Cheap | The number is there |
| Costs something | `count`, to be pressed |
| Cannot | Nothing |

### With each of them

**Conditions from the mapping.** A mapping can say that only some rows of a dataset are of a concept (`Customer.CustomerId WHERE ( Customer.Company IS NOT NULL )`, in our own Chinook files). List, match and count take such conditions: comparisons between fields and fixed values, is null and is not null, all of which must hold. It is as far as KI reads mappings today. A source that cannot do one says so in *describe*, and what needs it is not readable there.

**Links kept in a dataset of their own.** Playlist to track goes through `PlaylistTrack`: a match there, then a match by key for the names. Two questions, no new one. KI never asks a source to join.

**A concept read from several datasets.** KI asks each and shows one after another. Its numbers are added up. Where two of them could hold the same thing the sum can be too high, and it is then given as "at most".

## What an answer can be

A clean answer has its rows and **when it was read**. Everything else has a name of its own, since the Reader says something different for each:

| Answer | In the Reader |
| --- | --- |
| Nothing has this key | The key, and "not found" |
| Several rows have this key | All that came, and a line saying that several do |
| Not allowed | "not allowed", in place of the value, the list or the link |
| Too much to read | "too much to read": the source would pass a limit the person or the source has set |
| Took too long | The same place, with a way to ask again |
| Cannot do this | Not offered in the first place |
| Not reachable | Said once for the whole page. The map from the files stays |

And a value is one of: a value, exactly as recorded; none recorded; too large, with its size and its beginning; not allowed; of a kind KI cannot show. Whole numbers and decimals arrive as text, so none is rounded on the way.

## What KI does not assume

- **A copy.** The data stays where it is and can change between two questions.
- **That keys hold.** They are taken as declared. Nothing is read through to check them.
- **That counting is cheap,** or that a small answer is.
- **An order,** unless the answer says there is one.
- **That a link leads somewhere.**

## What an adapter promises

- It only reads. Where the source can be told so, it is.
- It never guesses. What it does not know it answers with the names above.
- Every question has a limit in rows and in time, and can be called off.
- No SQL comes from above the line, and none goes up.
- The connection is the person's own, and is never written beside the documents.

## What a source may also offer

Searching text, filtering, sorting by a field. Not needed for the path above, and the first things missed with a million customers. A source says in *describe* which it can do, and KI offers them only then. Searching by key needs none of them: it is a match.

## Checked against three kinds of source

| | SQLite | Postgres | Warehouses: Snowflake, BigQuery |
| --- | --- | --- | --- |
| Describe | Yes | Yes | Yes. Primary and foreign keys can be declared, and hold only if whoever loads the data sees to it: [Snowflake](https://docs.snowflake.com/en/sql-reference/constraints-overview) (standard tables), [BigQuery](https://docs.cloud.google.com/bigquery/docs/primary-foreign-keys) |
| How many rows, for nothing | No: it counts, which is quick for a local file | About: [its own estimate](https://www.postgresql.org/docs/current/catalog-pg-class.html), and "not known" for a table never analysed | Snowflake keeps [a number for each table](https://docs.snowflake.com/en/sql-reference/info-schema/tables) |
| List | By key | By key | BigQuery gives a table's rows for nothing, in its own order. Asked for as a query with a limit, it [reads the whole table all the same](https://docs.cloud.google.com/bigquery/docs/estimate-costs), unless the table is clustered |
| Match by key | Quick | Quick | Can read the whole of the columns asked for |
| Match by a link | Quick if that column has an index | The same | The same as by key |
| Count what matches | Quick for a local file | Depends on an index | Costs: to be pressed |
| Too much to read | A limit in time | A limit in time | BigQuery can refuse beforehand, for nothing, a question that would read more than a set amount (the same page) |

**What the check changed.** Three things were not in the first draft: a list may come in the source's own order; a count may be something to press; and "too much to read" is an answer of its own.

Databricks was not looked at again here ([stage 4](STAGE_4_FRAMING.md#ossie-and-no-local-database) has what is known of its keys). What each really does is found out when its adapter is written.

## What exists already

- `/reading/v1` ([reading contract](../READING_CONTRACT.md)) answers the *upper* questions, for things and links, and its shapes mostly hold.
- Under it, `adapters/reading/evaluator.py` writes SQLite's SQL itself, over a private copy, for keys it has checked by reading all of them, and refuses a mapping whole when a part of it is wrong. All four go.
- Source keeps its own way to SQLite, untouched.

## What this gives up

- Two particular things side by side, and a chain of evidence laid out record by record. Source does that for SQLite. It can be added here later without changing the contract: it is more matches by key.
- Numbers further than one step from what is picked.
- A thing repeated inside one dataset and no key of it: "Brazil", in many customers' rows. It stays a value, as today.
- Anything worked out: metrics, rules. As written, as today.

It replaces the separate canvas for things agreed on 2026-12-21 ([framing](STAGE_3A_FRAMING.md)).

## Order

1. This page.
2. **SQLite and Postgres behind it, together.** With one alone it would become that one's contract. The test is Chinook in both, giving the same answers. Postgres needs one new dependency, its driver.
3. **Files as they come:** a wrong part of a mapping puts out only itself; YAML opens without an extra install.
4. **The Reader and the map:** stages 1 to 4, then 5 and 6.
5. **One workspace:** what is opened, where the connection and a person's work are kept.
6. **A first warehouse,** then large ontologies.
7. Matters of look.

**Before 4:** the owner asked to be reminded of Palantir's free Developer Tier before this side is designed.

## To settle

- **`count` to be pressed** where counting costs. Or no number at all there.
- **How the map stops being about one thing.** Proposed: pressing empty canvas, or Back.
- **Numbers under every concept at rest,** as drawn. Today a number shows only under the one looked at.
- **How long an answer is kept.** Proposed: for as long as KI is open, with a way to read again.
- **Links between three or more:** no real file has one yet.

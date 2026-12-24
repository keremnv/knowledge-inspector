# Stage 4, framing: what KI physically is

2026-12-24. Part of the [direction record](README.md). The owner made this the immediate goal: "the overall architecture, defining our product physically". Naming things without curation is his to pursue in depth, later.

## Said by the owner

- **KI does not carry operations.** Nobody runs their business in it. It does not write to the data.
- **KI does not carry some of Palantir's weight.** Which parts is listed below, as a proposal.
- **KI is more open.** What that means in practice is proposed below.

## Proposed: what is left out, and why it can be

| Palantir has | Because | KI |
| --- | --- | --- |
| Pipelines, and its own storage of every object | It brings all data in and serves it at scale | Reads a database where it is, and keeps nothing of it |
| Actions, writeback, automation | Work is done in it | Read-only |
| Workshop, configured views | Builders make apps for others | One interface, the same for everyone |
| Permissions per object and property, audit | Many people, sensitive data | One person on their own machine. The database's own access applies |
| Required curation (title, visibility, groups) | Someone is paid to do it | Works without; uses it when it is there |

## Proposed: what "open" means

1. The meaning comes in as Ossie, from any producer, and KI adds nothing to it that only KI can read.
2. Whatever KI keeps for a person (what is placed, names chosen) is a plain file they can read, move and put in Git.
3. Any value can be traced to its row and column, so a person can check KI with other tools.

## The parts today

A local program: a Python service that opens a SQLite file read-only, takes a private copy for as long as it runs and answers bounded reads; an adapter that reads Ossie documents; and a web interface it serves to the browser. What a person arranged lives in the browser and is lost with it.

## First: what the product consists of

The owner, 2026-12-24, on the questions below: "before thinking about folder, like its physical manifestation on a machine", go back to what was decided. So this comes first, and everything about files and programs after it.

*Proposed, put together from decisions already made* (round is meaning, square is storage; outline is a kind, solid is one of them; two levels, one shown at a time; rows without a thing stay placeable):

| | Meaning (Ossie) | Storage (the database) |
| --- | --- | --- |
| **Kinds** | Concept | Table |
| **Recorded** | Thing | Row |

- Down is from a kind to what is recorded of it. Across is the link to the data.
- A plain database has only the right column: today's schema view and record canvas are its two levels, not separate products.
- An ontology alone has only its concepts.
- Each level has the same three places: find, canvas, Reader.

Not confirmed by the owner. If it holds, "one workspace" is mostly answered, and what remains is how one moves between the four.

### Words, and the links between the parts

**Palantir's words for now** (owner, 2026-12-24): object type (concept), object (thing), property, link type and link, backing datasource (the table or tables), row. This is for the discussion; what the interface says is not decided.

He holds that object types and objects can be explored separately, and asked which link between a type, its objects and their source is worth keeping. *Proposed:*

| Link | Example, Chinook | Where it comes from |
| --- | --- | --- |
| Object type to table | `Invoice` is made from the table `Invoice`, one object for each `InvoiceId` | The mapping. The only one that has to be supplied |
| Object to its type | Invoice 98 is an `Invoice` | Follows |
| Object to its row or rows | Invoice 98 is the row where `InvoiceId` is 98 | Follows from the mapping and the identifier |
| Value to its column in that row | total 3.98 is `Invoice.Total` | Follows |
| Link to the row that records it | "billed to Customer 1" is `Invoice.CustomerId`, in the same row | Follows |

- An object reaches its row directly, not through its type.
- It works backwards: a row says which objects and links it backs (`/reading/v1/backed`).
- Usually one row. Several when tables share an object (CTM's `Judgment`: one row in `records`, one in `judgment`), so each value has to say which row it is from.

**Open: an object repeated inside one table.** "Brazil" is in many customer rows, and is no table's key. Today KI makes an object only from a declared key, so it stays a value.

**Why others stop at the table** (the owner asked, 2026-12-24; our reading, not their statement). Some have no objects, so nothing to trace. Where there are objects, the row behind one is in a prepared table, and the original is several joins and clean-ups further back; the product is made to spare its users the tables; and seeing an object need not mean one may see its table. Integrating several databases adds to the first of these but does not forbid the step. KI can take it because nothing stands between it and the database. **Its limit:** if the database it opens is itself a prepared copy, KI reaches that copy's row and no further.

**Several databases, one object:** not discussed yet. It is the case of several rows, with each value also naming its database. KI opens one database today.

## Later: how it exists on a machine

1. **What does one open?** Today a database, with a folder of Ossie documents beside it on the command line. Leaning: a folder that holds a small plain file (where the data is, which documents) and what the person arranged.
2. **What does KI keep, and where?** Follows from 1.
3. **Where may the data be?** SQLite today. Which comes next, and whether KI goes on taking a copy, which a large or remote database rules out.
4. **What is the program?** A local service with a browser, an app window, or both; and the line a native app would later be cut along.
5. **What happens to a document KI can only partly read?**

Already settled and not reopened: one representation, read at one boundary into KI's own model ([Settled](README.md#settled)); one workspace, definitions and things as two levels.

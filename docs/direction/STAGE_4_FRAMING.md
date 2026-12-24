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

## To decide, in this order

1. **What does one open?** Today a database, with a folder of Ossie documents beside it on the command line. Leaning: a folder that holds a small plain file (where the data is, which documents) and what the person arranged.
2. **What does KI keep, and where?** Follows from 1.
3. **Where may the data be?** SQLite today. Which comes next, and whether KI goes on taking a copy, which a large or remote database rules out.
4. **What is the program?** A local service with a browser, an app window, or both; and the line a native app would later be cut along.
5. **What happens to a document KI can only partly read?**

Already settled and not reopened: one representation, read at one boundary into KI's own model ([Settled](README.md#settled)); one workspace, definitions and things as two levels.

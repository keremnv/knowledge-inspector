# The Ossie half: KI with only the files

2026-12-25. Part of the [direction record](README.md), and what comes first now.

## Decided by the owner

- **Focus on the half that is only the Ossie files.** Above [the boundary](STAGE_4_FRAMING.md#the-boundary).
- **Seeing data on the ontology comes later,** and wants more thought before the two are joined. It would be what is unique.
- **When it comes, it is designed for a broad contract with something external,** enterprise needs first. KI accepts being held to what such a source can give, even where a local database could do more.

## State: built, and on `main` since 2026-12-26

All four steps under "Order" are there. How it behaves: [OSSIE_DOCUMENTS.md](../OSSIE_DOCUMENTS.md), and the entries of 2026-12-25 in [DECISIONS.md](../DECISIONS.md). To try it: `ki open examples/ossie/flights`, then `/definitions`.

Before it, an ontology alone opened. With its mapping it was **refused**, because a mapping was only ever checked against a database. A semantic model alone did not open. More files gave less.

## What Ossie says, and what reaches the screen

| Ossie | Shown |
| --- | --- |
| Types, properties, links, their sentences, broader and narrower types, descriptions | Yes |
| What identifies an object | Yes: "told apart by" |
| Which table and column each comes from (mapping) | Yes, as written |
| Datasets, fields, keys, joins (semantic model) | Yes: squares and lines on the same canvas |
| Metrics | Listed and read; no mark of their own |
| Rules: `derived_by`, `requires` | As written, not evaluated |
| Shared addresses (`iri`), notes for agents (`ai_context`) | Yes, except notes on single types and links |
| Vendor data (`custom_extensions`) | No |

## Order

1. **Open whatever files there are.** Any one of the three, or all, with no database. A document KI can only partly read is shown as far as it can be, with what is missing said.
2. **Show the mapping as something written, not something checked:** `Invoice` is made from `Invoice`, by `InvoiceId`. Tables on the canvas come from the files.
3. **Show the semantic model:** datasets with their fields and joins, on the same canvas, as squares.
4. **Then the rest in the Reader:** identity, metrics, rules, notes for agents.

How sure each part is, is said lightly: one sentence that nothing was checked, and "comes from" where a file says so against "read from" where a database was read.

## Forms the canvas can take

Six ways to arrange the same marks were built to be tried: near, tree, layers, sides (types and their tables), rings, groups. Which stay is open.

`show` has a switch for each type of line that is here (links, kind of, comes from, joins). The switches say what is drawn, and an arrangement goes by what is drawn. `tree` and `sides` are each about one type, so they set the switches to it.

**Not marks and lines, and not built:** a coverage matrix (types by tables, or by the questions they must answer) as a grid; two definitions compared side by side; competency questions as a list.

## Open

- Which arrangements stay, and what each is called.
- The words of the interface: it still says "concept" where we say "object type".
- YAML needs PyYAML installed, and most Ossie files are YAML. Either KI takes that one dependency, or reads the part of YAML that Ossie uses by itself.
- A join table (`PlaylistTrack`) gives links and no objects. In "sides" it stands as if it gave nothing.
- Large ontologies: no arrangement makes everything at once readable. Showing fewer lines at a time does more; the switches for lines are a first step.
- With `joins` turned on over `sides`, some names of joins lie on marks.

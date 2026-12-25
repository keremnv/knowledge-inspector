# The Ossie half: KI with only the files

2026-12-25. Part of the [direction record](README.md), and what comes first now.

## Decided by the owner

- **Focus on the half that is only the Ossie files.** Above [the boundary](STAGE_4_FRAMING.md#the-boundary).
- **Seeing data on the ontology comes later,** and wants more thought before the two are joined. It would be what is unique.
- **When it comes, it is designed for a broad contract with something external,** enterprise needs first. KI accepts being held to what such a source can give, even where a local database could do more.

## What happens today with files and no database (tried on `efe596e`)

| Opened | Result |
| --- | --- |
| An ontology alone | Works: types, properties, links, kinds of kinds, on the canvas and in the Reader |
| An ontology with its mapping | **Refused.** Every table is reported as `unknown_dataset`, because the mapping is checked against a database before anything is shown |
| A semantic model alone | **Not opened** |

So more files give less. The mapping and the ontology are both above the boundary, and the code does not know that yet.

## What Ossie says, and what reaches the screen

| Ossie | Shown |
| --- | --- |
| Types, properties, links, their sentences, broader and narrower types, descriptions | Yes |
| What identifies an object | Among the properties, not called that |
| Which table and column each comes from (mapping) | Only with a database |
| Datasets, fields, keys, joins (semantic model) | No |
| Metrics | No |
| Rules: `derived_by`, `requires` | Read, not shown |
| Shared addresses (`iri`), notes for agents (`ai_context`), vendor data | No |

## Proposed order

1. **Open whatever files there are.** Any one of the three, or all, with no database. A document KI can only partly read is shown as far as it can be, with what is missing said.
2. **Show the mapping as something written, not something checked:** `Invoice` is made from `Invoice`, by `InvoiceId`. Tables on the canvas come from the files.
3. **Show the semantic model:** datasets with their fields and joins, on the same canvas, as squares.
4. **Then the rest in the Reader:** identity, metrics, rules, notes for agents.

The state each part is in stays plain: *written in the files*; *not written*; and, only once there is a database, *checked*.

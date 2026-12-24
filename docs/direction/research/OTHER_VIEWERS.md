# Newer ontology viewers beside Palantir

2026-12-24, a side thread the owner asked for. From vendors' public pages, except Unity's own interface, which we ran on 2026-12-21 ([findings](https://github.com/keremnv/knowledge-inspector/blob/research/unity-ontology/docs/research/UNITY_ONTOLOGY_FINDINGS.md)). All three are changing quickly; check again before relying on a detail.

| | What its "ontology" is | What one can look at | Single objects | Down to the data |
| --- | --- | --- | --- | --- |
| **Databricks Unity Ontology** ([announcement](https://www.databricks.com/blog/introducing-unity-ontology-open-governed-context-layer-enterprise-ai)) | A governed glossary with knowledge learned from queries and documents, for AI agents | Domains, written pages, learned snippets, a review queue | None seen | To a table and column. No rows (seen by us) |
| **Snowflake Business Ontology** ([documentation](https://docs.snowflake.com/en/user-guide/snowflake-horizon/business-ontology), public preview) | Terms, metrics, entities, dimensions and policies, with links | List, detail, a bounded graph by domain | Not mentioned | A "representation" binds a node to a table, view, column or semantic view |
| **Microsoft Fabric ontology** ([documentation](https://learn.microsoft.com/en-us/fabric/iq/ontology/how-to-view-ontology-details), preview) | Entity types with properties, keys and data bindings | Full graph, inheritance, or one type's relationships | Yes: an Instances tab, and a graph of the data | Bound per type. The page does not say whether an instance shows its row |
| **Palantir Foundry** | Object types over prepared datasets | See [Palantir](PALANTIR.md) | Yes | To a dataset |

**The word covers two things.** For Databricks and Snowflake it is a dictionary that agents read; its unit is a definition. For Microsoft and Palantir it is a model that data fills; its unit is an object. KI is of the second sort.

**For KI**
- None of these pages describes going from one value to its row.
- Fabric's three views of the types (everything, inheritance, one type's links) are close to KI's definition canvas.
- Unity's table of properties with the column each is bound to showed "bound", "bound to a table only" and "not bound" clearly. Its graph lost that.
- Databricks says Ossie import and export is coming. That would be a source of documents for KI, probably of definitions without objects.

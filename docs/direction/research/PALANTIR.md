# Research for 3a: how Palantir separates types from objects

2026-12-21. Input to stage 3a ([direction record](../README.md)). Sources: Palantir's public Foundry documentation only (links below); no hands-on use. Several pages leave out layouts, counts and visual details, so this note records how the products are structured, not how they look.

Palantir is the most developed precedent for exploring an ontology, and its semantic half (object types, properties, link types) is close to what Ossie expresses. The question here is narrow: **where do definitions appear, where do instances appear, and how does a person move between them?**

## The products, by what they show

| Product | Unit it works with | Definitions or instances | Graph? |
| --- | --- | --- | --- |
| **Ontology Manager** | An object type: metadata, properties, action types, a **link type graph**, dependents, data, usage | Definitions | A link type graph for each object type |
| **Data Lineage** | Datasets and the object types they back, in one pipeline graph | Definitions, on both levels | Yes: object types sit next to their backing datasets |
| **Workflow Lineage** | Object types, actions, functions, applications, models and their dependencies | Definitions and usage | Yes |
| **Object Explorer: home** | Object types in groups; a type preview (description, properties, linked types); a **graph of type groups and the link types between them** | Definitions; individual objects only as search hits | Yes, of types |
| **Object Explorer: exploration** | A **set** of objects of one main type, filtered, with charts and a results table; **pivot** moves the whole set across a link to a linked type | Instances, as sets | No |
| **Object View** | One object: prominent properties, a property table, **linked objects grouped by link type**, inline previews, a panel form | Instances, one at a time | No |
| **Vertex** | A graph of individual objects built by **Search Around** | Instances only | Yes |
| **Insight** | An analysis path: chained filter, link and transform steps over object sets | Instances, as sets | No (tables, charts, maps) |

## What bears on 3a

1. **Types and objects never share a canvas.** Every graph of types (the link type graph, the Object Explorer group graph, Data Lineage, Workflow Lineage) shows definitions only. The one graph of objects (Vertex) shows instances only. This supports the starting point already recorded: definitions on a canvas like the schema view, instances on the record canvas.

2. **On the instance canvas, a type appears as a way to move, not as a mark.** Vertex's Search Around menu lists the related object types, each with its number of objects; choosing one adds those objects. The type is present as an option with a count, never as a node. That is a third option for 3a, between "two canvases" and "mixed": **a definition can appear on the instance canvas as a route, not a mark.** KI's Reader already does something similar ("referenced by" lists incoming references by foreign key and opens them as a set in their table).

3. **Palantir has three units, not two: type, set and object.** Object Explorer's main unit is the set (an exploration of one type, filtered), and moving across a link is set to set (pivot). Vertex and Object View move object to object. KI already has all three: a table, a filtered table (including incoming references opened as a set), and a record. KI has set-to-set movement only inside tables, and object-to-object movement on the canvas.

4. **Moving from a definition to its data happens in the definition tools.** Data Lineage draws an object type beside the dataset that backs it, so the bridge between levels is visible, but only at the definition level. Ontology Manager's documentation names a "Data" section on each object type without describing it. No documented path goes from a type to one of its objects except search, or starting an exploration.

5. **The bridge from an object to its source exists in Gotham, not in Foundry's graph** (corrected 2026-12-21; this note first said Palantir had no counterpart).
   - *Foundry:* objects are indexed from their datasources into object storage. The pages read on Vertex and Object Views don't mention rows or datasets.
   - *Gotham:* an early brochure says each property and relationship can be traced to its original source documents, and the 2024 service definition says every piece of data stays tied to its source. How this looks on screen: see below.
   - *Why the two differ* (2026-12-24; the reason is ours, the facts are theirs). In Gotham a fact is something a source said. The [early brochure](https://nsarchive.gwu.edu/sites/default/files/documents/3891748/Palantir-The-Palantir-Platform-The-Platform-for.pdf) shows a person reading a report, marking a phone number in it and tagging it as a property of a person (page 7). An object is a series of records, each one change to one attribute, with its time, author, security level and source. Two reports may disagree, and access is set per attribute, so each value has to carry its source. In Foundry an object is a row of a prepared dataset, a property is a column, and a value is a field ([properties](https://www.palantir.com/docs/foundry/object-link-types/properties-overview)). The question is answered once per type, by its backing datasource, and before that by Data Lineage, dataset by dataset. We found no step from one value to its field.
   - *On screen* (same page): an object's page lists its properties, notes, media, related events, entities and **documents**, each openable, with a History tab. Another application lists every source and what came from it. No picture shows the source of a single value.
   - *For KI:* the shape is Foundry's (a thing is made from rows by a mapping), and what is wanted is Gotham's (ask any value). It is cheap here: the mapping and the thing's identifier already say which row and column, so nothing has to be stored beside each value.
   - *A lesson:* merging objects once lost track of which value came from which original. The redesign kept the originals (*Atoms*) inside a group (a *Bag*). See [Concept-Centric Software Development](https://arxiv.org/pdf/2304.14975), A.0.2.
   - *What is still KI's own:* a bridge that can fail, shown as failing.

6. **Selection and retrieval are separate commands.** In Vertex, `L` selects linked objects already on the graph, while Search Around fetches new ones from the ontology. There is also an explicit command, "links to objects on graph", which draws links between the selected objects and objects already present. KI's README notes that declared relationships between visible records may stay undrawn unless followed or expanded; Vertex makes this an explicit command.

## What bears on 3b (nodes, edges and properties)

7. **Palantir keeps properties and link types as different constructs.** Ossie merges them: an attribute is a relationship to a value type. The Palantir-to-Ossie converter turns each property into such a relationship. Palantir's displays (properties in the Object View table; links grouped by link type, as edges in Vertex) suggest the reverse rule for KI: **a binary relationship whose last role is a value type is a property; one whose last role is an entity type is a link.** By the census ([stage 2, §9](../STAGE_2_INVENTORY.md#9-census-of-real-exports)), that rule would classify every relationship in every real export.

8. **A link backed by its own data is drawn as an edge.** For object-backed link types, Vertex draws the backing object as the edge between the two objects, and selecting the edge shows its properties. Many-to-many link types are backed by their own datasource. This is evidence for the open question of item 9: a thing (key shape 4) or a connection (key shape 3) may be drawn as an edge with data rather than as a node.

9. **A link type is bidirectional, with a name for each side**, and two object types may have several link types between them, including links from a type to itself. This matches the decisions of 2026-12-07 (names per end; self-relations told apart by role names). Ossie's verbalisations are the counterpart; the census found only one verbalisation per relationship in real exports, so the second side's name will usually be missing.

## What bears on working without curation

10. **Palantir requires the curation KI lacks.** Creating an object type means choosing a title key, the property that acts as a display name for its objects. Visibility (prominent, normal, hidden) then decides what applications show first.
11. **Its fallback is plain.** When no property is prominent, the default full Object View lists every property that isn't hidden.
12. **The title key does not survive conversion.** The official Palantir-to-Ossie converter (`fb84844`) never reads one, and Ossie's ontology has no standard field for it. A curated Palantir ontology therefore reaches KI uncurated in this respect.

## Limits

- Documentation only. Visual layout, how counts are shown and how crowding is handled are mostly not documented.
- Palantir's objects are materialised, so its instance tools never face unresolved or ungrounded things; KI's do.
- Palantir has kinetic features (actions, functions) that are outside KI's scope; they are ignored here.

## Sources

The full list, by question, with what has and hasn't been read: [PALANTIR_SOURCES.md](PALANTIR_SOURCES.md). Used for this note:

- [Object Explorer: getting started](https://palantir.com/docs/foundry/object-explorer/getting-started/)
- [Object Explorer: pivot to explore linked objects](https://palantir.com/docs/foundry/object-explorer/pivot-linked/)
- [Object Explorer: search objects](https://palantir.com/docs/foundry/object-explorer/search-objects/)
- [Standard Object Views](https://palantir.com/docs/foundry/object-views/standard-object-views/)
- [Vertex: explore object relationships](https://palantir.com/docs/foundry/vertex/explore-object-relationships/)
- [Link types overview](https://palantir.com/docs/foundry/object-link-types/link-types-overview/)
- [Ontology Manager overview](https://www.palantir.com/docs/foundry/ontology-manager/overview/)
- [Create an object type](https://www.palantir.com/docs/foundry/object-link-types/create-object-type/) and [visibility](https://palantir.com/docs/foundry/object-link-types/metadata-visibility/)
- [Workflow Lineage overview](https://www.palantir.com/docs/foundry/workflow-lineage/overview)
- [Insight overview](https://palantir.com/docs/foundry/insight/overview/)
- [Learning course: the Ontology in Data Lineage](https://palantir.com/docs/foundry/learning-application-ontology-01/06) (now a 404; content from search excerpt)

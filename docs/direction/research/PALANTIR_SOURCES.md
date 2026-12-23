# Palantir sources, by question

2026-12-21. A library to review, kept beside the [analysis](PALANTIR.md). Everything here is public; nobody on this project has used the products.

**Read** means the page was opened and read through a summarising tool. **Excerpt** means only search excerpts were seen. Palantir's pages move: two addresses for one page often both work (`palantir.com` and `www.palantir.com`), and one course page has already gone.

## Start here

The six most worth reading in full:

1. [Vertex: explore object relationships](https://palantir.com/docs/foundry/vertex/explore-object-relationships/) — how a person moves outward from what they have. Read.
2. [Ontology design: structural guidance](https://www.palantir.com/docs/foundry/ontology/ontology-structural-guidance) — property, struct, link or object. Read.
3. [Ontology design: best practices](https://palantir.com/docs/foundry/ontology/ontology-best-practices/) and [anti-patterns](https://www.palantir.com/docs/foundry/ontology/ontology-anti-patterns). Read.
4. [Ontology design: validation](https://palantir.com/docs/foundry/ontology/ontology-design-validation/) — how they test whether people can use an ontology. Read.
5. [Concept-Centric Software Development](https://arxiv.org/pdf/2304.14975) (Wilczynski, Gregoire-Wright and Jackson, 2023), appendix A.0.2 — what they got wrong about merging objects, and the redesign. Read.
6. [Gotham service definition](https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-14/documents/92736/801146272055049-service-definition-document-2024-05-02-1537.pdf) (UK G-Cloud 14, May 2024) — the graph workspace and its helpers. Read. A [November 2024 version](https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-14/documents/92736/801146272055049-service-definition-document-2024-11-26-1253.pdf) exists. Excerpt.

## Definitions (3a)

| Source | Status |
| --- | --- |
| [Object Explorer: getting started](https://palantir.com/docs/foundry/object-explorer/getting-started/): type groups, the graph of types, type previews | Read |
| [Ontology Manager overview](https://www.palantir.com/docs/foundry/ontology-manager/overview/index.html): one type's page | Read |
| [Core concepts](https://palantir.com/docs/foundry/ontology/core-concepts/) and [types reference](https://palantir.com/docs/foundry/object-link-types/type-reference/) | Excerpt |
| [Object type metadata](https://palantir.com/docs/foundry/object-link-types/object-type-metadata), [property metadata](https://palantir.com/docs/foundry/object-link-types/property-metadata/), [visibility](https://palantir.com/docs/foundry/object-link-types/metadata-visibility/), [create an object type](https://www.palantir.com/docs/foundry/object-link-types/create-object-type/index.html): what a builder is made to curate | Excerpt |
| [Workflow Lineage](https://www.palantir.com/docs/foundry/workflow-lineage/overview) | Read |

## Nodes, lines and properties (3b)

| Source | Status |
| --- | --- |
| [Link types overview](https://palantir.com/docs/foundry/object-link-types/link-types-overview/) | Read |
| [Create a link type](https://palantir.com/docs/foundry/object-link-types/create-link-type/) (object-backed links) and [link type metadata](https://palantir.com/docs/foundry/object-link-types/link-type-metadata/) | Excerpt |
| [Structs](https://palantir.com/docs/foundry/object-link-types/structs-overview/): one property with several fields | Excerpt |
| [Interfaces overview](https://www.palantir.com/docs/foundry/interfaces/interface-overview) | Read |
| [Interface link type constraints](https://palantir.com/docs/foundry/interfaces/interface-link-types-overview/) | Excerpt |
| [Vertex: object and edge display options](https://palantir.com/docs/foundry/vertex/graphs-display-options/) | Read |
| [Ontology and pipeline design principles](https://community.palantir.com/t/ontology-and-pipeline-design-principles/5481) (community post) | Excerpt |

## Operations (3c)

| Source | Status |
| --- | --- |
| [Vertex: explore existing graphs](https://palantir.com/docs/foundry/vertex/graphs-explore/) | Read |
| [Pivot to linked objects](https://palantir.com/docs/foundry/object-explorer/pivot-linked/) | Read |
| [Search objects](https://palantir.com/docs/foundry/object-explorer/search-objects/), [filter results](https://palantir.com/docs/foundry/object-explorer/filter-results/), [view results](https://palantir.com/docs/foundry/object-explorer/view-results/) (compares two objects side by side) | Excerpt |
| [Compare object sets](https://palantir.com/docs/foundry/object-explorer/compare-object-sets/) | Excerpt |
| [Standard Object Views](https://palantir.com/docs/foundry/object-views/standard-object-views/) | Read |
| [Insight](https://palantir.com/docs/foundry/insight/overview/) | Read |
| [Save explorations](https://palantir.com/docs/foundry/object-explorer/save-explorations/) and [save lists](https://palantir.com/docs/foundry/object-explorer/save-lists/): a live query against a fixed set | Excerpt |
| [Graph templates](https://www.palantir.com/docs/foundry/vertex/graphs-template) | Excerpt |

## Several ontologies (3d)

| Source | Status |
| --- | --- |
| [Ontologies overview](https://www.palantir.com/docs/foundry/ontologies/ontologies-overview/) | Excerpt |

## Sources behind an object (the bridge)

| Source | Status |
| --- | --- |
| [Concept-Centric Software Development](https://arxiv.org/pdf/2304.14975), A.0.2 | Read |
| [The Palantir Platform](https://nsarchive.gwu.edu/sites/default/files/documents/3891748/Palantir-The-Palantir-Platform-The-Platform-for.pdf) (early Gotham brochure, undated, National Security Archive) | Read |
| [Gotham API: update object property](https://www.palantir.com/docs/gotham/api/v1/revdb-resources/objects/update-object-property): one property value can have several sources | Excerpt |
| [Multi-datasource object types](https://palantir.com/docs/foundry/object-permissioning/multi-datasource-objects/) | Excerpt |
| [Ontology architecture](https://palantir.com/docs/foundry/object-backend/overview/) | Excerpt |

## Learning by doing

- [Understand and Explore Your Ontology](https://palantir.com/docs/foundry/learning-application-ontology-01/01): Palantir's own course on Object Explorer, step by step. Excerpt. (Its page 06, on Data Lineage, was a 404.)
- A free Developer Tier account would show what the documentation leaves out: layout, counts, crowding. Not yet tried.

## What their screens look like (looked at 2026-12-23)

The notes above were from text. These are pictures in Palantir's public documentation, linked and described, not copied. They are light-themed and coloured; what matters here is how things are built.

| What | Picture | What it does | For KI |
| --- | --- | --- | --- |
| **Vertex, object card** | [card](https://www.palantir.com/docs/resources/foundry/vertex/styling_extended_labels_1.jpg) | Two rooms with a thin rule. Above: icon, name, its type. Below: a property's name at the left, its value at the right. Each room is padded by itself. Two or so properties, not all | The nearest to KI's table square, which took its two rooms from here |
| **Vertex, default node** | [nodes and panel](https://www.palantir.com/docs/resources/foundry/vertex/saved-selection-layers-panel-and-borders.png) | A square with an icon, the name on a plate under it, chosen values under that. Coloured borders for saved selections, two on one node when it is in both | Values under a name; one node in several sets |
| **Vertex, node style** | [the choice](https://www.palantir.com/docs/resources/foundry/vertex/styling_node_type.jpg) | One kind of object is drawn small or as a card, chosen by the reader. What is not in question is faded far back | The same choice for tables, later |
| **Pipeline Builder** | [graph](https://www.palantir.com/docs/resources/foundry/pipeline-builder/pipe-overview@2x.png?width=0.50) | A dataset is a filled name over one line, `27 columns`. No columns are listed. Lines leave and arrive at fixed points on the sides | A table could show only its count when small or far away |
| **Data Lineage** | [graph](https://www.palantir.com/docs/resources/foundry/data-lineage/data-lineage-ui-reference.png) | A dataset is only its name in a bar, with arrows at its ends to open what is before and after it. Colour has a legend, and one chooses what it means | Many tables at once; opening neighbours from the mark itself |

**What they share:** name first and strongest; few facts on the mark, the rest in a panel; words level, never along a line; the more there are, the less each says.

### For the things side (looked at 2026-12-23)

| What | Picture | What it does | For KI |
| --- | --- | --- | --- |
| **Object Explorer, results** | [table and preview](https://www.palantir.com/docs/resources/foundry/object-explorer/results_results_preview.png) | A table of one type's objects, its title first. Pressing a row opens that object at the right: its kind, its name, four chosen properties large, then all of them. An absent value says "No value". Pressing the title opens it in full | The first path of the things side: a concept's things as a table, one of them in the Reader |
| **Object Explorer, compare** | [two side by side](https://www.palantir.com/docs/resources/foundry/object-explorer/results_results_preview_compare.png) | The same panel twice | Two Readers, later |
| **Vertex, one object** | [panel beside the graph](https://www.palantir.com/docs/resources/foundry/object-views/panel-object-view-in-vertex.png?width=300) | The object's panel beside the graph. One whose title was not well chosen is called `7311dab2-0924-…` | One Reader for a thing, wherever it was pressed. Names are the weak point even with curation |

**One view of an object, many places.** An object has a full page and a panel, and the panel is the same in Vertex, Map and Gaia ([panel views](https://www.palantir.com/docs/foundry/object-views/use-panel-views-in-platform/)). So Palantir splits by what one is doing, not by how a thing looks. None of the pictures shows which row a value came from.

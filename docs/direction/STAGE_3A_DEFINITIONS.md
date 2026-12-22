# Stage 3a: the definition canvas

Proposal, 2026-12-21. Completes the [3a framing](STAGE_3A_FRAMING.md) (decisions 3 and 5 there). The owner had no prior view on this one and asked for ideas; **nothing here was decided then;** sections 3 to 5 were built as a prototype on 2026-12-22 (`/definitions`) to be judged by using it. It is about behaviour, not layout.

## 1. What large ontologies look like

Counted by script from NPD's OWL file (`npd-v2-ql.owl`, `ontop/npd-benchmark`) and the AdventureWorks DDL.

| | NPD ontology | AdventureWorks schema |
| --- | --- | --- |
| Definitions | 342 classes | 71 tables |
| Connected directly to another one | **62 classes** (the other 280 only through the hierarchy, or not at all) | 67 tables |
| Most connected | Company 24, Wellbore 18, Field 14, ProductionLicence 13, Discovery 7 | Product 16, SalesOrderHeader 9, Person 8, Employee 7, SalesPerson 6 |
| Shape of the rest | A hierarchy up to 10 levels deep; `Facility` alone has 32 direct subtypes | A few unconnected tables |

*Tried on NPD 2026-12-22,* converted by Ossie's tool: what it changed is in `docs/DECISIONS.md` on branch `prototype/definition-canvas`. The converter keeps 120 of these links as links; the ends that only restrictions name are lost.

*The same day, on Mondial* (49 concepts over a real database, now the example to look at; NPD is for size): a link is declared once between broad kinds and recorded between narrow ones, so the canvas draws the pairs the data joins, and the declared link once its own ends are there.

(NPD links: object properties with a named domain and range, and `someValuesFrom` restrictions, giving 88 connected pairs. Tables: declared foreign keys.)

Two things follow:

- **A large ontology is mostly a tree with a small connected core.** In NPD, 8 classes take part in 76 of the 88 pairs. Drawing all 342 would mostly draw the tree.
- **The most connected definitions are a good place to start.** In both cases they are recognisably what the store is about: companies, wellbores, fields and licences; products, orders and people.

## 2. What the research says

- **Overview or expansion?** Van Ham and Perer (2009) argue that for a large graph an overview is often irrelevant and unreadable, and propose *search, show context, expand on demand*. Their contexts were around 25 nodes, and each node prints how many neighbours are hidden. KI's instance canvas already works like this.
- **Its known weakness.** Nodes were added by a computed interest score, and it could be hard to see why one had appeared. They also report trouble with orientation. There was no formal user study.
- **Expansion alone is not enough.** The 2018 survey of ontology tools (Dudáš et al.) notes that in a tool with only expansion, getting an overview means opening every class by hand, which is impractical for hundreds. It calls a readable overview of a large ontology an open problem. The exception it singles out, KC-Viz, starts from automatically chosen key concepts.
- **Lists and graphs do different jobs.** An eye-tracking study (Fu, Noy and Storey) found evidence that indented lists are more efficient for searching for information, and graphs for processing it.

Limits: the survey was read in part (its evaluation section was not reached), and the eye-tracking study from its abstract.

## 3. Proposal

**A list for finding, a canvas for understanding.** The same pair KI already has for data, where tables find and the canvas holds.

| | Definitions | Instances |
| --- | --- | --- |
| Find | **Catalogue:** every concept or dataset, as an indented tree by supertype, with search | Table |
| Understand together | **Definition canvas:** a working set | Instance canvas |
| Understand one | Definition Reader | Reader |

1. **The canvas is a working set.** Definitions are placed from the catalogue, or by following a link or a supertype.
2. **It does not start empty.** A small input is shown whole. A larger one starts with its **most connected** definitions and the links among them. KI says that is the reason ("most connected"), never "most important": it is a count anyone can check, and it needs no curation.
3. **Each mark says how much is not shown:** "Company · 23 more links".
4. **Everything added has a visible reason:** the person placed it, followed something to it, or it was in the starting set. No hidden score.
5. **The hierarchy lives mainly in the catalogue.** On the canvas a supertype is drawn only between definitions that are both placed. Links inherited from a supertype are listed in the Reader as inherited, and are not drawn again for every subtype.
6. **Without an ontology, the same rules apply to tables.** Today's schema ring is the "small input" case.

7. **A name shared by two definitions is told apart by where it comes from.** 18 names in NPD belong to two classes each, from different vocabularies; `ProductionLicence` is one of them.

The size at which "small" ends is for the prototype to find. About 25 to 30 is the starting guess: it would show Chinook, CTM and the Unity demo's ontology whole, and not AdventureWorks or NPD.

## 4. Moving between the two canvases

- **Concept to instances:** opens its table of things. From there a person places the ones they want. Never "place all".
- **Instance to concept:** from the Reader, or from the mark itself. The instance stays placed and selected.
- **Each canvas keeps its own arrangement.**
- **The definition canvas marks the concepts that currently have instances placed**, so each working set explains the other.

## 5. When something isn't connected to data

The framing lists eight grounding states. That is right for the Reader, and too many to tell apart at a glance. Three are enough on a mark:

| On the mark | Meaning | Reasons, given in the Reader |
| --- | --- | --- |
| **A count** | KI read it: 10 things, or a real 0 | Populated directly, or through its subtypes (CTM `Citable`) |
| **Not connected** | The documents don't say where its data is | No mapping supplied; the mapping leaves it out |
| **Can't be read** | The documents say, but KI could not | Unsupported expression; identifier is not a verified key; defined by a rule KI doesn't run; no access to the database |

The second is a fact about the documents, the third a limit of KI or of the data. Neither is ever shown as 0.

**This settles partial acceptance.** KI loads every document that is well formed, and marks the parts it could not read. It refuses a file only when it cannot tell what the file says: broken syntax, an unsupported revision, or references that lead nowhere. A concept whose identity fails takes its own things and the links that depend on them with it, and nothing else. Under this rule one unsupported filter would no longer have rejected the whole NVIDIA draft.

## 6. For the prototype

What cannot be settled on paper, to be tried on NPD (size) and the NVIDIA export (no names):

- Does the most-connected start orient someone who has never seen the ontology?
- Where does "small" end?
- Do the "more links" counts invite following, or read as noise?
- Is a tree beside a canvas one place, or two?

## Sources

- [van Ham and Perer 2009](https://aviz.fr/wiki/uploads/Teaching2015/SearchShowContextArticle.pdf), "Search, Show Context, Expand on Demand"
- [Dudáš, Lohmann, Svátek and Pavlov 2018](https://www.maxapress.com/article/doi/10.1017/S0269888918000073), "Ontology visualization methods and tools"
- [Fu, Noy and Storey](https://semantic-web-journal.net/node/770), "Eye Tracking the User Experience"

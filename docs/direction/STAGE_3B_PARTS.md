# Stage 3b: things that belong to other things

For discussion, 2026-12-21. Fills the second gap in the [review](REVIEW.md). **Decided 2026-12-22:** linked things are shown in place (section 7), and items that only lead somewhere start folded (section 4). The rest is proposed.

## 1. The question

Some things only make sense through another thing: a line on an invoice, a finding in a judgment, a phrase in a note. Do they get marks of their own, what are they called, and what happens to them when their owner is placed?

## 2. They are not all alike

| | Example | What it is to a person | Has its own address? | Pointed at by others? |
| --- | --- | --- | --- | --- |
| **Item** | CTM `Citation`; `SalesOrderDetail` | A step on the way to something else | No: owner + number | No |
| **Component** | CTM `Finding` | Worth looking at by itself; has an outcome and evidence | Yes | Yes: other findings can cite it |
| **Fragment** | CTM `Span` | Meaningless outside its text, but shared | Yes | Yes: one span is cited 399 times |
| **Detail over time** | `ProductListPriceHistory`; `EmailAddress` | A property that has several values | No: owner + date or number | No |

## 3. What KI can know

**Ossie has no "part of".** A finding's link to its judgment looks exactly like an album's link to its artist. Only KI's own annotations `ki:part_of` and `ki:ordered_list` say more, and no real export carries annotations. So anything that depends on them fails the curation test.

**Structure does say two things**, for any input:

1. **Can it be identified without its owner?** If its identifier includes another thing, no.
2. **Does anything point at it?**

Counted in AdventureWorks from its DDL: 23 of 71 tables have a composite key. In 12 the key is only references (connections). In the other 11 it is an owner plus something of its own: two sets of order lines, six histories, two contact details and one routing step. **Nothing points at any of the 11.** Chinook has none; `InvoiceLine` has its own key, and nothing points at it either.

What structure can't tell: that a finding is *part of* a judgment. It looks like an ordinary thing with a link, and showing it that way is not wrong, only less helpful.

### Why Ossie has no "part of", and what others do

Nothing in the specification explains the absence; no discussion of it was found in the project. The likely reason, inferred: Ossie's ontology treats every fact as a relationship with roles, in the style of Object-Role Modeling, and that tradition doesn't make parthood special either.

| Approach | How it says "part of" |
| --- | --- |
| **OWL** | It doesn't. A W3C note says so, and recommends defining an ordinary `partOf` property that is transitive |
| **Object-Role Modeling** | An ordinary relationship, with constraints on it |
| **UML** | Built in: a white diamond for a shared part, a black one for a part with a single owner |
| **Entity-relationship modelling** | A *weak entity*, which can't be identified without its owner |
| **Domain-driven design** | An *aggregate*: an order and its lines are one unit, reached through the order |
| **LinkML** | `inlined`: a storage choice, whether the part is written inside its owner |
| **SQL** | Not said, but hinted: the owner's key inside the part's key, or deleting the part with its owner |
| **Palantir** | A *struct*, for a value with several fields; otherwise an ordinary object and link |

Two camps, then. Languages that describe **meaning** leave it to an ordinary relationship, because "part of" covers different things: the W3C note lists containment, membership and constituents among those easily confused with it. Tools that build **software** make it built in, because it decides what is loaded, saved and deleted together.

KI needs neither meaning nor deletion rules. It needs to know **how to show a thing**, and the weak-entity test answers most of that from structure. That is the first of the two questions above.

**Three ways KI could learn more, none needed now:**

1. Read `ki:part_of` when a document has it. Already in the reading contract; CTM can supply it.
2. Recognise an IRI that means "part of", such as schema.org's `isPartOf`. That is declared, not guessed.
3. Propose it to Ossie. CTM is a good worked example.

A relationship merely *named* "part of" is not enough: that would be guessing from names.

## 4. Options

- **A. No marks.** Parts live in their owner's Reader. Tidy, but a finding is the centre of the question CTM's users ask, and it could never be on the canvas beside another.
- **B. Marks like any other,** with a name that includes the owner.
- **C. Drawn inside their owner.** Shows belonging directly. But a span is shared by hundreds of citations and a finding can cite another judgment's finding, so lines would cross borders constantly. It also needs "part of", which KI usually doesn't know.

**Proposed: B, with two refinements.**

1. **An item that only leads somewhere can become the line.** If nothing points at a thing and it links exactly two others, it is folded onto a line between them (decided 2026-12-22: folded from the start, unfolded on request). This narrows the earlier rule, which looked only at the two links. Citations, order lines and invoice lines fold; findings and spans never do.
2. **A detail over time belongs in its owner's Reader,** as a short list. It can still be placed. It is recognised by having an owner in its identifier, nothing pointing at it, and no link to anything else.

## 5. Names

Kind, own identifier, nearest owner: **"Citation · position 1 of Finding …inc.0"**.

- The identifier is shown with its property's name and as recorded. The review said "citation 2 of Finding"; that was wrong. CTM counts from 0, so "citation 2" would be the third, and a number is not always a position.
- Only the nearest owner is on the mark. The whole chain (citation, finding, judgment) is in the Reader.
- Items are listed by their identifier's value. KI calls that an order only when the documents declare one.

## 6. Placing and removing

- Placing an owner never brings its parts. It shows how many there are, as a route.
- Placing a part never brings its owner. The owner is in the name.
- Removing one leaves the other.

## 7. A judgment's findings: contents or separate things?

Two questions that were asked as one.

**Is a finding a thing of its own?** The CTM capture says yes. It has its own address, and 4,995 of 15,973 citations (31%) point at a finding. It must be possible to place one, and to land on one from elsewhere.

**How does its judgment show it?** Either as a count that leads elsewhere, or listed in place, each opening to show what it holds. There are 12,006 findings for 4,199 judgments, about three each, so a list is short on average; the largest number is not recorded here.

**What the references do:**

- **Palantir, Object View:** linked objects are grouped by link type, their properties can be previewed in place, and any can be opened by itself. This applies to every link, with no "part of" needed.
- **Palantir, Vertex:** an object that backs a link is drawn as the edge, and selecting the edge shows its properties. That is folding. The page describes no way to turn it back into a node; KI would allow that.
- **Domain-driven design:** parts are reached only through their owner. That does not fit here, since other findings cite a finding directly.
- **KI today:** [walk A](../TRAVERSAL_REVIEW.md) went from a judgment to its clause, two facts and their note sentences in 18 clicks, partly because every step replaced the last in the Reader. In walk B, the evidence row was a stop between a finding and its text.

**Decided 2026-12-22:** a finding is a separate thing, listed in place in its judgment's Reader. The same rule serves every link: grouped, counted, previewed in place, openable by itself. It needs no curation. `ki:part_of`, where declared, only puts that group first and open.

## 8. Beside this

- **One identity, several tables.** In AdventureWorks, `BusinessEntity`, `Person`, `Employee` and `SalesPerson` share one key: four rows, one person. With an ontology that is one mark. In a plain database it is four, since the table is the only kind there is. Accepted for now.
- **Palantir:** a value with several fields and no identity is a *struct*; a relationship with its own data is an object backing a link. In the pages read, there is no "part of" either.

## Sources

- [Simple part-whole relations in OWL ontologies](https://www.w3.org/2001/sw/BestPractices/OEP/SimplePartWhole) (W3C, 2005)
- [A comparison of UML and ORM for data modeling](https://www.orm.net/pdf/orm-emm98.pdf) (Halpin, 1998)
- [LinkML: inlining objects](https://linkml.io/linkml/schemas/inlining.html)
- [Aggregates in domain-driven design](https://www.infoq.com/news/2015/01/aggregates-value-objects-ddd) (InfoQ, 2015)

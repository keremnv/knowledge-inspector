# Evaluation walkthrough

Step 2 of [the ontology draft's Next](ONTOLOGY_FOUNDATION.md#next), 2026-12-07: what KI computes from a reading and a capture (layer 3), walked step by step on the CTM citation and on four hard cases. The rules it suggests are **proposed** below for the reading contract (item 15); none is recorded as a decision yet.

Everything here was run: [format-test/walkthrough.py](format-test/walkthrough.py) over the Ossie test readings ([Chinook](format-test/chinook/ossie/), [CTM](format-test/ctm/ossie/)) with the test evaluator [format-test/ossie_eval.py](format-test/ossie_eval.py), against the local CTM store and scratch copies of Chinook. The script prints identities, keys and lengths, never source text.

## Inputs

- **A capture**: Source's `SourceContext` (session, generation, capture digest) and, per table, its identity verdict (`verified`, `no_declared_key`, `budget_exceeded`, …). Rows are identified by verified primary keys, never by rowid, offset, label or hash ([API contract](../API_CONTRACT.md)).
- **A reading**: an Ossie ontology and mapping, with a digest and an origin (`ki:origin`). The semantic model is written by KI from the capture (tables, keys, declared foreign keys); a supplied one is checked against it.
- **Evaluation** turns the two into **things** (a concept and identifier values), **links** (a relationship and a role tuple) and, for each, its **backing**: the table, the row's verified key and the columns read, in this generation.

## The walk: from a finding to the text it cites, and back

| Step | What the reader sees | What it is | Identity | Backed by |
| --- | --- | --- | --- | --- |
| 1 | Finding `…inclusion#inc.0` | entity, a part (`ki:part_of of_judgment`) | `Finding(ref)` | `finding` row, key `ref` |
| 1a | “is part of” judgment `…inclusion` | facet of the finding | the finding | same `finding` row, column `judgment` |
| 2 | “rests on” 2 citations | list items, key shape 2 | `Citation(holder, position)` | `evidence` rows, key `(holder, position)` |
| 3 | citation 0 “cites” span `note:trec-2022-1@trec2022#s0` | facet of the citation; target kind Span from the mapping | the citation | same `evidence` row, column `span` |
| 3a | the span resolves | entity, a part of its source | `Span(ref)` | `span` row, key `ref` |
| 4 | the span starts at 0, ends before 62, “selects text in” field `text` | facets of the span; the field is a composite reference | the span | same `span` row, columns `start_offset`, `end_offset`, `source`, `field` |
| 4a | the field resolves | entity identified by its source and name | `SourceField(Source(id), name)` | `source_field` row, key `(source, name)` |
| 5 | the selected text | text selector check | — | the field is 620 code points, none beyond the BMP; [0, 62) is in bounds; browser offsets [0, 62) |

Back from the field, every step uses the same identities:

| Step | What the reader sees | Direction |
| --- | --- | --- |
| 6 | the field “has selected” 7 spans | incoming: a count over this capture |
| 7 | the span “is cited by” 399 citations, including citation 0 of `…inc.0` | incoming: a count over this capture |
| 8 | each citation “is evidence of” its finding | outgoing: recorded on the evidence row |

Observations:

- **One row, several facts.** The evidence row backs the citation (the list item) and its `cites` link; the span row backs the span and all four of its facets. Being a thing and being a facet are both read from the row's key, as the key-shape decision says.
- **Names come from the reading.** “rests on”, “is cited by” and “has selected” are the second verbalisations of `Citation.holder`, `Citation.cites` and `Span.in_field`; nothing was generated.
- **Counts going backwards are this capture's.** 399 citations of one span is what these bytes contain, not a property of the span.
- **The composite reference needed no special case.** `(span.source, span.field)` resolves to `SourceField(Source(id), name)` by the nested identifier, the same way a single key resolves.

## Hard cases

**Two readings name one relation differently.** Reading B renames `Album.listed_under` to `credited_to`, with its own verbalisations, over the same rows. For album 1 both readings yield the same role tuple, `(Album 1, Artist 1)`, backed by the same record and columns, `Album` row `(1)`, columns `AlbumId, ArtistId`. KI does not merge the names or choose between them: within a reading, the reading's name; across readings, the backing says that both read one recorded reference.

**An endpoint that does not resolve.** A scratch copy of Chinook with an invoice line whose `TrackId` is 999999 (foreign keys off). The invoice line is still a thing, its other facets stand, and one link is reported: `InvoiceLine.lists_track: no Track (999999) in this capture`, backed by `InvoiceLine` row `(99999)`. Both real stores have no unresolved links (Chinook 0; CTM 0 of 52,239 links and objects).

**A refreshed capture.** A scratch copy with four changes: track 1 moved to album 2, artist 1 renamed, one playlist entry and one invoice line deleted. Compared by identity under the same reading:

| Change | Reported as |
| --- | --- |
| Track 1 moved to album 2 | `Track.on_album` **changed** (Album 1 → Album 2); Track 1 is the same thing in both |
| Artist 1 renamed | `Artist.name` **changed** |
| Playlist entry deleted | `Playlist.includes` (Playlist 1, Track 3402) **gone** |
| Invoice line deleted | the thing `InvoiceLine 2240` and its four facets **gone** |

With whole tuples as identities, the two moves read as one link gone and another come. The reading already says these relationships are many-to-one, so the first roles identify the link and the last one is its value; that is what makes “changed” possible.

**A table whose identity is not verified** was not run: Source already refuses handles for such tables (`no_declared_key`, `budget_exceeded`, `invalid`). One case surfaced instead: the CTM test reading identifies `Record` by `records.id`, which is UNIQUE but not the primary key (`seq`). Source verifies only primary keys.

## Proposed rules for the reading contract

1. **Things.** A thing is a concept and its identifier values. Its identifier must map to the table's verified primary key in this capture; otherwise the thing is not created and the reason is the table's identity verdict.
2. **Backing.** Every thing and link carries what backs it: table, verified key and columns read, in this generation. Two readings that back a link with the same record and columns read one recorded fact; names stay per reading.
3. **Link identity follows the reading's multiplicity.** A ManyToOne or OneToOne link is identified by all roles but the last, and the last is its value; any other link by its whole tuple. A facet is therefore identified by its entity (key shape 1) and a connection by its pair (key shape 3).
4. **Resolution, per entity role**: *resolved* (a thing with that identity exists in this capture), *unresolved* (none; the recorded value is shown and the link kept), or *unknown* (the target table's identity is not verified, or a budget ran out). Never dropped, never matched by label.
5. **Direction.** Outgoing is what the backing row records. Incoming is a count over this capture, labelled as such.
6. **Generations.** A result belongs to one reading digest and one capture context. A new capture is evaluated afresh; things and links are matched across captures only by identity (rule 3), so a comparison can say gone, came or changed. Handles and groundings are never carried over.
7. **Parts and lists.** A part (`ki:part_of`) is a thing with a mandatory owner facet. A list item is a thing identified by owner and position (`ki:ordered_list`); order and count are this capture's.
8. **Text selection** as in the draft: check the field's identity, the bounds in code points and the full value, then convert to browser offsets; otherwise say why selection is unavailable.

## Open

- **Identity by a unique key that is not the primary key** (CTM `records.id`). Either Source verifies declared unique keys as it verifies primary keys, or a reading must identify by the primary key.
- **Duplicates under set semantics.** Neither store produced a link backed by two rows; a keyless or duplicated source is where it would occur (sql_orient's `g_edges` keeps duplicates). Rule 2 allows a link several backings; whether they are shown as one link or several is item 15's.
- **Comparing captures** is shown here to be cheap, but Source v1 has no refresh (`browser_refresh: false`); whether KI offers a comparison is a product question.

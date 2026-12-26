# Interface decisions

Owner decisions about how the interface speaks and shows values, recorded so they can be revisited. Earlier
owner decisions (O1–O21) are cited in the code, tests and `API_CONTRACT.md` where they apply.

## 2026-11-26 · Exceptions in labels, not sentences

**The rule.** The interface speaks only about exceptions, only where they happen, in labels. Normal states are
silent. Standing truths are said once.

Explanatory prose had spread through the Source UI (about two dozen note and limitation elements). It falls into
three kinds:

| Kind | Examples | What it becomes |
|---|---|---|
| A standing truth, repeated on every record | "Source grounding supports addressability, not independent factual verification or semantic endorsement."; "Historical enforcement is not established."; "Fixed capture. A new capture requires an operator restart …" | Said **once**, in one place (capture details or an "about this view" panel), not per record. |
| A description of absence or normality | "none declared"; "No rows in this capture reference this record through applies · record; claim · record; …" | **Silence**: the line is left out, or a count column shows 0. |
| An exception the reader would otherwise misread | a count unavailable because a query limit was reached; a reference with no matching record; an identity that could not be verified; an invalid declaration | **Kept**, as a short label in place ("count unavailable", "no matching record"), with the reason under details. Never removed: unavailable or not checked is never zero. |

**Status.** Decided. Applied so far to the JSON value view (no note under the value). The rest is to be applied
in the traversal redesign, which inventories every such sentence.

## 2026-11-26 · TEXT shown as its characters

A TEXT value is shown as its characters, not as a quoted, JSON-escaped string: `sex == "male" and hypogonadism`,
not `"sex == \"male\" and hypogonadism"`. What the quotes used to make visible is shown another way:
- the empty TEXT is marked `empty`; spaces at either end are shown as `␣` and marked;
- characters a reader cannot see (controls, separators, zero-width and bidirectional characters) are shown as their
  escape (`\n`, `\u200B`) and marked;
- NULL keeps its own style (muted, italic), so the TEXT "NULL" and a NULL do not look alike; the TEXT "5" and the
  INTEGER 5 differ by storage class style;
- in the Reader, lines break as written and a long TEXT is shortened until "show all"; in a table cell a line break
  is a marked `\n` on one line;
- "value details" keeps the exact TEXT, quoted. Record names and keys keep their quoted form (O17).

## 2026-11-26 · A special rendering only where a value's form can be checked exactly

A value gets a rendering of its own only when its form can be checked exactly, never guessed from a column name or
a pattern. For now, text only: plain text, multi-line or long text, and a JSON object or array (strict parse). URLs,
dates, Markdown and "looks like code" stay text. Links between records come from declared foreign keys, not from
recognising an identifier. Images and other media are not supported.

## 2026-11-26 · Following records

Following a declared reference leaves the same trail whichever way it runs. Before this, an outgoing reference (a
dotted value) opened its target in the Reader and drew the connection, while an incoming one opened the child table
in Tables, and choosing the row cleared Reader Back and drew nothing. The review behind this decision, with its
walks and screenshots, is `docs/TRAVERSAL_REVIEW.md`.

**The model.** Left shows sets of rows; right shows one thing. A set is a whole table, a filtered table, or the rows
related to one record through one declaration. A person can predict where they land: one verified record opens in
the Reader, a choice among rows opens in Tables, and Back restores the workspace they just left.

1. **The canvas draws the path, in both directions.** Following a reference places both records and draws the exact
   observation used. Opening a set of several rows has not picked an edge yet; choosing a row in it draws the
   observation from that child to the record that defined the set, even when the Reader has since moved on (back
   at the evidence set after reading a clause, the next row is drawn to the original finding). Inspecting an
   observation leaves the canvas alone; "show connection" draws it on request. `?placement=explicit` still only
   navigates.
2. **An incoming singleton opens directly, when the row read establishes it.** An exact count of one is enough to
   ask for the row. The child opens in the Reader once the scoped result is complete, holds exactly that row, and the
   row has a verified handle; Tables keeps the set it had. A sole child without a verified key opens in Tables,
   where its values can be read. A group whose count is unavailable stays browsable in Tables. A value that takes
   part in more than one declared reference (`span.source`, in both the reference to `source` and the one to
   `source_field`) lets the person choose the declaration, so both stay reachable.
3. **One Back across both panels.** Every move that changes what is open (a row, a follow, a set, a Find hit, a
   canvas mark, table info, whole table) records the workspace it leaves: the Reader subject, the table scope, its
   Find, sort and window, the selection, and which panels were open. Back restores all of it. A record opened from
   an address is the first restorable state. **whole table** stays its own action, a request to widen the current
   set; Back after it recovers the narrowed set. Filtering, sorting and paging refine the set in place and are not
   steps. *Amended 2026-11-27:* opening the table list from a table is a step too. The list shows the same Back,
   which returns to that table with its filter, sort and page; choosing a table in the list and pressing Back
   returns to the list. This replaces "resume ‹table›", a second way back with its own word.
4. **Nonempty relationships first; exceptions in place.** The Reader lists the incoming declarations that have rows,
   and those whose count is unknown, labelled as such ("count unavailable"). Declarations with an exact zero, and
   the complete list in both directions, are under details. Declaration pages are read one after another; usable
   groups show as they arrive, with a "checking declarations" label until every page has been read, and "coverage
   incomplete" if a page fails. The current record's reads come first, and the rest stops when the person leaves.
   An empty list implies absence only after every page succeeded.
5. **A whole set is the unit of bulk placement, with precise removal.** "keep all" places every row of the set in
   Tables (all pages), not the page shown, and says the scope before it runs ("keep all 2", "keep all 10,106"; no
   total is claimed where none is known). It can be stopped, and reports how far it got ("kept 120 of 10,106 ·
   stopped"). "remove set" takes off exactly what that run contributed: a record already on the canvas before it,
   or reached afterwards by another path, stays. Both sit on the bar under the rows, beside the page size, never on a
   bar of their own, and only where rows can be placed: a view or a table without a key shows no button and no
   sentence about one. When the line above the rows does not already name the cause (the session's record limit),
   the cause stands where the button would be, as a label.

**What this removes.** The Reader's "expand through" list (bulk placement of a group is "keep all" on the set in
Tables); "references · N declared" as a way to navigate (it stays, under details, as the complete list);
"open referenced record" in the reference view (the → target does the same); the separate table Back; the
page-limited "add all" and the table-wide "clear" in the table footer. This supersedes O8.5 (add all limited to the
page shown) and O8.9 (expand through in the Reader).

**What stays for a declaration layer.** Source mode follows physical references. That "evidence · holder" means
"what this finding cites", that eight nullable target columns are one "cites" relationship, and what a span's
offsets select in its note, need declared roles and conventions from whoever produced the data.

**Acceptance.** The review's walk B (finding → evidence through holder → span) leaves three records, two exact
connections, and a Back trail to the starting finding. Walk A takes 14 clicks (18 before). Walk C takes five clicks
to identify the three referring rows (three before): the counts say there is one of each but do not identify them.

**Status.** Decided. Applied in the traversal change.

## 2026-11-27 · One hover per kind of control; the same search in the same place

**Hover.** A control says it can be pressed the same way everywhere, in every theme:
- a bordered chip (tables, table info, Back, close, keep all, the pager): its label and border go to ink; a
  disabled chip fades and does not answer;
- a borderless control (a row, a list item, the Reader's action bar, a dotted value): a tint of ink laid over
  whatever surface it is on, never a fixed theme colour, which vanished where the panel and canvas colours are
  nearly or exactly equal (dark theme, the schema view). A selected row keeps a stronger tint;
- a text control ("show all", a disclosure label, a sortable column): muted to ink.

**Search.** The table list and a table share the panel's structure: header, then one search box directly under it,
then the rows. The list's count ("25 tables · 9 views") is the header's caption, not a paragraph. A table's filter
is a search box like the list's: it runs when typing pauses (Enter runs it at once), with no separate "filter"
button and no "press enter to filter" state hiding the rows.

**Precise lookup hidden.** Column, match case and exact primary key lookup are hidden from the interface for now.
The code and the server contract stay; the tests that keep them working turn them on with a local flag.

**Status.** Decided. Applied in the chrome consistency change.

## 2026-11-28 · One cause, one label, on what it belongs to

**The rule.** A cause is a reason something cannot be done: a view, no primary key, the session's record limit.
Each cause gets one fixed short label, said once per panel, on the thing it describes, and one sentence under
details that says what follows from it. What follows is never appended to the label.

**Example.** A view (`link`) now says its cause three times in three wordings: above the rows ("computed view output
· positions apply to this page only"), in table info ("computed view output · rows stay on this page", then a
sentence), and in a row's identity details ("… Computed output; lineage not recorded."). Under the rule the label
sits on the table, beside its name ("link · view"); the details sentence says once that a view's rows have no record
identity, so they cannot be placed and a row's position holds only on its page. "positions apply to this page only"
and "rows stay on this page" stop being suffixes and live only in that sentence.

It narrows "Exceptions in labels, not sentences" (2026-11-26): that rule says where exceptions are spoken; this one
says how often and in what words.

**Status.** Decided. To be applied in the prose cleanup, with the copy inventory in `docs/TRAVERSAL_REVIEW.md`
section 8.

## 2026-11-28 · The table header and its words

**Sorting.** Sorting showed only as an arrow on the sorted column and an "unsort" chip in the header bar. In a
table wider than the panel the sorted column could be out of view (`span` sorted by `start_offset`), so nothing
visible said the rows were sorted, and the chip squeezed the table name to one letter.
- **The order is said in the footer,** with the rows it orders: "rows 1–50 · by start_offset ↑ · more available".
- **No unsort chip.** A header's third press undoes the order. Each header says what its next press does, on
  hover: "sort by start_offset, ascending", then "…, descending", then "stop sorting by start_offset". A hovered
  unsorted header shows the ascending arrow faintly. The arrow keeps its place when a column is unsorted, so
  sorting never moves the columns; it is not spoken (the header's sort state is).

**The table name is never squeezed.** Past its least width, the header's buttons wrap to a second line.

**Three words, one meaning each.** *Find* searches every table (the canvas's find). *Filter* narrows the list on
show: "filter tables…" on the table list, "filter span…" in a table. *Show* chooses what the canvas draws: the
canvas's show/hide control, which was called "filter", is now "show" (Source only; World's canvas is unchanged).
*Amended 2026-11-28:* four words. Once column conditions exist the text box is a search and the conditions are the
filters, so: *find* searches every table (the canvas's find); *search* is text in the list in front of you ("search
tables…", "search span…"); *filter* is conditions on columns ("+ filter", chips); *show* chooses what the canvas
draws.

**Name by** moves from the header bar to the bottom bar, between rows per page and keep all: a setting of the rows
on show, where rows are placed.

**A row's button is named by its record,** as the canvas names it ("span note:trec-2022-1@trec2022#s0", or the
"name by" value), not "Inspect row 1". A row without a verified key is named by its position ("row 3").

**One clear per search box:** the labelled "clear", not also the browser's own ×.

**Tried and taken back:** a line above the rows naming the order, with "unsort" beside it; and a darkened edge on
the side of the row table that had more columns beyond it.

**Status.** Decided. Applied in the table header change.

## 2026-11-28 · What a person filters in the interface, and what they ask an agent

**The principle.** The interface answers questions a person asks by pointing; an agent answers questions they have
to phrase. The line follows how a question is asked, not how hard the query behind it is: "what connects these two
records" is a hard query asked by selecting two records, so it belongs in the interface; "outcome is met or position
is over 3" is easy SQL that has to be phrased, so it belongs to an agent. KI is casual and relationship-first, and
most people in 2026 will put a phrased question to an agent; anyone can still write SQL against the file themselves.
KI hosts no query box.

**A filter belongs in the interface when all four hold:**
1. it is built by pointing or choosing (a column, an operator, a value in view, a record), with no syntax;
2. it reads back as a short sentence of chips, one condition each, so the set on show is always legible;
3. it narrows the set in view: one table, or one related set, at most one declared step away;
4. its answer can say how complete it is (complete, a page of more, unavailable), never a silent "none".

That covers column conditions (below) and the relationship filters in `ROADMAP.md`. It leaves to an agent: OR
across columns and nested groups; aggregation; paths longer than one step and comparisons between tables; computed
values and date arithmetic. Facets (counts of each value in a column) are set aside: they would need their own space
and a query per column.

**What KI owes the agent side.** A way to hand results back: an agent's answer opens as a set, like a filtered
table ("from a query · 12 rows"), with the query under details; KI verifies each row, gives it a record identity
and reports rows it could not find. And something an agent can read to understand the store (tables, declared
references, later the declaration layer). Both are in `ROADMAP.md`.

### Column filtering

**The set is one sentence.** A chip row under the search box states the set on show. Its first chip says where
the set comes from (none for a whole table; "referencing F1 through holder" for a related set, whose × does what
"whole table" did; "from a query · 12 rows" for an agent's result). The next chips are column conditions. The search
box is one more condition: contains, anywhere in the row. Sorting, paging and keep all act on the set; the footer
says its size.

**Conditions.** A condition is a column, an operator and a value. All conditions must hold. OR exists only within
one column, as "is any of". Operators: contains, does not contain, is, is not, is any of, < ≤ > ≥, is empty, is not
empty. There are no groups: anything more is an agent's question. At most 8 conditions.

**"is not" includes empty values.** "outcome is not met" keeps rows where `outcome` is empty (NULL), as a casual
reader expects; the chip says so ("is not met, or empty"). "does not contain" likewise.

**Building a condition.** "+ filter" lists the columns; choosing one makes a chip and opens a popover with the
operators that fit and a value field ("is any of" takes several values; "is empty" none). Enter or clicking away
applies it, after the same pause as the search box; Esc cancels a new chip; pressing a chip edits it. The column
menu's "filter by this column" starts from that column. Value suggestions are left out with facets.

**The column menu** replaces the header's hidden sort cycle and the "name by" dropdown: sort ascending, sort
descending, stop sorting, filter by this column, name records by this, hide column. With "name by" gone from the
bar under the rows, the pager and that bar become one footer.

**Limitations on what they belong to.** A condition that could not compare some rows says so on its chip; a capped
count says so in the footer; a filter over its budget says "narrow it", never "no matches".

**Back.** Adding, editing or removing a chip refines the set in place and is not a step. Opening a related set or
an agent's result is a step. Back restores the whole sentence.

**Server.** One new search mode taking a flat list of conditions and the search text, under today's budgets,
completion rules and refusals. The hidden precise lookup interface goes ("the exact key" is "ref is …").

**Types.** Values are compared only with values of the same kind, never converted: text with text, numbers
with numbers. "position is 3" finds a TEXT `'3'` and an INTEGER 3 alike, each by its own comparison; "position >
1" compares numbers only, so a TEXT `'3'` is not compared, and the chip says how many rows were not ("position > 1 ·
1 not compared"). A value that names no number orders text by code point, so ISO dates stored as text order as dates.
BLOBs are compared only by "is empty" and "is not empty". "is empty" means NULL or the empty text.

**Count.** The footer says how many rows match, up to 10,000 ("312", "10,000+"); a count that does not finish is
said to be unavailable, never 0.

**Related sets with conditions:** later; for now a related set's or a query's chip stands alone.

**As built (step 2).** A condition is edited where its chip stands, with no frame: the chip opens into its column,
operator and value, and "+ filter" opens a new one at the end of the row. Chips are the bordered chip (table info,
keep all): one control height for fields, chips, buttons and selects (`--control-height`). The search box's clear is
an × inside the field, so the field keeps its width while typing, and "+ filter" keeps its place beside it. Rows
underline only where the search text was found; the conditions are said by the chips. With no chips, the search box
alone still sends the literal search, so the footer shows a count only once there is a condition.

**Motion.** By the motion grammar (`src/styles/motion.ts`): a chip coming into force *emits*, opacity only, with no
travel, since moving would read as the row moving (`.motion-emit--fade`); the editor opening is *hold*, immediate,
because it answers the pointer directly; the rows do not move. Removing a chip is immediate: its place is taken by
the reflow at once, so a fading copy would stand where nothing is.

**As built (step 3).** A column's header opens its menu (the shared menu, "Panel controls"): sort ascending, sort
descending, stop sorting (once sorted), filter by the column (a new condition on it, focus in its value), name records
by it (a check; only where rows can be placed; the header's "name" tag says the choice), hide column (not the last
one). There is no repeated press with a hidden meaning. Hidden columns come back from a last header cell, "2 hidden ▾",
which lists them ("show note", "show all"); hiding is a display setting of that table in this tab, kept across visits,
not a Back step, and the search still looks in hidden columns (said on that cell). One footer: ‹ › (named "previous
rows", "next rows"), which rows these are ("1–50 of 312 · by record ↑"), and the page size. A greyed › says there is no
next page, so "more available", "end" and "no more matches" are gone, as are the words "rows" and "matches"; the one
exception said is a search stopped at its bound ("bounded results"). Keep all is hidden until it is reworked (ROADMAP).

**Status.** Decided (types and the count on 2026-11-28; step 3 on 2026-11-28). The server mode is in `API_CONTRACT.md`,
"Column filter"; the chips, "+ filter", the column menu and the single footer are applied.


## 2026-11-28 · Panel controls: one drawing, two sizes, a gallery

**The question.** Panel buttons had drifted from each other: filled with the canvas colour (a pale box on the grey
table panel, invisible on the reader, which is canvas-coloured), the reader's back and close 22px beside the table's
26px, the reader's type label drawn as a button though nothing presses it, and the dropdowns left to the browser,
unlike anything around them.

**The rule.**

- **The canvas is its own case.** Its chrome is lettering until the pointer approaches, when the box lights up
  (`worldOverlayChrome.css`). Panels are not: a panel command always shows its faint box. A box that appears only
  on hover makes sense on an open field, not in a dense column. The one panel exception is the chip (below).
- **Drawing.** A faint box (1px rule), no fill, muted label. Under the pointer the label and the box go to ink: the
  box lifts. The current or pressed one is in ink with a 1px underline. Focus is a 2px ink ring inside the box.
  Disabled fades to 42% and does not answer.
- **Apart, not merged.** Neighbouring buttons stand 6px apart; no strips.
- **Fields are wells.** What you type into keeps the canvas fill, which says "type here". What you press, including a
  menu button, has none.
- **Two sizes.** Canvas chrome: 28–30px, body type. Panels: 26px (`--control-height`), label type, so a panel's
  buttons stand as tall as its search field and do not outweigh the rows.
- **The controls** (`src/ui/controls.tsx`, drawn by `controls.css`; every panel builds from these):
  - *Button*: a command; with `pressed`, a toggle. An icon button is a 26px square (×, ‹, ›).
  - *Menu button*: replaces the browser's dropdown. Says its choice ("50 rows ▾", "name by key ▾") and opens the menu.
  - *Menu*: the shared floating list: 26px items, a tint of ink under the pointer (a list item), ✓ on the chosen one;
    arrow keys, Home, End and a typed letter move, Enter chooses, Escape gives focus back; it emits with the rise and
    absorbs; it floats above the panel so nothing clips it. The column menu (step 3) is this menu.
  - *Field*: 26px, canvas fill, border to ink on focus, its clear inside it.
  - *Chip*: drawn as the canvas draws its chrome, because a chip is a word of a sentence, not a command: lettering at
    rest (words in ink, a muted ×), and the faint box lifts when the pointer or focus reaches it, on emit, leaving on
    absorb. Space between chips, no joining word. (An edge-label plate was considered and set aside: on a panel its
    knockout fill is a field's fill, and its outline means "mechanical" on the map.)
- **Not buttons:** rows, list items, dotted value links, disclosures, and the reader's full-width reveal | remove bar
  keep their hover (2026-11-27). The reader's type is a reading: lettering, no box.
- **Motion.** Hover is hold (~90ms). The menu and a new condition emit with the rise; a chip arriving emits (opacity
  only); a chip removed absorbs (`.motion-absorb--fade`).

**The filter row.** A new condition opens under the search row, above the chips, beside the "+ filter" that opened
it. Pressing "+ filter" while one is open keeps it open; clicking away cancels it and leaves focus where the click
went.

**The gallery.** `/controls` shows every control in every state, on both panel surfaces, in either theme, and the
filter row to try (`src/ui/ControlsGallery.tsx`).

**Amends** "One hover per kind of control" (2026-11-27) only by adding the menu and the chip; its hover rules stand.

**Status.** Decided and applied: the panels' dropdowns are menu buttons (rows per page, name by, canvas and field
placement, the condition's column and operator), the search fields are the panel field, close, back and the bar's
actions are Buttons, and the chips are Chips. One drawing remains for every panel control, `src/ui/controls.css`
(`panelChrome.css` is gone). The precise lookup's controls, hidden behind a flag, keep the browser's own. Next: the
column menu and the single footer.

## 2026-11-28 · Prose cleanup: where things are said, in what words

Applies "Exceptions in labels, not sentences" and "One cause, one label, on what it belongs to" to the copy
inventory (`docs/TRAVERSAL_REVIEW.md` section 8).

- **A standing truth is said once, where its subject is,** not in a general help page:
  - truths about connections (what a drawn line means, what is not drawn, that hiding changes only the display)
    with the canvas's show band;
  - truths about identity and declarations (what "verified identity" and "resolved" mean, that historical
    enforcement is not established, declared type versus stored class) with the schema view;
  - truths about the capture (fixed capture, time basis) with capture details.
- **Labels are plain lowercase words,** in the product's register: "no matching record", "several matching
  records", "declaration not verified". Not jargon or capitals ("Dangling in capture", "Invalid FK").
- **Reasons are under disclosures only.** A reason is never said only in a hover title, which keyboard and touch
  users do not see; a title may repeat what a label or disclosure already says.
- **Precise lookup's help text** is left as it is while its controls are hidden.
- **Process.** A copy table comes first: every current sentence, what it becomes (a label, silence, or once in a
  named place), where it moves, and its details sentence. Kerem approves the words row by row (it lives with the
  controls gallery); then it is applied area by area, each with before and after screenshots.

**Approved.** Kerem approved every row of the copy table as proposed (2026-11-28), including the suggestions on
the rows that asked a question: how search matches is said once in table info (W5); right-click stays a hover title,
as a shortcut (C6); "add a condition to narrow it" (W3); a repeated JSON key gets a "repeated key" label (R1).

**The table is kept as the record** (`src/ui/copyTable.ts`, shown at `/controls#copy`), so the words can be come back
to: applying a row records the change that applied it, and the row keeps the words as they were; a later change of
words updates the row and notes when and why; new copy gets a new row; a row is never deleted.

**Applied** (first pass, 2026-11-28): every row except those kept as they were and those left for later (keep all,
precise lookup). A cause is now its label beside what it describes (a table's beside its name: "link · view"; a
row's in the Reader's caption: "row 3 · view"; a declaration's beside it), with its one sentence under the label's
own disclosure; failures are a label with what follows and the code under "details"; the standing truths are said
once (the show band for connections, the schema view's show band as its legend, capture details in the table list).
Where the build differs slightly from an approved row, the row says so under `revised`. Before and after
screenshots: `docs/prose-cleanup/`.

**Status.** Decided and applied; expected to be revised as the words are used.

## 2026-11-29 · Canvas find: on this canvas, and the canvas list

**The question.** The `find…` box sat in the canvas toolbar beside `schema`, `show` and `separate`, every other
control of which acts on what is drawn on the canvas, yet `find` queried `/source/v1/find` across every table in the
file. Meanwhile, locating a mark already on a crowded canvas had no visible control — only `SourceFieldList`, a hidden
button strip (`Records on canvas`) that popped into the toolbar whenever keyboard focus landed inside it or closed a
Reader opened from the canvas (O9). World already scopes `find` to the field once anything is placed.

**The rule.**
- **Canvas-only, in memory (A2).** Canvas `find` searches only what is placed on the record canvas, with no server
  reads, no query budgets and no skipped tables. `/source/v1/find` stays in the server and `API_CONTRACT.md` for
  agents and tools, and leaves the Source UI.
- **Shown only on a populated record canvas.** `find…` appears in `<Instrument>` once at least one record is placed
  and hides when the canvas is empty or in the schema view (where Tables already offers `search tables…`). Schema-ring
  find is deferred until its pick behaviour is decided.
- **Replaces the hidden canvas list.** Focusing `find…` opens the list immediately even when empty, showing every
  placed record and drawn connection on the canvas; typing narrows it live. `SourceFieldList` is retired. Closing a
  Reader opened from the canvas returns keyboard focus to `find…` (matching World).
- **Records and connections, clearly distinguished.** Placed records come first, then drawn connections under a
  `connections` divider (`child → parent`, with the FK columns beneath it).
- **Matching all loaded cells, ranked.** For a record, matches on display name, table name or key come first; matches
  on any other loaded cell (`recordCells`, skipping NULL and BLOB previews, case-insensitive) follow, showing the
  matched column and a compact snippet on the second line so the reason it matched is visible. Connections match on
  endpoint names, FK columns and table names.
- **Hidden marks stay findable.** Records whose table is hidden in `show`, or connections hidden by `show`, remain in
  the list marked `hidden`. Picking one unhides what was hiding it so it reveals on the canvas.
- **Select and reveal only.** Picking a record or connection selects it, pans/reveals its mark on the canvas, opens
  it in the Reader, and clears the query. Removal stays on `Delete`/`Backspace`, the Reader's `remove` / `hide
  connection`, and right-click on the canvas; options carry no inline `×`.

**Amends** "The table header and its words" (2026-11-28): *find* searches what is on this canvas (not every table);
*search* is text in the list in front of you in Tables; *filter* is conditions on columns; *show* chooses what the
canvas draws. **Supersedes** O8.11 (global find in the UI), O9 (hidden keyboard-only canvas list) and O10 (as-you-type
server find in the UI).

**Status.** Decided and applied.

## 2026-12-01 · Remove reveal and separate from Source UI

**The question.** In Source mode, once a record or connection was on the canvas, the Reader still offered a `reveal` / `reveal connection` button beside `remove` / `hide connection`, and the canvas toolbar offered `separate` (and `undo separate`). Canvas find (`find…`) already reveals any placed mark, and ad-hoc overlap pushing is not a real layout system.

**The rule.**
- **No `reveal` / `reveal connection` button in the Source Reader.** An unplaced verified record offers `show on canvas`; once placed, only `remove` is shown. An undrawn addressable reference offers `show connection`; once drawn, only `hide connection` is shown. Automatic framing on placement, follow and canvas find stays.
- **No `separate` / `undo separate` in the Source toolbar.** Removed for now. Layouts, camera framing and visual presentation of information on the canvas will be tackled as a dedicated research and design section later (second priority after the ontology layer). World's own canvas controls are untouched.

**Status.** Decided and applied.

## 2026-12-01 · Ontology research precedes canvas presentation

Start item 8 with Palantir’s Ontology, CTM’s adaptation and a walkthrough against the captured-source contract. Use the research to decide how a person can enter a store through declared meanings and inspect their grounding. Canvas layouts and overlaps follow as items 13–14. The [foundation draft](ONTOLOGY_FOUNDATION.md) proposes a first design review. Its mappings, interface and declaration extensions are open for discussion.

## 2026-12-07 · Two things only if there are two identities

A row is presented as two things (an entity and a relation occurrence) only when the data gives it two identities. If a declared relation has the same source table and key columns as a declared entity, its occurrence is a **facet of that entity**: the entity's link and values, one mark, with each value still grounded in its row and column and the occurrence's assertion id kept underneath. An occurrence with a key of its own (Chinook `InvoiceLine`, sql_orient `g_edges`, CTM parts) is a **thing**. Chinook: `track_on_album` and `album_listed_under_artist` become facets of track and album; `invoice_line_track` stays an occurrence. (Corrected the same day: CTM `evidence` is an ordered list of its holder, not a thing; see the next entry.) This matches Palantir (foreign-key link against object-backed link) and LinkML (slot against `represents_relationship` class).

This departs from the World contract's "no ownership is inferred": ownership is inferred from equal keys, which is structural and checkable from the declaration, never from names. World mode's lineage predates the public history and is treated as one input, not as an authority. A table declared as the source of two entity kinds is treated as a declaration error until a real store needs it. Presentation and contract only; no code changed yet.

**Status.** Decided; not applied.

## 2026-12-07 · What a relation's key says it is

Extends the previous entry. The shape of an occurrence's key, read from the declaration and the table's real primary key, decides what it is; KI never guesses from names.

1. **The same key as an entity of the same table:** a facet of that entity (Chinook `track_on_album`). Addressed as the entity.
2. **The owner's key plus a position:** an ordered list belonging to the owner (CTM `evidence`, `reads`, `shown`, `requirement_child`). Addressed as owner and item n. CTM gives these rows no address of its own (its `address` table lists records and parts only) and its mapping rule 6 calls them a list as a child table, so a citation is item n of its holder's evidence, not a thing. This corrects the 2026-12-01 draft's emphasis on the citation's composite key.
3. **Exactly its endpoint columns and nothing else:** a connection whose identity is the pair (Chinook `PlaylistTrack`). Addressed by the pair.
4. **A key of its own, or data besides its endpoints:** a thing, an occurrence (Chinook `InvoiceLine`, sql_orient `g_edges`). Addressed by its own key.
5. **No key:** readable and counted, duplicates kept as separate rows, never addressed, linked, restored or given an identity (extends "a keyless row can still be read").

Matches Palantir (1 and 3 link types, 4 object-backed links) and LinkML (1 slot, 2 multivalued ordered slot, 4 `represents_relationship` class). Whether something is a thing is separate from how it is drawn: arity and data decide node or edge (roadmap item 9); a thing may be drawn as an edge with data.

**Status.** Decided; not applied.

## 2026-12-07 · Which way a relation reads

Three directions are kept apart: where a relation is **recorded** (the side holding the reference), what it **means** (A cites B), and where the reader **stands**. For readings, generalising what Source already does:

1. Every relation can be followed from every role, with the same occurrence identity from either end.
2. Where it is recorded is always said. Outgoing is what the holder records (complete for that record; unchanging in CTM). Incoming is what this capture contains, shown as a set with a count over the current bytes.
3. A meaning direction is shown only when the reading declares one (LinkML `SUBJECT`/`OBJECT`, Ossie verbalisations for each reading, names for both ends, CTM's holder to target). Ossie's filing of a relationship under its first role's concept is not a direction. An n-ary relation has no direction, only labelled roles.
4. Names come from the reading, per end. Otherwise the fallback is the relation's name and the role the reader stands in (`album_listed_under_artist · as artist → albums`). KI never generates an English inverse.
5. Arrows have one meaning per level: in Source, where the reference is recorded (as now, `sourceField.ts`); in a reading, the declared direction, or no arrowhead when none is declared. When a declared meaning runs against storage, the Reader says where it is recorded.
6. A relation from a kind to itself is told apart by role names (manager and report, parent and child, later and earlier judgment), not by arrows.

**Status.** Decided; not applied.

## 2026-12-07 · World is replaced by a reading layer over Source

"World" here is three things, treated differently:

- **The shared canvas and Reader engine** in `src/world` (marks, field painting, Reader and table chrome, working set, schema ring), which Source already uses: kept, and moved to a neutral place under roadmap item 10.
- **The `/world/*` read contract and `adapters/world/server.py`:** to be replaced by a reading contract designed from the 2026-12-07 decisions. It was built for a reasoning producer (base and derived relations, derivation, governance, demands and obligations, warrants) whose lineage predates the public history, and its stance (bare referents, every value on an occurrence, no ownership inferred, no key shapes, lists or parts) conflicts with those decisions. Carried over: `prepare_world_from_capture` (a reading evaluated over Source's captured bytes), reading attribution with its digest, "a count of zero in this reading", one identity per occurrence, grounding per value, disclosure of incomplete previews. Chinook's declaration and Expedition are re-expressed as test cases.
- **World as a separate page:** replaced by a reading level inside the Source workspace, so both levels and the bridge between them stay visible (the goal of item 8).

World compatibility is not a design constraint. Order: finish the design, write the reading contract as a specification, then replace the page and adapter. No external producer of `/world/*` is known; one found later needs a deprecation step.

**Status.** Decided; not applied.

## 2026-12-07 · KI chooses among recorded rows by meaning; it never adds them

Stated by layer (see [the draft](ONTOLOGY_FOUNDATION.md#scope-four-layers)):

- **Reading.** A reading's semantic annotations (CTM's link categories, Graphify's confidence, Cairn's edge types, transitive or symmetric flags, a hierarchy of relations) are descriptive data. The format carries them; it need not express rules KI executes.
- **Evaluation.** Evaluating a reading yields only occurrences backed by recorded rows. Selecting among them by annotation is allowed. Deriving occurrences or verdicts from meaning (transitive closure, mirrored symmetric edges, computed statuses such as CTM's current outcome or Cairn's "settled") is not. Multi-hop answers with producer rules, such as CTM's `trace_impact`, come from the producer as sets that KI verifies row by row (item 7); a generic closure in KI would give a second, slightly different answer.
- **Presentation (consequence).** Annotations may filter, group, order and colour recorded occurrences.

A reading's own rules (Ossie `derived_by` and `requires`, LinkML rules) are shown as definitions and not executed; whether KI checks constraints against rows is open.

Test for any feature: is every mark and line backed by a recorded row? Consistent with the README ("does not automate interpretation"; long paths are for SQL or an agent).

The earlier 2026-12-07 entries mention marks and arrows; those are presentation consequences of decisions whose core is the reading and its evaluation, as the draft now states.

**Status.** Decided; not applied.

## 2026-12-07 · One reading format, chosen between LinkML and Ossie by test

KI reads one format. Any description is still accepted at the source, but it arrives through a converter into that format, which keeps its origin: Chinook's declaration, a CTM export from `ctm/ontology.py` (CTM need not rebuild around either format), a schemauto draft, an Auto Ontology or dbt export, a Palantir export, or an agent's graph vocabulary. A need the chosen format cannot express is carried as a KI annotation, not by adding a second format.

The two candidates:

- **LinkML with linkml-map.** Mature, with generators and validators, and the closest match to how CTM declares itself. The binding to existing tables is an add-on (linkml-map, experimental SQL backend).
- **Apache Ossie, ontology plus mapping documents.** Has KI's two levels and the bridge as separate documents (semantic model, ontology, mapping); relationships with n roles, role names, reading-supplied verbalisations and compound identifiers. Auto Ontology, dbt and many BI tools exchange through it, and a Palantir importer exists. Young (spec `0.3.0.dev0`); parser support for standalone mapping documents is not yet available; relationships have set semantics.

The Ossie↔LinkML converters drop Ossie's mappings and `derived_by`, so converting one into the other loses the bridge; the losing format is converted in at the reading level only.

The LinkML test becomes a format test: Chinook and CTM's finding → evidence → span path written in both, each need scored as native, by an agreed annotation, or not expressible. The better score on key shapes, roles, the binding to tables and text selectors decides. Maturity is not a criterion: both formats will change while KI matures.

Reason: readings will mostly be generated by a producer or drafted by a tool, rarely written by hand; one format keeps evaluation single.

Amended the same day: first recorded as "LinkML is the reading format", before Ossie's ontology and mapping specification was read.

**Status.** Decided; not applied.

## 2026-12-07 · Ossie is the reading format

Outcome of the format test ([results](format-test/README.md)). Chinook and CTM's finding → evidence → span path were written in both candidates and both bridges were run over the stores, with identical populations. Ossie (semantic model, ontology, mapping documents) scores higher on all four deciding rows: key shapes (connections native; LinkML's obvious many-to-many dropped rows silently), roles (role names, n roles, a verbalisation per direction), the binding to tables (every link traced to its row; composite-key references and several target kinds native, which LinkML cannot express or must compute) and text selectors (the field is a real reference).

What KI adds on top of Ossie, carried into the reading contract (item 15):

- **Annotations** in a `ki:` namespace: `ki:origin`, `ki:label`, `ki:part_of`, `ki:ordered_list`, `ki:text_selector` (unit, end exclusive, field binding).
- **Checks Ossie's validator does not make:** the concept of a mapped object against the role it fills; fields inside filtered expressions.
- **The evaluator:** plain, optionally filtered field references only, each link keeping the rows that back it. Computed expressions, metrics, `derived_by` and `requires` are shown as definitions, not evaluated.
- **The semantic model is KI's to write** from the capture (tables, primary and unique keys, declared foreign keys), so a reading supplies the ontology and the mapping; a supplied semantic model is checked against the capture.
- **Key shape 5** (no key) stays a Source fact; Ossie relationships are sets.

LinkML readings, and CTM if it adopts LinkML for its own declaration, come in through the Ossie converters at the reading level. The decision is reopened if sql_orient or a Cairn store cannot be expressed, or if Ossie's ontology layer changes incompatibly.

**Status.** Decided; not applied.

## 2026-12-07 · How a reading is evaluated over a capture

From the [evaluation walkthrough](EVALUATION_WALKTHROUGH.md), which walked CTM's citation path both ways and four hard cases over the Ossie test readings.

1. **Things.** A thing is a concept and its identifier values. Its identifier maps to a key Source has verified in this capture: the primary key, or a declared unique key (below). Otherwise the thing is not created, and the reason is the table's identity verdict.
2. **Backing.** Every thing and link carries what backs it: table, verified key and the columns read, in this generation. Two readings that back a link with the same record and columns read one recorded fact; names stay per reading.
3. **Link identity follows the reading's multiplicity.** A ManyToOne or OneToOne link is identified by all roles but the last, which is its value; any other link by its whole tuple. A facet is identified by its entity (key shape 1), a connection by its pair (key shape 3), and a changed value is the same link changed.
4. **Resolution, per entity role:** *resolved* (a thing with that identity exists in this capture), *unresolved* (none; the recorded value is shown and the link kept) or *unknown* (the target table's identity is not verified, or a budget ran out). Never dropped, never matched by label.
5. **Direction.** Outgoing is what the backing row records. Incoming is a count over this capture, labelled as such.
6. **Generations.** A result belongs to one reading digest and one capture context. A new capture is evaluated afresh; things and links are matched across captures only by identity. Handles and groundings are never carried over.
7. **Parts and lists.** A part (`ki:part_of`) is a thing with a mandatory owner facet. A list item is a thing identified by owner and position (`ki:ordered_list`); its order and count are this capture's.
8. **Text selection** as in the draft: the field's identity, the bounds in code points and the full value are checked before offsets are converted for the browser; otherwise KI says why selection is unavailable.

Answers to the walkthrough's open questions:

- **Declared unique keys are verified like primary keys.** Source extends verification to declared UNIQUE constraints (same checks, budgets and states), so a reading may identify by a natural key and a reference to a unique column resolves (CTM's `record` columns reference `records(id)`). A Source extension: applied 2026-12-07 (`/search` `mode=unique_key`, `unique_keys` in `/schema`; [API_CONTRACT.md](../API_CONTRACT.md), "Declared unique keys"). Handles stay the primary key's.
- **A link backed by several rows is one link.** Ossie relationships are sets: the link is shown once with "recorded n times", and the Reader lists every backing row. A reading that wants each row counted on its own models it as a thing.
- **No comparison between captures for now.** Rules 3 and 6 keep identities stable across captures, so a comparison can be added later without changing the contract.

**Status.** Decided. Unique-key verification applied in Source; the rest waits for the reading backend (item 15).

## 2026-12-07 · Reading backend: choices made in implementation

Roadmap item 15, step 2 (`adapters/reading/`). The reading contract left these open; each is listed in [READING_CONTRACT.md §8](READING_CONTRACT.md#8-choices-made-in-implementation-2026-12-07).

- **A concept and its supertypes share one identity**, that of the topmost concept declaring `identify_by`. A row read as `Record` and as `Source` is one thing with both concepts, not two.
- **Identifying relationships are links** (`Citation.holder`): a finding's citations are its incoming `Citation.holder` links, read from each citation's row.
- **Values match typed and byte-exact**, as Source matches keys.
- **The catalogue counts a relationship's links and its unresolved links**, so a reading's coverage can be seen without opening every thing.
- **YAML readings need PyYAML; JSON readings need nothing.** The installed application keeps no dependencies.
- **Readings are given as a mapping document**, or a directory holding one, and the ontology is found through the mapping's reference.

Open for the reading level's design (step 3): a link recorded on a connection table's row (`PlaylistTrack`) is recorded on neither end's row, so by rule 5 it is incoming for both. That is what the rule says; whether a person should see it called incoming is a presentation question.

**Status.** Applied.

## 2026-12-08 · Reading level: choices made in the workspace

Roadmap item 15, step 3, first part: the reading level in the Source workspace ([READING_CONTRACT.md §9](READING_CONTRACT.md#9-the-reading-level-in-the-source-workspace-2026-12-08)). Made without review, as asked; each is small to change.

- **One workspace, two levels.** Readings appear as a switch above the tables dock; a thing opens in the same Reader, with the same Back history, as a record.
- **The reading speaks in its own sentences.** Facets and links are shown through the reading's verbalisations; where none parses, the relationship's name, never an invented sentence.
- **"Incoming" is not shown.** A role's links are counted together, split into "on its own row" and "elsewhere" only when both occur. This answers the question left open by the reading backend entry: a connection table's row is elsewhere for both ends.
- **A thing leads to its rows, and a row to its things**, each at its own level.
- **Deferred:** things on the canvas, thing search, label choice.

Second part, next: removing the World page and the `/world/*` adapter.

**Status.** Applied.

## 2026-12-08 · World removed

Roadmap item 15, step 3, second part. With readings served over Source's capture and shown in the Source workspace, the World page and its `/world/*` adapter had no remaining use, and no producer of `/world/*` was known (reading contract §5).

- **Removed:** the World page and the frontend modules only it used; `adapters/world`; the `expedition` and `knowledge-flow` examples and Chinook's World declarations and launcher; the World browser tests (none ran in CI) and the World half of the canvas parity test; the `/world/` development proxy and `VITE_INSPECTOR_ENTRY`.
- **Every path but the development pages (`/sqlite`, `/controls`, `/icon-preview`) opens the Source workspace,** in development as in the installed application.
- **Kept:** the shared canvas and Reader engine in `src/world`, with its World names, until the architecture item (10) moves and renames it; the structural `/sqlite` page and its adapter.
- **World's stylesheets stay, loaded first, as before.** The World page was imported on every page, so Source came to rely on rules in `WorldPage.css`, `WorldCanvas.css` and `ProblemNotice.css` and on their place in the cascade (removing them ran "Album" and "table" together in the catalogue's accessible names). `src/panels/styles.ts` loads them in the World page's order; computed styles of the catalogue, a table and a record match `main` element for element. Sorting the rules Source uses into its own sheets is part of item 10.
- **History stays in git.** Earlier entries here, the traversal review and the performance notes describe World as it was.

**Status.** Applied.

## 2026-12-08 · What a node is (roadmap item 9, first answer)

- **A node on the canvas is a recorded row with a verified identity,** at both levels. The canvas, its memory across captures, connections and canvas find stay as they are.
- **A reading's thing is placed as the rows it is read from.** Its Reader offers "show on canvas" (and "remove") for those rows; a thing read from one row is one mark. A reading adds no marks of its own, so nothing is drawn that a row does not back.
- **Why:** a reading says what rows mean; it is not a second store. Marks of their own would need their own identity across captures, placement memory and connections, which the canvas keeps for records already.
- **Open:** whether a thing read from several rows, or a link recorded on a connection row (`PlaylistTrack`), should one day be drawn as one mark; shapes per kind of row; naming placed records by their thing's name under a reading.

**Status.** Applied. To be replaced for inputs with an ontology by “A mark is an identity” (2026-12-21); still true of the application.

## 2026-12-08 · GPUI: a long-shot native port

Discussed 2026-11-27 (a session held from the CTM folder, not recorded here until now) and again 2026-12-08. Not planned; recorded so the option stays cheap.

- **Only a full port.** GPUI panels with the G6 canvas in an embedded web view (the "middle route") is ruled out: desktop only, weakest on Linux (Wayland embedding, WebKitGTK on NVIDIA). A desktop app that keeps the web frontend would be Tauri instead.
- **Size, estimated from the 2026-12-08 counts** (frontend about 28,900 lines after World's removal): roughly 25,000–32,000 lines of Rust. Canvas-engine logic translates close to 1:1 (8,000–10,000); G6 and AntV G are replaced by our own painting, camera and hit testing (2,000–4,000); views 7,000–9,000; CSS folds into views and a theme (2,000–3,000); the design laws (motion, light, type, graph colours) about 1,800; API types under 1,000; text editing, scrolling, the virtualised table and menus from gpui-component (1,000–3,000). The Playwright tests (8,153 lines) are rewritten for GPUI's harness; the Python service and its tests stay, and the app talks to it over localhost. The development pages are not ported.
- **The design language carries easily.** It is held in code (tokens in `styles/`; mostly followed, as 124 of 144 font sizes go through the scale, though the check the comments named, `scripts/check_field_laws.py`, was never written): greys, Jost and DM Mono, a five-step type scale in rem, one control height, four motion durations with cubic-bezier curves; flex layout, few shadows, no blur. The costs are in machinery, not looks: CSS transitions (71) and presence become explicit animations; focus rings (42 `:focus-visible` rules) and reduced motion are ours to draw and read; text rasterises differently, so the glyph-centring tests are retuned.
- **To check before any start:** whether upstream GPUI exposes elements to screen readers (forks wire AccessKit; KI's design rests on accessible names, focus and announcements, so this decides it); GPUI's grid layout (70 grid rules); antialiased curved and dashed strokes (filaments, selection ants).
- **What keeps it possible now:** roadmap item 16 (remove `d3-force`) and the architecture item (10): logic out of React components, G6 behind an interface of our own.

**Status.** Long shot; nothing scheduled beyond item 16.

## 2026-12-21 · KI never derives a name

From the Ossie direction, [stage 3a §2](direction/STAGE_3A_FRAMING.md#2-working-without-curation).

- **What is shown when nothing names a thing:** its kind, its identifier and a preview of recorded values, each with its property's name (`Invoice 98 · BillingAddress "…"`). Never one value on its own, as if it were the name.
- **A name is shown only when it is declared** in the supplied documents (`ki:label`) **or chosen by the person.** A chosen label is a view setting: it changes what KI displays, never the documents or the data.
- **Why:** Ossie has no standard place to say which value names a thing, and the official Palantir converter does not read a title key, so unnamed things are the normal case. Rules that guess are unsafe: a unique text column exists in 20 of AdventureWorks' 71 tables and none of Chinook's 11, and it also selects card and national ID numbers; the first text column selects a password hash.
- **Accepted cost:** uncurated data looks plainer.
- **Open:** where chosen labels are kept (KI has no saved projects), for stage 4.

**Status.** Decided. On definitions only what the documents declare is shown. For things not applied: they have no interface yet.

## 2026-12-21 · A mark is an identity, at the ontology's level

Replaces the first two points of “What a node is” (2026-12-08) for inputs that have an ontology. From [stage 3a §4](direction/STAGE_3A_FRAMING.md#4-the-bridge-including-when-it-fails).

- **What is placed on the instance canvas is a thing,** not the rows it is read from. A CTM judgment read from a `records` row and a `judgment` row is one mark.
- **Rows are reached through tables and the Reader,** which lists every row a thing is read from. The canvas is closer to the ontology; the low-level view of the data belongs to tables.
- **Without an ontology a mark is a row,** as now: the table is the only kind there is.
- **Every thing is still backed by recorded rows.** Nothing appears that no row backs.
- **Why:** it extends “two things only if there are two identities” (2026-12-07) from relations to marks. Palantir does the same: graph nodes are objects, and one object type can be backed by several datasources joined on its primary key.
- **Consequence for the canvas engine:** placement, memory and connections are keyed by a thing's identity. The reading contract's thing `id` is already stable across captures, but it includes the reading's digest, so any edit to the documents would change every `id` and lose the arrangement. Stage 4 needs an identity that survives an edit.
- **Rows without a thing can still be placed, visibly as rows.** This covers a row that no concept reads (Chinook's `Genre`) and a row whose thing was rejected (an unverified identity). Supplying an ontology never takes away something a person could do without one; real ontologies are often partial, and KI does not control what it is given.

**Status.** Decided; not applied. Things have no canvas yet.

## 2026-12-21 · One ontology at a time

From [stage 3d](direction/STAGE_3_DEFAULTS.md#3d-several-ontologies-over-the-same-data). When several ontologies describe the same data, a person looks through one at a time and can switch. Comparing them is left for later.

- **Why:** a mark is a thing in one ontology (the entry above), so two at once would give two marks for one row.

**Status.** Applied on definitions; on `main` since 2026-12-26.

## 2026-12-21 · Showing what a concept is read from

From the [review](direction/REVIEW.md#4-two-proposals-to-fill-the-gaps).

- **The definition Reader always says it, in words:** which table a concept is read from, and which column each property.
- **On the definition canvas it is a command on one concept.** Its tables appear as a visibly different kind of mark, joined by mapping lines. They are not there by default.
- **It works in reverse:** from a table, what reads it.
- **A mapping line can end on a link** as well as on a concept (`PlaylistTrack` grounds “Playlist includes Track”).

**Status.** Applied on definitions, except the last point: a mapping line still goes only from a concept to a table. On `main` since 2026-12-26.

## 2026-12-22 · Linked things are shown in place

From [things that belong to other things](direction/STAGE_3B_PARTS.md#7-a-judgments-findings-contents-or-separate-things).

- **In the Reader, linked things are grouped by link, counted, and can be opened in place** or on their own. This holds for every link, not only for parts.
- **A part is still a thing of its own.** It can be placed, and reached from elsewhere: 31% of CTM's citations point at a finding.
- **`ki:part_of`, where declared, only puts that group first and open.** Nothing depends on it.
- **Accepted cost:** a longer Reader; large groups start closed.

**Status.** Decided; not applied. Things have no Reader of this kind yet.

## 2026-12-22 · Items that only lead somewhere start folded

- **A thing that links exactly two others, with nothing pointing at it, is drawn as the line between them** (a CTM citation, a Chinook invoice line). It is found from structure alone.
- **Unfolding is one action,** and a folded line looks different from a plain one, because the item can hold values of its own (an invoice line's quantity).
- **Why:** people pass through these on the way to something else, and Palantir's graph draws them the same way.
- **Open:** what a folded line looks like, for the [visual identity](direction/VISUAL_IDENTITY.md).

**Status.** Built, and off since 2026-12-23 (“Folding is off”, below). If and how it comes back is open.

## 2026-12-22 · Round is meaning, square is storage

From the [visual identity](direction/VISUAL_IDENTITY.md).

- **Concepts and things are round; tables and rows are square,** with sharp corners.
- **An outline is a kind; a solid mark is one of them.**
- **So lines explain themselves:** round to round is a link, square to square a join, round to square a mapping to the data.
- **A plain database is therefore square.** The owner agreed, and may change it after seeing it.
- **Selection is a dotted ring outside the mark** for now, in the language already used. Whether the mark also turns hollow is for later.
- **"Is a kind of" is a tapered line,** wide at the broader kind, with words inside the mark tested beside it. Not an arrow: arrows already mean a declared direction.
- **One level at a time,** definitions or things, with a quick switch. Side by side would complicate a lot.
- **Open:** small text at about 11 px instead of 9 is on trial.

**Status.** Applied on definitions; on `main` since 2026-12-26. Source still draws rows and tables as discs (roadmap item 18). Changed since, in entries below: selection is the mark's own border turned into moving dots, not a ring outside it; “is a kind of” is a cup, not a taper; the smallest text is 9, and 8 for mono on the canvas.

## 2026-12-22 · One meaning per signal, and where the design lives

From [the design architecture](direction/DESIGN_ARCHITECTURE.md), after an audit of the code.

- **Every visual signal has one meaning,** kept in [one register](direction/DESIGN_ARCHITECTURE.md#the-register). *Dashed:* stated, with nothing recorded or verified behind it. *Dotted:* selected.
- **Definitions are shown on the black field,** as the schema view is.
- **The smallest text is 9 px,** on the canvas (at 100% zoom) and in panels.
- **Values live in one place, for the people building KI,** with a page to change them live. Users have light and dark; a settings page may come later.
- **G6 stays for now, behind a boundary of our own.** KI describes the canvas in its own words, and one folder turns that into G6. A native app would replace that folder.
- **The workspace's state leaves the React component:** plain data with named changes.
- **Also agreed:** one module for browser storage, stylesheets sorted and listed in one order, every browser test in CI, and small dependencies dropped.
- **`/sqlite` stays,** as a development page for looking at components and data on their own.
- **"Marks never move" will evolve with layouts;** it was written for a narrower scope.

**Status.** Applied; on `main` since 2026-12-26. Changed since, in entries below: what is stated with nothing recorded behind it is dotted, not dashed, and what is selected is dots that move; definitions can also be dark or light.

## 2026-12-22 · Boundaries in the code: design, scene, state

Roadmap item 10, finished. How it fits together now is in [ARCHITECTURE.md](ARCHITECTURE.md); this records what was chosen and why.

- **The canvas is described in KI's own words, and one folder turns that into G6.** Fourteen files used G6 directly; now `src/g6` alone does. G6 stays for now. That folder is what a native renderer would replace.
- **The visual language is one module in four layers:** values, roles, what each meaning looks like, and adapters. Components ask by meaning ("a row, selected"), so that a new kind of mark changes one file and no component. No design-token library or format: KI has one consumer, and its computed values matter more than exchange.
- **The workspace's state is plain data with named changes, outside React.** Back had to put fourteen separate pieces right; now it restores one value. Going back never undoes what is on the canvas, which was already so and is now stated and tested.
- **Browser storage goes through one module** that lists every key. What concerns an exploration stays in the tab; only preferences outlive it (O20).
- **One file lists the stylesheets, in order.** Before, the order followed from which component loaded first.
- **Every browser test runs in CI.** Three of 41 files did.
- **Four small dependencies are gone:** two unused typefaces, `@radix-ui/colors` (its greys are copied, with its notice), and `@antv/util`.
- **`/sqlite` stays,** as a development page for looking at components and data on their own (owner; an earlier proposal retired it).
- **Scripts hold the boundaries** (`scripts/check_architecture.py`), so they do not depend on anyone remembering them.

Nothing was meant to look or behave differently. Two things do, barely: in canvas find, an answer's highlight no longer fades, because a rule already said it should not and was being overridden; and pages outside the workspace, which still used old animation times, use the current ones. Changing sizes, contrast and spacing, and drawing the new marks, come after this and separately.

**Status.** Applied.

## 2026-12-22 · Four text sizes, readable muted text, one spacing scale

The first step that changes how the application looks, after "Boundaries in the code". The sizes and the contrast were decided by the owner; how they fall on each piece of text is below, to be judged by looking.

- **Four sizes, in place of five:** 9 px for a count beside a name and for a name on a line; 11 for controls, table cells, captions and a mark's name; 13 for what is read (values in the Reader, prose); 16 for what a panel is about. Nothing is smaller than 9. Names on lines were 7.
- **Muted text moves two steps darker** (step 11 of its scale; lighter in dark rooms). It was about 3:1 against its background and is now at least 4.5:1, measured as painted. The bars over the canvas rest at 90% rather than 72%, since more fading would undo it.
- **Eight distances** (2, 4, 6, 8, 12, 16, 24, 32 px) replace about sixty lengths. A stylesheet can no longer write one of its own.
- **Controls and table rows stay 26 px high.** The Reader's rows grew about 4 px with their text, so a long record scrolls a little sooner.
- **Fixed with it:** the schema's legend under `show` was squeezed into a column a few words wide (it has since been removed); the canvas's `find` prompt was close to invisible in the dark; Reader section headings came in two sizes.
- **The canvas's `find`** is as wide as its word at rest, so the gaps along the bar are equal, and opens to one stated width, 160 px, about what it was.
- **Not changed:** the size of marks, the space between them, and where names stand.

**Status.** Applied; on `main` since 2026-12-26. Seen and accepted by the owner, 2026-12-22.

## 2026-12-22 · The new marks, drawn first on a page of their own

The register of signals (top of `src/design/language.ts`) was decided before it was drawn. It is now drawn by the application's own renderer at `/controls#marks`, to be judged there. **The Source workspace has not changed:** its rows and tables are still solid discs that open when selected, and its lines have no heads.

Decided by the owner after seeing it:

- **Arrows, not a tapered line, for "is a kind of".** Two heads, as in UML class diagrams: a closed hollow one for "is a kind of", pointing at the broader kind, and an open one, `->`, for which way a link or a join was declared. The taper is removed. A mapping has no head: between a round mark and a square one it is plain which end is the data. An item points at both things it joins, so its line has no head while it is folded, and two when it is open.
- **Selection is never a second border.** The mark's own edge becomes the dots, whatever its shape; a solid mark opens so they can be seen, as the workspace already does. A ring standing 6 px outside was tried and refused.
- **The room inside a square is used,** so that it differs from a disc by more than its corners. **Listed** was liked when described: its name in a strip along the top, and under it a table's columns or a row's values, with the rest counted. It is drawn beside two others (a name between two lines; a narrow key column at the left) and the plain square. He **leans to listed**, with one size of text for the name and what is under it, and the mono face for fields and values, "for now". Built at 9 px: at 11 the lines crowd and `InvoiceDate` is cut.

Settled while drawing, and open to correction by looking:

- **A square is 80 across, a disc 90,** which gives them the same area. At equal width a square looks heavier, and rows would outweigh things.
- **An outline is 1.5 px,** a line 1.
- **A bead follows the same rules as the mark it stands for:** round or square, solid or outlined. It sits at the middle of its line. Its name stands beside it, not on the line, because it belongs to the item.
- **A few words may stand under a name:** a count, or what is wrong ("not connected").
- **In a panel** a mark is drawn small before the name of anything that can be placed (`src/ui/Sign.tsx`).

**Before the Source workspace uses them:** names on its lines must measure from a square's rim; lines passing beneath a mark must know a square and an outline; "is this name cut" and the space between marks must be checked for squares; a listed table's name has one line, so long names need an answer; and its small words should go when zoomed far out, leaving the strip. (Names in marks sat a pixel or so high, in the application too, because the renderer ignored the nudge meant to centre them. Fixed: every name is centred on its capitals, and what a listed square holds began centred in the room under its strip. Since later the same day, asked for by the owner, it starts under the rule, as far from it as the name is above it, and the last of four lines is as far from the edge.)

**Status.** Applied on definitions; on `main` since 2026-12-26. The listed square is a lean, not settled.

## 2026-12-22 · The glossary under the schema's `show` is gone

Five definitions (verified identity, resolved, declared foreign key, declared type, REAL) stood over the schema whenever `show` was opened. The owner asked for it to go. The menu keeps its one choice, `names`. The sentences are kept in the copy table (`/controls#copy`, A3 to A6 and A9); the interface no longer says them. Value details still give a REAL's exact bits and a column's declared type beside how a value is stored.

**Status.** Applied; on `main` since 2026-12-26.

## 2026-12-22 · Two text sizes, 9 and 11

Everything that was 13 or 16 is 11. The owner tried it and prefers it. What a panel is about is then said by weight and place, not size; values in the Reader are the size of a table's cells, so more of a record is on screen. This is flatter than KI has been: before today the sizes were about 9, 10, 11, 12 and 15.

The four names stay (`count`, `label`, `reading`, `title`), so going back, or giving one of them a size of its own, is one number in `src/design/type.ts`. Fields on a touch screen stay at 16, because a phone zooms the page into anything smaller.

**Status.** Decided 2026-12-22, applied; on `main` since 2026-12-26. It replaces the four sizes above.

## 2026-12-22 · The definition canvas, a prototype on real Ossie

`/definitions`, over the documents given with `--reading`. It follows the design in the direction notes (the definition canvas; parts and lists; three states of grounding), so far proposed and now built to be judged:

- **Three places:** a catalogue (concepts as a tree by broader kind, then the tables they are read from), a canvas that is a working set, and a Reader for a concept, a link, a table, or the ontology itself.
- **A small ontology is shown whole.** Above 28 concepts it starts with 8, those linked to the most others, and says so. Both numbers are guesses to test.
- **A mark says how many** things there are, or why that is not known: "not connected" when the documents do not say where the data is, "can't be read" when KI could not. Neither is 0. A broader kind has the count of its narrower ones, and is dotted because no table gives it things directly.
- **What is not shown is counted** on the marks it is tied to ("3,503 · +1").
- **An item that only links two others starts folded,** judged from structure alone. Its bead opens it; taking it off puts it back on its line.
- **Tables are asked for,** one concept at a time, and stand beside what is read from them.
- **Lines carry the ontology's own words.** Where it gives none, the relationship's name as written.
- **Placing never moves what is there.** A new mark looks for room off the lines. `arrange` lays everything out again, and is the only thing that does.
- **One grey** for a mark's body, its edge, lines and beads (owner). The Source workspace keeps its quieter lines until it takes the new marks.

**The layout is a stand-in.** It keeps linked marks near and avoids crossings, for a few dozen marks. How the canvas arranges things is still its own discussion (roadmap items 13 and 14).

**Ossie's current spelling is read.** The project renamed two keys of an ontology document (`ontology` became `concepts`, and `concept` became `name`). KI reads both, at intake. The demo in `examples/chinook/ossie` uses the current one and passes Ossie's own schemas as of `ac32edb`.

**Not in it:** the way from a concept to its things on their own canvas; an ontology with parts KI cannot read, which today's loader still refuses whole; relationships of three or more; keeping an arrangement through a refresh.

**To review with the owner:** how an item folds and opens, its animation and its look in general (he asked to be reminded, 2026-12-22).

**Status.** Built; on `main` since 2026-12-26. Entries after this one change parts of it.

## 2026-12-22 · Dotted, not dashed; and selecting sets the dots in motion

**Decided by the owner,** in place of his earlier decision: what is stated with nothing recorded or verified behind it is **dotted**, round a mark, along a line, and in a panel's small signs. There is no dashed line any more. **Selected is dots that move.** One pattern, at rest or travelling.

He asked that it make physical sense: the dots set off from where they are drawn, with no jump first. So:

- **One formula places every dot,** for the canvas at rest and for the overlay in motion (`src/canvas/dots.ts`): the same number, size, and first dot. A dash pattern was not enough: the canvas and the browser measure a curve differently, and dots were up to 0.4 px apart at the change of hands. They are now within 0.1.
- **They pick up speed** over 0.4 s and brighten where they stand, rather than starting at full speed.
- **When the selection goes, they coast** to the next place where every dot lies where the canvas draws one, and stop there. It takes up to about a second; the brightness goes at once. Taken up again meanwhile, they go on from where they are.
- **Never two sets, and never none.** The overlay does not move until the canvas has let go of its dots, and stays until the canvas has them back.
- **Zooming and dragging do not disturb them.** How far a dot has got is counted in gaps, not in pixels. Before, a change of zoom moved every dot, on any selected mark.
- **A square has a dot on each corner** at rest.

**With less motion asked for,** dots cannot say "selected" by moving, so on the new canvases they are larger instead (2.5 px, not 1.5), as well as brighter.

**The Source workspace changes in two ways:** an unverified reference is a dotted line, and the dots round what is selected pick up speed. Its marks are never dotted at rest.

**Status.** Built; on `main` since 2026-12-26. Entries after this one change parts of it.

## 2026-12-22 · What 342 concepts changed on the definition canvas

NPD, converted by Ossie's own tool and opened as it is, with no mapping (`examples/npd`). The owner asked for it as the next step. Every change below holds for any ontology; none is a setting for this one.

**Taking it in.**

- **An ontology on its own is accepted,** and opens without a database: `ki open ONTOLOGY`.
- **A concept nothing identifies is a definition,** not an error, as long as nothing maps it.
- **`Any` is known.** Ossie's most general concept was missing from KI's list. A link to it says only that something is there, so KI says "anything".
- Still open: an input with *some* parts KI cannot read is refused whole.

**What it showed, and what is done now.**

- **What is true of everything is said once.** With no data, all 342 were dotted and "not connected". Now the Reader says it for the ontology, and marks look ordinary. Dotted stays for the exception in an ontology that does have data.
- **Several links between two concepts are one line that says how many.** Pressing it reads them. One concept has 24 links to itself.
- **A link and an "is a kind of" between the same two stand side by side.** One lay on the other.
- **It starts with the 8 linked to the most others,** not with the most links: by links the first was the one with 24 to itself. The eight are the core a person would name: company, field, wellbore, discovery, licence.
- **The catalogue opens whole levels while they stay short** (28 rows). Before, it was one closed row, `Thing`. Without counts, a row says how many kinds are under it. What is selected is always found in the tree. A search puts the nearest name first and says what each is a kind of.
- **A right press in the catalogue takes a marked one off the canvas,** as in Source's tables (owner).
- **Names in marks break where words meet,** `Production / Licence`. In lines they stand at the middle and stay there, whoever looks.
- **Long lists in the Reader stop at eight,** with the rest one press away, so what follows can be reached.
- **`arrange` looks for a picture with every name readable,** and brings it into view. Still the stand-in, about half a second at most.

**Not solved.** The upper levels are philosophy (`Continuant`, `Occurrent`) and the oil is four levels down; the canvas does not suffer, the tree does. (Later the same day: OWL's `Thing`, at the very top, is left out; see below.) A concept's links through its broader kinds are in the Reader and not on the canvas. Placing all of a concept's neighbours is one press each.

**Status.** Built; on `main` since 2026-12-26. Entries after this one change parts of it.

## 2026-12-22 · `Thing` is left out; a cup for "is a kind of"

**`Thing` is hidden (owner).** Every concept is under OWL's top concept, "anything at all", so it says nothing. KI knows it by its address (`owl:Thing`) and not by its name: a shop's own `Thing` stays. A converter hangs on it the properties an ontology gives to no concept; the Reader lists them for the ontology, as "properties of nothing in particular".

**The cup (his idea, `--c`).** The sign of set theory, `⊂`: customers are among persons, and the open side faces the larger set. `∈`, the same cup with the line run into it, says "is one of". **Decided by the owner the same evening,** after seeing it beside the hollow arrowhead, which is removed. It is drawn as thick as its line, 1 px, and the line ends on the middle of its back, so the two are one stroke. (It was first 1.5 px, which looked stuck on.)

- **For it:** it says exactly what is meant. Arrows are then only for which way a link was declared, so an arrow has one meaning. It sits well against a round mark.
- **Against it:** the hollow arrowhead is what readers of UML know, and is easier to see from far off. In UML's component diagrams a similar cup means "needs an interface".
- `∈` would rarely be drawn: concepts and things are never on one canvas (decided).

**Status.** Both applied; on `main` since 2026-12-26.

## 2026-12-22 · Mondial, and links as the data makes them

The owner did not take to NPD: half of it is philosophy, and nothing in it leads to data. The example to look at is now **Mondial** (`examples/mondial`), a university's own ontology of the world's geography over its own database. NPD stays as the test of size only.

Mondial showed what Chinook could not. An ontology says a link once, between broad kinds, `Water` flows into `Water`; the data records narrower ones, rivers into seas. Drawn as declared, `River` and `Sea` had no line between them.

- **A link is drawn between the concepts the data joins.** Each source in the mapping already says which they are, so nothing is guessed. The service now serves it: for each source, what stands in each role, by which columns, and how many.
- **The declared link stands for them while both its own ends are on the canvas.** Put `Water` there and "flows into" is said once, on it.
- **In the Reader the same way.** A concept has the links and properties recorded for it, and says whose they are where a broader kind declared them ("length, as Line"). A property the ontology gives to nothing in particular is read with what it is recorded for. Links that lead to data come first.
- **Without data nothing changes:** the ontology's own links are all there is to draw.
- **Folding is judged from what is declared,** as before.
- **The catalogue opens one way down to a concept, not every way.** `Country` stands in several places in the tree. (Rows were also left behind when the tree changed; fixed.)
- **`arrange` leaves room above a mark with a link to itself.**

**Status.** Built; on `main` since 2026-12-26. Entries after this one change parts of it.

## 2026-12-23 · One canvas, and it is KI's

The owner found the definitions page sloppy beside KI's own canvas, in how it looks and in how it moves, and strongly prefers **what KI had**. The 52 differences are mapped in `docs/direction/CANVAS_SURFACES.md` (on `direction/ossie-spine`). He answered four questions and left the rest to be worked out overnight.

**His four answers.**

| | |
| --- | --- |
| Names on lines | Always shown, as in the schema view, and they come to the mark one looks at. `show` turns them off |
| The grey of lines | Half as bright as marks, as on KI's canvas |
| The words under a name (a count, "not connected", "+3") | Only while one looks at the mark. The dotted edge already says "not connected" |
| Do Source's own marks change | Not yet |

**And of the square:** tight round its text, with the same space between the title and every row. It is as wide as its longest line (40 to 130 px) and as high as it has lines, 14 px each. The line stays, halfway between the title and the first field.

**How it was done.** Definitions moved onto Source's wiring; the second wiring is gone. There is one component between a page and the renderer (`src/stage/CanvasStage.tsx`), so what is right for one page is right for the other.

**What Claude settled, where nobody had said.** Each can be overruled.

- **Pointing at an outline fills it faintly:** 15% of the way to a solid mark, its neighbours 6%. An edge alone is too thin for its own light to be seen. It is the light KI already had, so it means what it meant: near what you touched.
- **Names stand in the middle of their lines until one looks,** because `arrange` leaves room for them there. Then they come to the mark, and stay where they last were: a name that went back would run away as the pointer came to it. (Since the next entry, a selected mark holds them.)
- **Several links between two concepts are KI's stack,** "3 links" until one looks, then each by its name and each selectable. This replaces reading them all in the Reader. The Reader of one lists the others. What is declared in both directions has no arrowhead, and the tooltip says which way each goes.
- **A right press or Delete on a link hides its line.** Find, the Reader and `show` ("1 hidden line") each bring it back.
- **A refresh brings back** what was placed, where, what was hidden, what is being read, and the view; for each ontology on its own, in this tab only.
- **`arrange` is a movement:** half a second, speeding up and slowing down evenly, lines attached, marks going round each other, the camera with them. The new picture is turned left for right if that leaves it nearer to the old one. Never upside down while something in it means "above".
- **Folding is a movement:** the bead is the item, small. It grows as it leaves the line, and the line bends after it. Folded, it goes back the same way. A third of a second.
- **`clear` empties the canvas and stands at the foot of the left panel,** as in Source. (In Source's schema view the bar still has another `clear`, which leaves that view.)
- **Back, Escape, the hide key (`.`), find and `show`** are the ones Source has, from the same code.

**Faults found on the way, in the shared renderer, so KI's canvas had them too.**

- **An arriving line flashed at full strength for one frame.**
- **On a slow start the first fit could be lost for good.** The renderer's own first camera was stored, then found and taken for the one a person had left.
- **Where two names nearly touch, a press took the one drawn first,** not the nearer.
- **A selected mark's lines made room for one name each,** also where a stack opens on one.

**Status.** Applied; on `main` since 2026-12-26. The owner's first look, 2026-12-23: "much better, feels much better matched".

## 2026-12-23 · The selected mark keeps the names of its lines

**Decided by the owner, for Source and definitions.** With X selected, the names on its lines stay at X, and never go toward the other end. With nothing selected they may come to either.

**Before,** the pointer won over the selection, because it was the more recent act. So with Track selected, pointing at Album took the name on their line away to Album, by up to 700 px on Source's schema. Selection is what a person chose and is reading. The pointer only passes.

**Settled along with it.** A selected *line* keeps its name where it stands. Pointing at a name nobody had looked at yet no longer moves it from under the pointer. On a line too short for a name's usual distance from its mark (52 px), it stands in the middle, as before: nearer would be on the mark.

**Recorded so that small changes stay small.** [CANVAS_BEHAVIOUR.md](CANVAS_BEHAVIOUR.md) lists every behaviour of the canvas, its value and the one place that decides it. CI checks each entry against the code.

## 2026-12-23 · Folding is off, and a table's lines are even on every machine

**Folding is off for now** (owner: "lets disable folding altogether for now"). An order line is a concept like any other, with two links. This replaces "an item that only links two others starts folded" (2026-12-22). The code and its tests stay behind a local flag, `ki.source.folding`, as other hidden features do. The marks page shows everything open. What a tab had kept from before is begun again once, since the folded items were missing from it.

**The spacing in tables was uneven on the owner's Mac, and even where it was tested.** His picture, measured: rows 14 px apart, but the title about 3 px too high, so 17 px from the first field. The renderer lifts a name by half of what the font measures over its line's height. That measure is each machine's own: 12 px on Linux and about 16 on his Mac, for a 9 px name. Fields go another way and are not lifted. KI now puts every name back by exactly that much, in circles too, on both pages. The test makes the font measure up to twice as tall and asks for the same places.

**A table's name is 11 px in Jost, its fields 9 px in mono** (owner, the same day). Both were 9, the "flat hierarchy" of 2026-12-22, and DM Mono is drawn wider than Jost at one size, so the fields looked larger than the name. The gaps one sees are still equal: the larger name has 1 px more above it and below it.

## 2026-12-23 · A table is two rooms, and its mono is Red Hat Mono

**Red Hat Mono in place of DM Mono,** everywhere mono is used (owner: "lets try red hat mono"). A trial. It is nearest Jost in the height of its small letters, and its strokes are thinner. What a mono is judged by, and how others compare, is in `docs/direction/VISUAL_IDENTITY.md` on `direction/ossie-spine`.

**Everything under the rule is mono** (owner), so `+ 2 more` too. It was in Jost, as KI's own word.

**Two rooms, not one list with a rule through it.** The owner still found the table not right, and asked for Palantir's. In Vertex's object card (its documentation, `styling_extended_labels_1.jpg`) the name stands in the middle of a room of its own, and the fields have as much space under the rule as over the bottom edge, more than from one to the next. KI had kept one distance from the name to the first field and on to the last, "the same spacing" asked for on 2026-12-22, and drew the rule in the middle of the first gap: so words stood 4 px from the rule and 7 from the edges. Now capitals stand 7 px clear of every line drawn. A table is 6 px taller with its fields full.

**Not taken from it:** the icon, the kind in words under the name, a value at the right of each field. A table's type of column could stand there later.

**Letters past basic Latin** (`ş ğ İ ł`) were drawn in whatever the machine had, since only basic Latin was loaded. Both faces now bring theirs, fetched only when needed.

**The fields are 8 px, no longer 9** (owner, later the same day: "maybe 7 or 8? i know readability but ehh"). It is the one text under the floor of 9, and only in tables on the canvas. Both were drawn; 8 was taken, since a canvas is often fitted at 85 to 90%, where 7 is drawn at about 6. The fields stand 13 px apart instead of 14.

## 2026-12-23 · The cup is half a circle, and joined at both ends

**6 long by 12 wide, and no gap** (owner: "make it connect properly", then "two thirds wide, one third high", after seeing it 12 by 12). It was 13 by 12 and stood 4 px off its mark, so that it would not close against the edge; that looked unconnected. Each arm now goes on until it meets the mark's edge, which curves away from the tip of the line. The line and the cup ask one function where the cup's back is (`cupStands`), so they cannot part. Tests measure both joins as drawn, at rest and while a mark is dragged around.

## 2026-12-23 · Only what one points at brightens

**The neighbours' glow is off, and can be turned on** (owner: "make sure that its toggleable whether neighbours partially light up, in both only maintain that hover effect for the node being hovered over"). In Source, its schema and definitions alike. `neighbour glow` in `show` brings it back. It is how a person likes a canvas and says nothing about data, so it is kept in the browser and is one answer for every page. Which names come out does not depend on it.

## 2026-12-23 · A table is all mono, and of one size

**Its name too** (owner: "lets make the table full mono, pay attention to spacing"). It was in Jost over fields in mono. Then one size for all of it (owner: "equal font size on table please"): 8, which he had chosen for the fields; the name was 11. The rule says which is the name. Its room is as much lower, 20 for 22, so capitals still stand 7 clear of every line.

## 2026-12-25 · The half that is only the files

**KI opens Ossie files by themselves,** any one of an ontology, a mapping and a semantic model, or all of them (owner: "lets focus on the half of the application that is just the ossie file for now"). They are read as written, in a reader of their own ([OSSIE_DOCUMENTS.md](OSSIE_DOCUMENTS.md)). The reading layer stays strict, because it answers about data: one wrong reference there refuses the mapping. Here it costs only itself, and the rest is shown.

**The definitions page draws from the files, always.** With a database open and read with the same files, the counts come from that. Without one there are no counts, and none is shown as 0.

**What is not known is said once** (owner: "be explicit about that but dont overweight that"). One sentence stands under "its data": tables and columns are as the files name them, and none of it was checked. After that two words carry it: a thing "comes from" a table where a file says so, and is "read from" it where a database was read. No badge, and no mark of its own. Dotted keeps the meaning it had: nothing says where this is recorded.

**A semantic model is on the same canvas.** Its tables are squares and its joins the lines a reference already had in Source. Alone, it opens with its tables placed. Metrics are listed and read, and have no mark: a metric is a formula over tables, and its tables can be placed.

**The Reader says what tells one from another** ("told apart by designator and airport"), rules and conditions as written, and what a model says to agents, which a person can read too.

## 2026-12-25 · Definitions in black, dark or light

**Black stays what definitions are drawn in; dark and light can be asked for,** in the top bar, where Source has its own (first in `show`; moved the same day). As there, a word says what a press changes it to (owner: "i want light and dark modes for this half too, maintaining the black and white one also"). They are the two Source has. It is kept in the browser, for every ontology. This loosens "black says which level one is on" (2026-12-22): it still does until a person asks otherwise, and Source's schema is always black. Chosen, light stays light whatever the system says; it does not follow the browser, as Source does.

## 2026-12-25 · Six ways to arrange definitions, to be tried

**`arrange` has a menu** (owner: "experiment with different layouts, tree, etc."). The marks and lines are the same in all of them, and nothing moves until one is asked for. Which of them stay is the owner's to say after using them.

| | Where things stand | For |
|---|---|---|
| `near` | What is linked is near each other. As before | Reading a few together |
| `tree` | Every kind over its narrower ones | Where something is in the ontology |
| `layers` | Left to right: each before all it links to | What depends on what |
| `sides` | Types at the left, the tables they come from at the right | What has no table, and which table gives nothing |
| `rings` | The selected one in the middle, the rest by how many lines away | What is around one thing |
| `groups` | What is of one kind together | Weakest so far: with no name on a group, one must know what sets them apart |

**An arrangement that is about one kind of line draws only that kind.** `tree` draws "is a kind of", `sides` "comes from". With links drawn as well, the tree of all of Mondial has 321 crossings. Its own lines have 64, which is what several broader kinds cost. `other links` in `show` brings the rest back.

**Two bring what they need.** `tree` brings the kinds over what is there, or eight starting concepts of NPD would have no tree. `sides` brings the tables. They leave again with the arrangement, unless a person took hold of one.

**Our own code, not ELK.** `layers` follows Sugiyama's steps, as ELK's layered method does. ELK (elkjs, 1.6 MB) was run beside it on nine cases, in a scratch folder and never as a dependency. On the small ones both cross nothing. On Mondial's dense eight, KI's has 2 crossings and ELK's 9; with twenty-odd kinds under one, ELK's lines ran behind 12 marks they do not join and KI's behind none. This is not a verdict on ELK: it routes lines with bends, which KI does not draw, so it was judged at something it is not made for. The measure was KI's own too. It says that nothing is missing here that ELK would bring, while KI's lines are straight.

**What no arrangement does.** All 49 concepts of Mondial with every link are unreadable in each of them (137 crossings at best). Fewer lines at a time helps there, and no placing does. A row of twenty kinds under one is twenty marks wide: straight lines need to see each mark.

**The tree on the canvas is for the shape.** Studies of ontology tools found lists that indent better for finding something, and graphs better where kinds have several broader ones (Fu, Noy and Storey, 2013 and 2017). KI has both: the list at the left finds, the canvas shows.

## 2026-12-25 · Selected or pointed at, never both

**A selected mark has its moving dots and nothing else** (owner: "select and hover should be mutually exclusive ... like in /source"). On definitions it also had the light inside that pointing at one gives, so the two looked half alike, and the light left it whenever the pointer went to another. Now light means "the pointer is here", on what is not selected, and dots mean "selected". Pointing at the selected one changes nothing. Being tried.

## 2026-12-25 · A second edge for a kind that is only its narrower kinds

**`Person`, which has no table while `Customer` and `Employee` have, gets a second edge just inside the first:** unbroken, and half as thick (owner: "i want to try double border on interfaces ... solid rather than dotted, might make more semantic sense"). It was dotted, as `RecordLabel` is, and the two are not alike. Nothing says where record labels are. Persons are all recorded, as customers and employees. Dotted now means only the first, so it keeps to one meaning.

**It is what Palantir calls an interface, found and not declared.** Ossie has no word for it: `Person` is a concept like the others, which two extend. KI says it of a concept when the mapping gives it no table and no rule, and gives one to something narrower. With no mapping that cannot be known, and nothing gets a second edge. Palantir marks interfaces with a dashed line; here dots are taken.

A broader kind that also has a table of its own (`Mountain` in Mondial) keeps one edge. Drawn at half size on an ordinary screen, the two edges run together and read as one a little heavier. Being tried.

## 2026-12-25 · Borders in the grey of the lines, wider apart, and dots at one speed

**In light and dark, a mark's border is the grey of the lines** (owner: "lets ensure the borders of nodes match the colour of the lines"). It was stronger, 0.78 of the mark's colour against 0.5. Being thicker still tells it from a line. It holds for every border: the second one, the dotted one, tables. What is selected now stands out more, since its dots are at full strength. **Black is as it was,** borders brighter than lines, because he asked for the other two and black is the stark one.

**The second border is 3 inside the first, not 1.5, and dots are 5.5 apart, not 4.5,** so that both can be told zoomed out. Four spacings were compared at half zoom, on sharp and ordinary screens. At 7 the dots no longer held together as a ring.

**The dots round what is selected go at one speed** (owner: "there is a physics accel/slow down effect, lets take that off for now"). No picking up speed, no slowing down. A dotted mark's go on to the next place where they lie on the canvas's own, less than a gap away, and stop. `arrange` still starts and ends softly.

## 2026-12-25 · What is known of the data is in mono

**The words under a mark's name (`3,503`, `not connected`, `+2`) are in mono, and closer to it** (owner: "not connected can be a bit closer, lets try mono"). At 8, the size mono already has in tables on the canvas. 15 under the name's last line, so a name of two lines has them as near as one of one; they stood at one height for both before.

**His rule, to be worked out for all of KI later:** "mono is closer to data, jost is closer to abstraction, and everything else". Only these words have been changed by it.

## 2026-12-25 · Lines to tables say nothing, and light stays inside the border

**A line from a concept to a table has no name** (owner: "leave those edges unlabelled, because i think its only a single type anyway, users can infer"). It said "comes from" or "read from". It is the only kind of line between the two, and the Reader still says it in words. Arrangements no longer leave room for it.

**Pointing at an outlined mark warms the field inside it and leaves its borders as they were** (owner: "the centre hover glow leaves the border unaffected"). They brightened with it before. The same on both pages.

**A light brightest in the middle, that came up on `emit` and went on `absorb`, was tried and taken back** (owner: "revert nodes to old"). It is an even fill again.

**That fill comes and goes on `hold`** (owner: "keeping the end state the same, what transition could we use", then "lets try hold"), as every button's answer does. It was there or not from one frame to the next. Being tried.

## 2026-12-25 · Every button answers in the same time

**A button's answer to the pointer is `hold` (68 ms), wherever it is** (owner: "which buttons are animated, which ones are not and does that make sense?", then "lets try that"). The top bar and the canvas bar took 210 both ways, three times the panels' buttons; links and fold arrows in the panels were not animated; the Reader's actions faded their ground and snapped their words. `emit` and `absorb` are for what arrives and leaves: the bars' boxes, menus, a chip's box. Rows of a list still answer at once, since a pointer crosses many of them. Being tried.

## 2026-12-25 · Rules for menus

**Seven rules, for every menu there is and any that comes** (owner: "we should debug how overlay menu items appear and disappear, and make proper rules", then "we will go with your rules and record them"). They are written once, with their numbers, in `docs/CANVAS_BEHAVIOUR.md`, "Menus", and held by `tests/bar-menus.spec.ts`:

1. Only one menu is open at a time.
2. Pressing a word opens or closes its menu, and only a choice inside acts.
3. Hovering opens a menu after a short pause. If one is already open, moving along the bar switches at once.
4. Escape closes the menu first, then the panels.
5. Every menu appears and leaves the same way, box and text together.
6. Mouse, keyboard and touch can all reach everything.
7. Off, unavailable and current each look different.

**What was wrong.** There were three kinds of menu, none knowing of the others. `arrange` and `show` could be open together, one over the other, and find's list under both. Escape closed the Reader and left the menu standing. A pointer only crossing the bar opened them. Their words were there from the first frame and the box behind them came later. By touch `arrange` could not be opened at all. The same faintness meant "off" in one menu and "cannot be used" in the next.

**`arrange` no longer lays out when pressed.** It opens its menu, as every word does; laying out again is pressing the marked one in it, two presses for one. A press that acted, beside a press that opened, was two meanings for one gesture.

**Chosen in building it, and open to change:**
- The pause is 150, and a menu opened by hovering waits 250 after the pointer leaves.
- A first press on a menu that hovering opened keeps it open, rather than closing it: the hand was on its way to press when it opened.
- A menu that was pressed open still gives way when the pointer goes to the next word.
- Going from one menu to the next is on `hold`, in place, and not a leaving and an arriving: the bar was there all along and answers the pointer.
- A choice in the bar's menus leaves them open.
- What is off is now muted, with no line under it; it was at 28%, less than other text is allowed. Faint is kept for what cannot be used.
- The bar keeps its box while a menu of its own is open.

**Tab from find goes on to the next word.** With its list open it stopped at the list itself, because the list scrolls.

**A mark lights again when the pointer comes straight back to it from a panel.** Since light goes out when the pointer jumps onto a panel, the same mark stayed dark until the pointer had been somewhere else on the canvas.

## 2026-12-25 · A switch for each type of line

**`show` has one switch for each type of line between what is on the canvas: `links`, `kind of`, `comes from`, `joins`** (owner: "im considerig adding a filter for that, but how would it coexist with arrangements?"). They take the place of `other links`, which could only be all or one. A type that is not here has no switch. A link nobody has checked is a link, dotted: that is something about it and not a fifth type.

**The filter says what is drawn; an arrangement says where things stand, and goes by what is drawn.** So:
- Turning a type off or on moves nothing, and takes no concept or table away.
- `near`, `layers`, `rings` and `groups` go by the types that are on when they are pressed.
- `tree` and `sides` are each about one type, so choosing one sets the switches to it. Others can be turned on over it, and stay on when it is pressed again. The next arrangement of another kind has the switches as they were before.
- Asking for a line by name, in find or the Reader, or for a concept's tables, turns its type back on. Nothing would answer otherwise.

A line hidden by itself is still counted by an arrangement; only types are left out. Being tried.

## 2026-12-25 · An edge breaks into the dots that go round

**Selecting a mark with an unbroken border breaks that border into its dots, and then they set off** (owner: "what sort of animation can we add to when we switch from solid border to dotted spinning border", then "lets build break-apart"). It was a border in one frame and dots in the next. Every dot is a piece of the border that shrinks to its own middle, so nothing moves while it breaks; `emit`, 210. Let go, the pieces are drawn out until they meet; `absorb`, 142. Taken up again half way, it goes on from there. Names on lines did this already. With less motion asked for it is at once, as before. **Kept** (owner: "this looks really nice, definitely keep").

How strong the dots are now follows the same two curves. It took their times, and changed evenly.

## 2026-12-25 · Vinyl, where some of this comes from

**The owner's own inspiration for some of the design is vinyl:** "like on the vinyl, or around it". Dots round the rim are on a turntable already, where they show whether it goes at the right speed. What to borrow is how it behaves and is proportioned, never a picture of a record.

| Kept in mind | What it would be here | Where it stands |
|---|---|---|
| Light on grooves | Two soft wedges opposite each other that stay where they are while the record turns, for a mark pointed at | Built, and off for now (2026-12-26, below) |
| Record and sleeve | Concepts are round and tables square: showing its tables slides one out of the other | Kept in mind (owner) |
| Grooves, and other physical features | Hierarchy: "also good ways to communicate hierarchies" (owner). `Person`'s second border is near one | Not worked out |
| The obi, the paper strip round a Japanese pressing | Balance, mostly by its type (owner) | Not worked out |
| Needle drop | The border breaks from where it was pressed, both ways round | After this one has been judged |

## 2026-12-26 · A disc shines as a record does: built, and off for now

**Kept in the code and not shown** (owner: "lets not remove this but lets use what we had, for now"). Light on a mark is even, 0.28 of it over `hold`, as before. The other way is behind `ki.source.grooves`, with its tests, and this is what it does.

**Pointed at, an outlined disc has two soft wedges of light opposite each other** instead of an even fill (owner, of light on grooves: "lets give it a try"). A record's grooves send a lamp's light back only where they lie across the way to it, so its shine is two wedges that stay put while the record turns. The lamp stands in one place for every mark, up and to the left. The light leaves off before the name, as a record has no grooves under its label; the border is as it was.

**Very faint, and gentle** (owner: "can we make it subtler? and transitioned gently? i want it to be very subtle actually"). The first try was more than twice as strong. With it, light in a mark comes over `emit`, 210, and goes over `absorb`, 142, where it had a button's 68; buttons keep theirs. Tables' even light is less than half as strong as without it, or a table would flash beside a disc.

Tables keep the even light: a sleeve has no grooves. So do the solid discs in Source, for now. In the light room the wedges are darker than the field, as light on a mark there already was: the field is nearly white and nothing can be brighter.

Not taken: wedges that turn to face the pointer. Near the middle of a mark they would swing round quickly. They can be put beside this one if it is taken up again.

## 2026-12-26 · Four arrangements, centring, and words on every line

**`near`, `tree`, `layers` and `tables` stay; `rings` and `groups` go** (owner: "okay lets give that a try"). All six were drawn on Chinook, on Mondial as it opens and on all of it. `rings` was a looser `near`, and lines that pass through its middle put their names on the mark there. `groups` had 627 crossings on all of Mondial where `near` had 187, and nothing on the canvas said where a group began; it can come back when a group can be an area with a name. `sides` is called `tables`, for what one sees.

**What is selected anywhere but on the canvas goes to the middle of what the panels leave, at the same zoom** (owner: "when you select a node in anyway that is not by directly clicking on it, the camera should pan to centre it, zoom unchanged"). Being tried. It moved only if the mark was out of view, by the shortest way, and stopped at the edge. Now it moves also if it was in view: what one reads about is always in the same place. A line goes by the middle between its marks. Back is a selection like any other. A press on the canvas moves nothing. On Source, following a link in the Reader, choosing a row, and Back did not move the camera at all; they do now, when the record stands on the canvas.

**Every line says something again** (owner: "we can put back 'comes from' or something more concise for concept to table links, and any unnamed edges, since now we have a toggle for names"). This replaces "a line from a concept to a table has no name" (2026-12-25). To a table: `from`, which is as true where a database was read as where only files say it. To a broader kind: `kind of`. The switches in `show` have the same words. These are KI's words for what the format states and not names it made up; links and joins keep the words of the files. Such a line can be pressed, read and hidden as others can. Find leaves them out, since all would answer to one word.

**In find, only a pointer that moves chooses.** The list can open under a resting pointer, and Enter took whatever was there instead of the first answer.

## 2026-12-26 · Two rules for what is over what, and names that can be read

**Lines, then the names on lines, then marks; and in each, what one looks at first** (owner, asked whether the layering makes sense: "sure"). Before, names were over marks, and there were special cases on top: once any mark had been put down by hand, each name stood just over its own mark instead. On definitions, selecting a mark did not bring its names forward at all: which of two was in front went by the alphabet. Now two rules hold on every canvas, in `src/canvas/fieldLayers.ts`.

A name goes under marks because it is part of its line. What it costs: with two marks dragged very close, the name between them is partly under their edges.

**A name moves to where it can be read; its line and the marks do not.** The cause of names lying on marks: each stood exactly in the middle of its line, a line goes straight, and a line that skips a row often passes behind a mark there. Now it takes the nearest place to the middle that is clear of marks and of other names. On Mondial, three names lay on marks in `tree` and three in `layers`; now none does, there or with any one mark selected.

**With no clear place it is left out** until one points at it or selects what it joins. This was agreed for marks in the way; it holds for other names too, since a name half under another cannot be read either. In Mondial's `layers`, two of 20 are left out, where four concepts stand almost in a row.

**The names a mark drew to it go back when another mark is pointed at.** They stayed at every mark one had been to, and piled up. They still wait while the pointer goes from the mark to one of them.

A line that passes behind a mark it does not join is faint on Source's records and not drawn there on definitions. Left as it is until Source takes the new marks.

## 2026-12-26 · Mono for what stands in the data, Jost for everything else

**In use everywhere** (owner: "mono and jost rule we can put into use consistently"). The rule is in [the visual identity](direction/VISUAL_IDENTITY.md#which-is-which-owner-2026-12-25-in-use-everywhere-since-2026-12-26). What changed most: names of tables wherever they stand, all counts, joins on lines, and in Source every value. Text values were in Jost there and numbers in mono, for no reason that was written down.

Taken with it, and his to turn round: the name of one thing (`Balls to the Wall`) is in Jost as a name and in mono as a value; a property's type (`String`) is Jost, and a column's (`Integer`) mono.

**The interface says "concept"** (owner), and not "object type", which stays a word for our own discussions.

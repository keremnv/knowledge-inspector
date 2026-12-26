# Roadmap

What is planned after the open pull requests, in rough order. Decisions are in `DECISIONS.md`; this is only the
list of what comes next.

**Order agreed 2026-12-01, amended 2026-12-07:** ontology research and design (8) first, then the reading layer that replaces World (15), then canvas presentation, layouts and overlaps (13–14). Architecture (10) still depends on 9 and 11.

**Order amended 2026-12-16 (owner):** architecture (10) now, without the owner; then keep all and what surrounds it (11), reviewed together; then the ontology interface (8, 15); then canvas layouts (13–14), "because layouts must be done considering ontology ui".

**The larger plan** (2026-12-23): KI's expansion with Ossie has its own stages, in [direction/README.md](direction/README.md). It carries items 8, 9, 13, 14 and 15 of this list. What is here and not there is work on Source.

1. **Column filtering** (decision of 2026-11-28): server mode, the chip row and "+ filter", the column menu and one
   footer (merged).
2. **Reader** (merged): a follow read its record twice (fixed). The hidden keyboard-only list of what is on
   the canvas is retired into the canvas's find (6).
3. **Prose cleanup** (first pass merged): the copy table is approved (`src/ui/copyTable.ts`,
   `/controls#copy`, kept as the record) and applied; deferred rows wait for keep all (11) and precise lookup.
4. **Documentation cleanup** (merged): `README.md`, `API_CONTRACT.md` and `docs/` brought in line with the
   interface as it now is; what was said twice now points to one place; the whole Python tree runs in one
   `python3 -m pytest` (root `conftest.py`).
5. **Filters that come from relationships** (skipped for now): each a set taken from something already in
   view, said as part of one sentence ("evidence · referencing F1 through holder · not on canvas"):
   - by the canvas: rows already on it, or not yet;
   - related to a record, chosen inside the table (typed or picked from the canvas), offering each declaration
     that fits;
   - the same value as one in the Reader ("outcome is not_met");
   - whether a relationship is present ("findings cited by another finding", "spans no evidence cites");
   - what connects records selected on the canvas (the rows that reference both).
6. **The canvas's find** (decision of 2026-11-29; merged): scoped to what is on the record canvas, in
   memory (matching display name, table, key and loaded cell values, plus drawn connections under their own divider),
   opening the full canvas list on focus and retiring the hidden keyboard-only `SourceFieldList`. `/source/v1/find`
   stays in the server API; schema-ring find is deferred.
7. **The agent side** (decision of 2026-11-28): an agent's answer opens in KI as a set ("from a query · 12
   rows"), verified row by row, with the query under details; and a description of the store an agent can read.
8. **The ontology layer** (design merged 2026-12-07: [research and design](ONTOLOGY_FOUNDATION.md), [evaluation walkthrough](EVALUATION_WALKTHROUGH.md), [reading contract](READING_CONTRACT.md)): compatibility with declared ontologies; a way into a store by what its tables mean
   ("51 tables, how do I understand them?", "what is a node?"); a span's offsets selecting the text they point to.
9. **What deserves a node on the canvas, and in what shape.** First answer (2026-12-08, DECISIONS.md "What a node
   is"): a recorded row with a verified identity. A reading's thing is shown by placing the rows it is read from
   ("show on canvas" in its Reader); a reading adds no marks of its own. Open: whether a thing read from several rows,
   or a link recorded on a connection row, should one day be one mark; shapes per kind of row.
10. **Architecture, without changing behaviour,** once behaviour is solid: logic out of React components into
   plain modules; the graph library behind a small interface of our own; the largest components
   (`SourceWorkspace.tsx`) split; the World stylesheets that `src/panels/styles.ts` still loads first sorted into
   Source's own sheets, keeping only the rules in use (their `world__` class names go with them).
   Done 2026-12-16: `src/world` split by what each file is: the field engine in `src/canvas` (marks, filaments,
   renderer, motion, the schema canvas, and the relation shapes it draws, once `src/api/world.ts`), the docks and
   chrome in `src/panels`; World names renamed for what they are (`FieldRelation`, `Filament`, `useAppIcon`,
   `shellStyle`, `Overlay.tsx`, `overlayChrome.tsx` and the like). No behaviour changed.
   Done 2026-12-16, first cut of `SourceWorkspace.tsx` (1,407 → 1,252 lines): the table helpers to plain functions
   (`sourceRelations.ts`), the focus request to `useFocusRequest`, the bulk-run engine that keep all and group
   expansion share to `useBulkRuns` (where item 11's rework starts), and the restore's read-and-verify to
   `rereadStoredField` (`sourceRestore.ts`). Next: Back history touches fourteen pieces of workspace state, so it
   waits for that state to become one reducer; that, not more hooks, is what shrinks the file further.
   Done 2026-12-16: the field-laws check (`scripts/check_field_laws.py`, in CI): in the application's stylesheets
   sizes, weights and durations come only from their scales, or say why (`field-laws: allow:`). The literals
   counted on 12-08 had already gone, except three reduced-motion switches, now annotated as the others were;
   the structural SQLite page and the icon preview keep their own pixel sizes and are named as outside it.
   Done 2026-12-22: what nothing reached was removed: World's schema canvas (`SchemaCanvas.tsx`, loaded for one
   palette constant) with its graph builder, memory and standing marks; unread design values; and 286 of the
   style rules, whose classes no code can produce. No behaviour or look changed: every element's computed style and
   the pixels were compared across 126 screens (light and dark, three widths). Kept though unused: parts of
   `motion.ts`, for the physics work.
   Done 2026-12-22, the rest of this item ([ARCHITECTURE.md](ARCHITECTURE.md), DECISIONS.md "Boundaries in the code"):
   the design in one module of four layers (`src/design`); the canvas as a scene in KI's words, with G6 only in
   `src/g6`; the workspace's state as plain data outside React (`workspaceState.ts`; `SourceWorkspace.tsx` 1,252 → 894
   lines, 55 → 15 pieces of state); one storage module; the stylesheets sorted by what they style and listed in one
   file; four small dependencies dropped; every browser test in CI, and a script that holds the boundaries. Left: the
   `world__` class names, and splitting the Reader's and the table's halves out of `SourceWorkspace.tsx`.
11. **Keep all, reworked from the start.** Hidden for now (turned on with the local flag `ki.source.keepAll`; its
   tests turn it on). To decide again, from what it is for: where it lives (it no longer has a footer of its own),
   how a run in progress and its stop are shown, how its outcome is said ("stopped · kept 498 · 2 already on the
   canvas" sat misaligned in the footer), what "remove set" is beside it, and where the reason rows cannot be
   placed is said once it is not beside the button.
12. **The canvas's visual states and their transitions** (started 2026-11-29, `fix/canvas-stability`; continued
   2026-12-01): look for bugs and inconsistencies in how marks, names, selection, hover, focus and connections move
   between states.
   - Done: hiding a table fades its records where they stand and showing it fades them back (it collapsed them like
     a removal); every record hidden says "all hidden · show all" (the canvas went blank; copy row C9 to approve);
     placing a record shows a hidden table again and leaves the schema view; a stage no longer re-animates every
     element (G6's `setNode`/`setEdge` refresh the whole field); a restyle no longer leaves its changes queued in
     G6's model; a mark removed under the pointer takes its hover; emptied after a refresh, the next record is born
     and framed; pass-through skips a fading line; the reference-scoped chip is centred; restored canvas reconciles
     selection/theme changes arriving before `ready`; `restyleCanvasData` falls back to a draw when a changed mark is
     unbuilt and `convergeStrandedToFrame` heals stranded node fill/selection paint; orphaned real pointer drags
     (e.g. a mark destroyed mid-drag where G6 drops `dragend`) recover on `pointerup` and close `DragElement`'s
     batch so selection hollows and edge picking keep working; a drag that did not move its mark no longer eats the
     click; dragging a standing mark during another mark's removal preserves its live position instead of snapping
     back; finished `fill: "both"` fade animations clean up on finish; `transitionCanvasData` awaits still-running
     edge `key`/`label` sub-animations dropped by G6 5.1.1 `executor.js:84`; `resize` is serialized onto the draw
     lane; `source-canvas-parity.spec.ts:138` Linux FreeType `capitalCentring` threshold fixed (0.31px vs macOS
     0.81px).
   - Fixed 2026-12-16 (two causes, both seen in traces): a key press on a panel control was sometimes lost, so a row
     did not open or Back did not go back (`source-canvas-motion.spec.ts:74` and `:106`, `source-ux-live.spec.ts:162`,
     `source-placement-mocked.spec.ts:170`).
     First, the tests: a panel's new content stays `visibility: hidden` for two frames so its fade has a first
     pose (`usePresence`), and Playwright's `press` does not wait for visibility, so under load Enter went to the
     body. Panel locators now match only content that has faded in (`.motion-swap__is.is-in`, #30), and the
     presses and focus moves through unscoped panel locators wait for it (`pressShown`, `focusShown` in
     `tests/source-navigation.ts`).
     Second, a race inside `press`: it focuses by script, then sends the key. Closing the Reader in the compact
     layout returns focus to Tables a frame or two later, and that return could land between the two, so Enter
     went to the heading instead of Back. A person's Tab or click cannot be split that way; the test now waits
     for the return to land before pressing, as its other Escape steps did.
   - Not reproduced 2026-12-15: the parallel-connection counts (`source-canvas-parallel.spec.ts:17`, noted 2026-11-28),
     36 runs on two pinned cores, with and without two workers competing. CI does not run that file.
   - Crowded-field check (item 14), 2026-12-15, the 66-mark walk (Iron Maiden, its 21 albums, the tracks of 4): paint
     order holds (strokes, marks, names); the artist's 21 fanned names stand clear; 49 clicks on fanned names and
     discs each selected what was under the pointer. One fault, fixed: discs rest below full fill (`nodeAlbedo`), so
     they were tinted glass, and every stroke beneath showed through darkly while the pass-through drew the same
     crossing again in the label colour, the dark copy visible in the gap left for the name. Owner's choice: discs
     are opaque. Each stands on a ground of the field's colour (`src/g6/mark.ts`, node type `ki-disc`); light,
     motion and naming still act on the fill, and the pass-through is the one account of a crossing.
     Strokes too (owner, 2026-12-15): drawn at half strength, they compounded where they overlapped, so lines
     converging on a disc or lying along one another read darker, a weight nothing chose to say. A stroke is now
     drawn as the opaque shade its ink makes over the field (`strokeShade` in `src/g6/line.ts`); light and fades move
     the shade, and where strokes cross one is simply on top.
   - Open: opening the Reader's references disclosure timed out (`openSourceReferences`, 10 s) in
     `source-ux-live.spec.ts:107` three times in one batch of six, while a 194 MB capture ran beside it; 36 later
     runs passed, with and without the opaque discs and on two pinned cores.
   - Seen 2026-12-22 while comparing builds, on `main` as well, not fixed: after a quick drag the dropped mark
     sometimes keeps its hover light once the pointer has left (about half the runs); which of two overlapping schema
     names is in front differs from one launch to the next, because the tie is broken by an id that changes.
     (A third, the schema's legend squeezed into a narrow column, went with the legend.)
13. **Canvas presentation and layouts** (second priority after the ontology layer, decision of 2026-12-01): research
   and design for how information is arranged and located on the canvas (layouts, grouping, overlap handling, and
   revisiting `separate` and `reveal`, which are removed from the Source UI until then).
   Research done 2026-12-08 ([CANVAS_PRESENTATION.md](CANVAS_PRESENTATION.md)): measured sprawl and crossings, one
   experiment, three directions; recommended A (World's `gather` and `separate` back, links on expansion), then B
   (regions by table). Waiting for the owner's choice.
   **On definitions, six ways to choose from** (2026-12-25, DECISIONS.md): `near`, `tree`, `layers`, `sides`, `rings`,
   `groups`. Source's records are untouched. Open: which of them stay; regions with a name for `groups`; whether Source's
   schema should have `layers`.
14. **Canvas layering and overlaps** (added 2026-12-01): review how layers and overlaps are rendered and ordered —
   when a line crosses an unrelated node (strokes vs pass-through segments), when nodes overlap each other (stacking
   order, readability, hit-testing), and how labels and selection rings sit over crowded marks.
   Reviewed 2026-12-08 (CANVAS_PRESENTATION.md §5): layers and crossings already have designed answers; what is left
   is a crowded-field check, folded into 12.
15. **The reading layer, replacing World** (decision of 2026-12-07): once 8's design is done, a reading contract written as a
   specification from the 2026-12-07 decisions ([draft](READING_CONTRACT.md)), evaluated over Source's capture (`prepare_world_from_capture`), then a
   reading level inside the Source workspace replacing the World page and `/world/*` adapter. The shared canvas and
   Reader engine in `src/world` is kept (moved under 10).
   In three steps:
   1. **Source verifies declared unique keys** with the same checks, budgets and states as primary keys (decision of
      2026-12-07; done: `/search` `mode=unique_key`, `unique_keys` in `/schema`).
   2. **The reading backend** (done 2026-12-07, `adapters/reading/`): loads Ossie readings (`--reading`), evaluates
      them over the capture, serves `/reading/v1/*`; all seven conformance items pass.
   3. **The reading level in the Source workspace,** replacing the World page and `/world/*` (done 2026-12-08): the
      level switch, things in the dock, a thing in the Reader, rows and things leading to each other
      ([§9](READING_CONTRACT.md#9-the-reading-level-in-the-source-workspace-2026-12-08)); the World page, its adapter
      (`adapters/world`), its examples and its browser tests removed. Later: things on the canvas, thing search.
   Not now: comparing two captures under one reading (identities allow it later).
   **The reading level's UI is a draft** (owner, 2026-12-08): its vocabulary (thing, kind of thing, facet, backed
   by, on its own row / elsewhere) and its layout follow the API's shapes rather than a decided purpose. To be
   redesigned with the owner, starting from what the level is for (browsing the store as things, or checking a
   reading against the rows) and what things are called. The backend and its contract stay.
   **Hidden from the interface** (owner, 2026-12-15) until then: the workspace does not ask for readings, so no
   level switch, "backed by" or thing shows. Code, backend and `--reading` stay; the local flag
   `ki.source.readingLevel` turns it on, as its test does.
16. **Keep a native port possible** (owner, 2026-12-08; DECISIONS.md "GPUI: a long-shot native port"). Nothing
   is being ported; these keep the frontend's logic translatable:
   - **`d3-force` removed** (done 2026-12-08). Its only live use was `relax.ts`, a collision-only settle after each
     placement; `ringSlot` had already chosen a clear slot (64 probes), and over 716 measured placements (a 66-mark
     expansion walk, 500 rows kept in one batch, 150 follows from random marks) it moved nothing. `ringSlot` now
     walks outward until a slot is clear, which always ends. Removed with it: `relax.ts`, World's working set
     (`workingSet.ts`, 1,072 lines, reached only for two types) and the uncalled `separateSourceRecords`. G6 and
     AntV G still bundle `d3-force` themselves; our code no longer imports it.
   - **Fold into architecture (10):** logic out of React components, G6 behind our own interface.
   - **The development pages** (`/sqlite`, `/controls`, `/icon-preview`) would not be ported.

17. **Folding, off for now** (owner, 2026-12-23: "disable folding altogether for now"): an item that only links two
    others standing on the line between them. Its code and tests stay, behind `ki.source.folding`. To decide if and how
    it comes back: whether it helps at all, its look, and which items may.
18. **Source takes the new marks** (owner, 2026-12-23: "not tonight"): tables and rows as squares, outlines for kinds, as
    on definitions. It is a change of look only, since both pages share one canvas. To settle with it: whether rows of a
    plain database become squares, and Source's second `clear`, which means "back to records".
19. **A drag starts late** (seen 2026-12-23, both pages): a tenth of a second and 10 px after the press. The renderer's
    default; to try shorter.
20. **Where the camera goes when something is selected from elsewhere.** To discuss (owner, 2026-12-26): "when you
   select a node in anyway that is not by directly clicking on it, the camera should pan to centre it, zoom
   unchanged". Now, on both pages, it moves only if the mark is out of view, and then by the shortest way, so the mark
   stops at the edge of what the panels leave (`src/canvas/framing.ts: revealDelta`). Measured on definitions: free
   from 420 to 1060, middle at 740; one brought back from the left stopped at 503. To settle: whether one already in
   view is centred too, where a line's centre is, and what Back does.

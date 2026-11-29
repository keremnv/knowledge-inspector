# Roadmap

What is planned after the open pull requests, in rough order. Decisions are in `DECISIONS.md`; this is only the
list of what comes next.

1. **Column filtering** (decision of 2026-11-28): server mode, the chip row and "+ filter", the column menu and one
   footer (all built; in review).
2. **Reader:** a follow read its record twice (fixed; in review). The list of what is on the canvas, shown only while
   it has keyboard focus, is decided with the canvas's find (6): a find scoped to the canvas would be that list.
3. **Prose cleanup:** the copy table is approved (`src/ui/copyTable.ts`, `/controls#copy`, kept as the record); apply
   it area by area, each with before and after screenshots, marking each row applied.
4. **Documentation cleanup** (built; in review): `README.md`, `API_CONTRACT.md` and `docs/` brought in line with the
   interface as it now is; what was said twice now points to one place; the whole Python tree runs in one
   `python3 -m pytest` (root `conftest.py`).
5. **Filters that come from relationships** (after column filtering): each a set taken from something already in
   view, said as part of one sentence ("evidence · referencing F1 through holder · not on canvas"):
   - by the canvas: rows already on it, or not yet;
   - related to a record, chosen inside the table (typed or picked from the canvas), offering each declaration
     that fits;
   - the same value as one in the Reader ("outcome is not_met");
   - whether a relationship is present ("findings cited by another finding", "spans no evidence cites");
   - what connects records selected on the canvas (the rows that reference both).
6. **The canvas's find:** reconsider its scope: perhaps only what is on the canvas rather than every table.
7. **The agent side** (decision of 2026-11-28): an agent's answer opens in KI as a set ("from a query · 12
   rows"), verified row by row, with the query under details; and a description of the store an agent can read.
8. **The ontology layer:** compatibility with declared ontologies; a way into a store by what its tables mean
   ("51 tables, how do I understand them?", "what is a node?"); a span's offsets selecting the text they point to.
9. **What deserves a node on the canvas, and in what shape.**
10. **Architecture, without changing behaviour,** once behaviour is solid: logic out of React components into
   plain modules; the graph library behind a small interface of our own; the largest components
   (`WorldCanvas.tsx`, `SourceWorkspace.tsx`) split.
11. **Keep all, reworked from the start.** Hidden for now (turned on with the local flag `ki.source.keepAll`; its
   tests turn it on). To decide again, from what it is for: where it lives (it no longer has a footer of its own),
   how a run in progress and its stop are shown, how its outcome is said ("stopped · kept 498 · 2 already on the
   canvas" sat misaligned in the footer), what "remove set" is beside it, and where the reason rows cannot be
   placed is said once it is not beside the button.
12. **The canvas's visual states and their transitions:** look for bugs and inconsistencies in how marks, names,
   selection, hover, focus and connections move between states. Already seen: a selected plate's box not following
   its name when hover moves it (`source-canvas-parity.spec.ts:138`, failing on main); a held disc's name and the
   parallel-connection counts flaking under motion (`inspector.spec.ts:785`, `source-canvas-parallel.spec.ts:17`); a
   compact panel's focus after travel and Back flaking with motion on (`source-ux-live.spec.ts:164`).

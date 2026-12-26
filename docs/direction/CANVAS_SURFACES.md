# The two canvases: where they differ

2026-12-22, at `a5cef8d` on `prototype/definition-canvas`. The owner, after using both: the definitions page looks sloppy beside Knowledge Inspector's own canvas, which has been through far more testing; they must become one, and he strongly prefers **what KI had**. This page only maps the differences. Reconciling them is a separate job. Nothing was changed.

> **2026-12-23: reconciled; on `main` since 2026-12-26.** Definitions now runs on KI's canvas, with one component between every page and the renderer. The numbers below are kept as they were found; this is what became of them. What was decided, and why, is in [DECISIONS.md](../DECISIONS.md). **How the canvas behaves now, and where to change each thing, is in [CANVAS_BEHAVIOUR.md](../CANVAS_BEHAVIOUR.md); use that, and this page only for history.**
>
> | | Numbers |
> | --- | --- |
> | **Gone, because the wiring is one** | 1 to 5, 7, 8, 10, 11, 12 |
> | **Decided by the owner** | 13 and 14 (names always shown, and they come to what one looks at), 22 (lines at half), 25 (words under a name only on looking) |
> | **Settled by Claude, to overrule** | 15 (KI's stack that opens), 51 (a faint fill), 8 (hiding a line, and three ways back) |
> | **Movement repaired** | 44 to 47 (every part comes and goes with its mark or line) |
> | **Movement designed** | 48 and 49 (`arrange`), 50 (folding) |
> | **Around the canvas** | 27 to 35, 37 for definitions, 52 |
> | **Kept from definitions** | 38 to 43, now KI's too |
> | **Left as they are** | 6 (a line behind a mark it doesn't join: only records show it), 16 to 21, 23, 24, 26, 36 (an address for what is open) |
> | **Changed since, by the owner** | 13, for both pages: a selected mark keeps the names of its lines (2026-12-23) |
> | **Left open** | Source's schema view still has a `clear` that means "back to records" (37). Number 9 was checked, and had never made a difference |

**How it was made.** Both canvases' code read side by side, then the same gestures made on three canvases (records, the schema view, definitions) in a real browser with motion on, over Chinook and Mondial. *Measured* means seen there. *Code* means read, not seen.

## 1. The short of it

**There is one engine, wired twice.** Both canvases use the same renderer (`src/g6`), scene, sizes, motion, light and selection dots. What differs is the piece between: `SourceCanvas.tsx` with `sourceScene.ts` for KI, and `DrawingCanvas.tsx` with `drawing.ts` for definitions (and the marks page). The second was written new for the prototype. It asks less of the engine, and answers some of its questions with a blank.

**Corrected the same evening:** that is not all of it. The new marks brought parts the renderer had never had (counts, arrowheads, cups, balls on lines, columns in a square), and its animations leave them out. Those faults are in the shared engine, so KI's canvas would get them too the day it takes the new marks (section 5a).

So this is not two engines to merge. It is five different things:

| | Where | How many |
| --- | --- | --- |
| **Lost.** KI does it, definitions doesn't, and nobody chose that | Sections 2 and 5 | 23 |
| **Broken or missing motion** (added after the owner asked) | Section 5a | 9 |
| **Chosen by Claude** for the prototype, against how KI does it | Section 3 | 7 |
| **Chosen by the owner** for definitions | Section 4 | 7 |
| **Ahead.** Definitions has it, KI's canvas doesn't | Section 6 | 6 |

Speed is not among them: hovering and dragging ran at a steady 60 frames a second on both (headless, 7 to 38 marks).

## 2. Lost on the canvas

| # | | KI's canvas | Definitions | Known from |
| --- | --- | --- | --- | --- |
| 1 | **A new mark's selection** | The dots wait until the mark has arrived | A full-size ring of dots stands round a speck that is still growing, for about 0.1 s | Measured |
| 2 | **Selecting a line** | Lights the marks at its ends, and on outward | Lights nothing | Measured |
| 3 | **Selecting a mark in a crowd** | Its lines spread so their names can be read. 4 bent on Mondial's schema | None bent in the same test, so selecting moves nothing. The spreading is switched on; probably names in the middle of their lines (13) already stand far enough apart for it to do nothing | Measured |
| 4 | **Selecting a line of a selected mark** | The spread stays open | It closes | Code |
| 5 | **A mark put down on another** | Stays in front | Goes back to its old place in the stack | Measured |
| 6 | **A line behind a mark it doesn't join** | Among records, goes on faintly across the mark, so it isn't read as ending there | Vanishes at the rim | Code |
| 7 | **Pointing at a line** | A tooltip with its two ends and its name | Nothing | Code |
| 8 | **Right press, or Delete, on a line** | Among records, hides it | Nothing | Measured (right press) |
| 9 | **While a mark is held** | What is lit and named is frozen | Not frozen. No visible effect found | Code |
| 10 | **After a refresh** | Among records, marks, places, zoom and view come back | All lost: it starts again | Measured |
| 11 | **Bringing a line into view** | Yes, with its two ends | Only marks | Code |
| 12 | **Spreading and squares** | Every mark there is round, so it is right | The spread takes every mark for round. Tables are square | Code |

## 3. Chosen by Claude, against KI's way

By the owner's preference these go back to KI's way unless he says otherwise.

| # | | KI's canvas | Definitions | Why it was done |
| --- | --- | --- | --- | --- |
| 13 | **Where a line's name stands** | A fixed distance from the mark one is looking at, and it moves there on hover | The middle of the line, always | A name that doesn't move can be found again; the arrangement keeps room for it |
| 14 | **When names show** | Among records, only near what is looked at. In the schema, always, and `show` turns them off | Always. No way to turn them off | Few marks at first |
| 15 | **Several links between two marks** | One line; a count, which opens into the names stacked on it | One line, "3 links"; the names are in the Reader | One Reader for all |
| 16 | **Where marks go** | A ring round what it came from; the schema on an alphabetical ring. Nothing moves unless dragged | A search for a free place; `arrange` moves everything | Room for long names |
| 17 | **Zoom at the start** | Records at 100% | Fitted: 90% on Chinook, 84% on Mondial, so 9 px names are drawn at about 8. The schema view is fitted too, and worse (76% on Chinook) | To show it whole |
| 18 | **Pressing in the left list** | On a table: opens it. On a row: opens and places it | Places it and opens the Reader | No table of rows to open |
| 19 | **Pressing empty canvas** | The Reader goes back to the open table | The Reader shows the ontology | An introduction |

Numbers 13, 14 and the line's grey (22) probably make most of what looks sloppy: every line is as bright as the marks' edges, every line has its name, an arrowhead, and nothing answers when one looks closer.

## 4. Chosen by the owner for definitions

Kept, unless he reopens them. Two pull against "what we had".

| # | | KI's canvas | Definitions |
| --- | --- | --- | --- |
| 20 | **Marks** | Solid discs for everything, tables too | Round for meaning, square for storage; outline for a kind |
| 21 | **Dotted** | Only for a reference that is not verified | Also a mark with nothing recorded under it |
| 22 | **A line's strength** | Half: quieter than marks, "so names read over it" | The same grey as marks. *He asked for one grey, for the new marks. It is also the largest visible difference. To look at again* |
| 23 | **Ends of lines** | None: direction is said in the Reader | An arrowhead; a cup for "is a kind of" |
| 24 | **Folding** | None | An item that only links two others is a bead on the line |
| 25 | **Words under a name** | None | A count, "not connected", "+3". *Clutter grows with these; to look at again* |
| 26 | **Ground** | Light or dark for records; black for the schema | Black |

## 5. Lost around the canvas

Same docks, headers, fields and bars. What differs is how much is done with them.

| # | | KI | Definitions | Known from |
| --- | --- | --- | --- | --- |
| 27 | **Escape** | Closes the Reader, then the tables | Nothing | Measured |
| 28 | **The hide key** (`.`) | Hides the bars and panels | Nothing | Measured |
| 29 | **Back** | In both panels, with everything as it was | None | Code |
| 30 | **Changing what the Reader shows** | The old fades into the new, over about 0.3 s; scroll and opened parts are remembered | Cuts, within one frame; starts at the top | Measured; the scroll from code |
| 31 | **Keyboard focus** | Follows into the Reader and back; goes somewhere sensible after a removal | Stays where it was, or is lost with the control | Code |
| 32 | **Find on the canvas** | In the bar | None | Seen |
| 33 | **`show`** | Hides lines, or a table's records, without removing them | None | Seen |
| 34 | **Messages** | Fade in and out; "restoring…", "all hidden", what did not come back | Appear and vanish. "the 8 linked to the most others" stays until something is added or removed | Code |
| 35 | **A database that has closed or changed** | Stops, says so, offers a way on | An error in a panel, or stale marks | Code |
| 36 | **An address for what is open** | A record can be linked to | None | Code |
| 37 | **"clear"** | Takes everything off, at the foot of the *tables* panel. In the schema's bar, the same word means "back to records" | In the canvas's bar. *Three places, two meanings* | Seen |

The top bar differs too: KI offers light or dark and hides the bar on the schema; definitions offers its ontologies and a link to the source.

## 5a. Motion

Asked for by the owner: "the slop is also in interaction effects". He was right, and the first pass had only filmed one mark arriving. Each effect was then filmed 32 ms at a time, and the faults confirmed in real time.

KI's motion is one design (`src/design/motion.ts`): things arrive with a push and leave with a pull, lines let go before a mark collapses, a line never arrives before its ends, and what stands never moves by itself.

**Parts the animation doesn't know.** The renderer grows, shrinks and fades a mark's body and name, and a line and its name. The parts added for the new marks are not in that, so they appear at once and vanish at once.

| # | What one sees on definitions | Measured |
| --- | --- | --- |
| 44 | **Counts float.** "347", "not connected" stand alone before their marks exist, and for a moment after they go | 11 at once for 0.3 s on `start again` |
| 45 | **Arrowheads, cups and balls float.** They wait in empty space for their lines, and stay behind when lines have gone | 12 at once for 0.4 s on `start again`; 3 for 0.3 s on folding |
| 46 | **A table's columns come first,** at full size. The square then grows up through them | Filmed, over about 0.15 s |
| 47 | **A selected item that folds loses its edge at once.** Its name and count hang there for 0.3 s. *A selected record in KI has no edge of its own either; not filmed* | Filmed |

**Movement that breaks KI's rules.**

| # | | |
| --- | --- | --- |
| 48 | **`arrange` is a heap.** Marks fly through one another. Lines and their names don't travel with them: they come off by up to 390 px and find their marks again about 0.1 s later | KI has nothing like it: marks there only move by hand, with their lines attached |
| 49 | **Then the view jumps.** The new zoom is applied in a single frame, after the marks have landed | KI's camera glides |
| 50 | **Folding is not one movement.** The item opens some 200 px from the ball it was, while the old line fades, arrowheads float, and the new lines come last | Nothing shows that the ball *became* the item. The owner asked to be reminded of this one |

**Answers that are missing.**

| # | | KI's canvas | Definitions |
| --- | --- | --- | --- |
| 51 | **Pointing at a mark** | The whole disc brightens, its neighbours a little, and names come to the near end of their lines. Among records they fade in | A thin edge goes from one grey to a lighter one. Nothing else |
| 52 | **Changing level** | Records and schema both stay open; the ground eases from white to black in 0.2 s | Definitions and source are two pages. Black, a white screen (0.4 s in the development build, less in a real one), black again, and everything placed is gone |

Not missing, though the code is there: KI's own squeeze under a press has been switched off for some time.

**What it means for the job.** 44 to 47 are one repair in the renderer: teach it the new parts. It must come before KI's canvas takes the new marks. 48 to 50 need designing, not only repairing. 51 mostly follows from where names stand and when they show (13, 14), and from an outline having so little to brighten: a decision, below.

## 6. Where definitions is ahead

Going back to KI's canvas must not lose these.

| # | | |
| --- | --- | --- |
| 38 | **Dots that hand over** | A dotted mark's own dots set off, and settle again. No jump |
| 39 | **Lines and names that know a square** | They measure from its side. KI's take every mark for round, and must learn this before it has squares |
| 40 | **Two lines side by side** | A link and an "is a kind of" between the same two |
| 41 | **Names that break where words meet** | `Production / Licence` |
| 42 | **An arrangement on request** | A stand-in, but KI has none |
| 43 | **Drawing by meaning** | One asks for "a concept, not connected", not for a shape. The marks page and the canvas cannot drift apart |

## 7. The same question answered twice in the code

What makes them drift: each pair must be changed together, and only KI's half has been worn in.

| Question | KI | Definitions |
| --- | --- | --- |
| React to renderer | `SourceCanvas.tsx` (280 lines) | `DrawingCanvas.tsx` (163) |
| Things to a scene | `sourceScene.ts` | `drawing.ts` |
| What is lit and named | `sourceAttention`, over marks and lines | inside `drawScene`, over marks only |
| Where a name stands | `stations.ts` | the middle |
| Several lines, one pair | `parallelLabels.ts` | `linksBetween`, and `aside` |
| Where a mark goes | `fieldPlacement.ts`, `schemaRing.ts` | `freePlace`, `arrange.ts` |
| What is placed and selected | `sourceField.ts`, `workspaceState.ts` | `workingSet.ts` |
| The page | `SourceWorkspace.tsx` | `DefinitionsPage.tsx` |

**The schema view is a third surface.** It is KI's canvas drawing the same kind of thing as definitions: kinds, on black, all at once. The plan already is that it becomes a plain database's definition canvas, so it is the natural place for the two to meet.

**Tests.** KI's canvas has browser tests for drags interrupted by other changes, lost pointer releases, late fonts, touch, crowding, restoring and refreshes. Definitions has almost none: one drags a mark, none interrupts anything. Unifying under KI's wiring brings them along; the reverse would not.

## 8. What the job will have to decide

Not now. Listed so that the job can begin with them.

1. **Line names:** near what is looked at (13), and shown only then (14)? If always shown, off by `show`?
2. **The grey of lines** (22): half again, or as bright as marks?
3. **Words under names** (25): which stay at rest, and which only on looking?
4. **Several links** (15): KI's stack that opens, or the Reader?
5. **Hiding a link** (8): what does it mean for a definition, and how does it come back?
6. **What is kept** after a refresh (10): the arrangement, per ontology?
7. **The bar** (32, 33, 37): one set of verbs for both levels, and one meaning for "clear".
8. **When KI's records and tables take the new marks** (20): in the same job, or after? They are the reason for number 39.

9. **How an outline answers** (51): a disc can brighten; an edge hardly can. A faint fill on pointing would be the simplest.

**A safe order:** the renderer learns the new parts (44 to 47); then the plain losses (1 to 12, 27 to 31), since they need no decision; then the decisions above; then one wiring in place of two. Or the wiring first, which fixes most of the losses at once and risks more, but none of 44 to 50. Also for that job.

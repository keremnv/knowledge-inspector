# How the canvas behaves, and where to change it

One row for each thing one can see or feel on a canvas: what it does now, the value, and the one place that decides it. **To tweak something small, find its row, change that place, and correct the row.** Why it is so is in [DECISIONS.md](DECISIONS.md) (2026-12-23, "One canvas, and it is KI's").

**Both pages.** Source and definitions run on the same canvas (`src/stage/CanvasStage.tsx`), so a change here changes both, unless the row says otherwise. What a page only passes along as an option is in the last table.

**It cannot go stale unnoticed.** `scripts/check_architecture.py`, in CI, looks up every `file: NAME = value` on this page and fails if the file no longer says it.

Distances are pixels at 100% zoom, times are milliseconds, strengths run from 0 to 1.

## Names on lines

| What one sees | Now | Where |
| --- | --- | --- |
| **With a mark selected, the names of its lines stay at it,** whatever is pointed at, pressed or dragged | Selection wins over the pointer (owner, 2026-12-23) | `src/canvas/stations.ts: bondStation` |
| With a line selected, its name stays where it is | The same | `src/canvas/stations.ts: bondStation` |
| With nothing selected, a name comes to the mark pointed at, either way | And stays there until another one is pointed at | `src/canvas/stations.ts: bondStation` |
| Pointing at a name does not move it | | `src/canvas/stations.ts: bondStation` |
| How far a name stands from its mark | 52 from the rim to its middle | `src/design/sizes.ts: along = 52` |
| A long name keeps clear of the rim | 18 of air | `src/design/sizes.ts: rimGap = 18` |
| **On a line shorter than twice that, it stands in the middle:** any farther and it would be on the other's side | | `src/canvas/lineNames.ts: lineNameStation` |
| Where a name rests before anyone looks | Source: near the mark the reference starts from. Definitions: the middle, where `arrange` left room | `src/source/sourceScene.ts: rest`, `src/ontology/drawing.ts: rest` |
| Which names show | Those within one step of what one looks at, or all (last table) | `src/design/light.ts: NAMING_HOPS = 1` |
| Several on one line: a count, which opens into a stack when one of its marks is selected or it is pressed | At most 4 in the stack, 4 apart | `src/canvas/parallelLabels.ts: parallelLabelPlan`, `src/design/sizes.ts: stackMax = 4`, `src/design/sizes.ts: stackGap = 4` |
| A selected mark's lines spread, so that their names can be read | At most 0.4 radians each | `src/canvas/fan.ts: SPREAD_MAX_DEFLECT = 0.4` |
| **What is over what:** lines, then the names on them, then marks. A name goes under a mark as its line does, so nothing that is about something else is ever on a mark | The three never change places | `src/canvas/fieldLayers.ts: PAINT_LAYER_STROKE = 0`, `src/canvas/fieldLayers.ts: PAINT_LAYER_NAME = 1`, `src/canvas/fieldLayers.ts: PAINT_LAYER_MARK = 2` |
| **In each of the three, what one looks at is in front:** selected, then pointed at, then put down last. A mark brings its lines and their names forward with it | The same on every canvas, whatever was put down before | `src/canvas/paintOrder.ts: orderScene` |
| **At rest every name that shows can be read.** Each stands on its own line as near the middle as it can, clear of marks and of other names; other lines it may cross. With no such place it is left out until one looks at it, or at what it joins | 4 of air. Worked out again when marks are arranged or put down, not while one is dragged | `src/canvas/clearNames.ts: restingPlaces` |
| A name that comes to a mark goes on along its line when another mark is in the way, also in the spread of a selected mark's lines | | `src/canvas/clearNames.ts: clearPast`, `src/canvas/fan.ts: planFan` |
| How near a press must be to mean a name | 6 round it, at least 22 in all; the nearer of two wins | `src/g6/namePick.ts: HIT_PAD_PX = 6`, `src/g6/namePick.ts: HIT_MIN_REACH_PX = 22` |

## Marks and lines at rest

| What one sees | Now | Where |
| --- | --- | --- |
| A disc; an outline's edge | 90 across; 1.5 | `src/design/sizes.ts: diameter = 90`, `src/design/sizes.ts: edge = 1.5` |
| **A square is tight round its text,** in two rooms: the name in the middle of its own, the fields evenly under the rule | 13 from field to field; 10 from the rule and from the bottom edge to the middle of the words beside it, the name's too; 7 at the sides. So capitals stand 7 clear of every line | `src/design/sizes.ts: step = 13`, `src/design/sizes.ts: top = 10`, `src/design/sizes.ts: side = 7` |
| How narrow or wide it may be; how many lines it lists | 40 to 130; 4 | `src/design/sizes.ts: narrowest = 40`, `src/design/sizes.ts: widest = 130`, `src/design/sizes.ts: words = 4` |
| The same on every machine: a name is put back by what the renderer lifts it, which follows from how tall the font measures there | | `src/g6/mark.ts: settleName` |
| Everything in a table is in mono and of one size: its name, and under the rule its fields and the count of the rest | 8. A new size wants a new `step`: about 5 more than it | `src/design/sizes.ts: SMALL_MONO = 8`, `src/canvas/squareFace.ts: FONT_MONO_FAMILY` |
| The mono: Red Hat Mono, on trial. To change it: the package, its two imports, the family's name | | `src/design/type.ts: FONT_MONO_FAMILY`, `src/main.tsx` |
| Where the rule under the name stands | Between the two rooms | `src/canvas/squareFace.ts: squareFace` |
| **Lines are quieter than marks** | Half as bright | `src/design/sizes.ts: strength = 0.5` |
| The arrowhead and the cup: their sizes. The cup's arms end on its mark's edge | 7 by 8; 6 by 12 | `src/design/sizes.ts: head` |
| Which meaning gets which shape, edge and end | The register, one table | `src/design/language.ts: markLook`, `src/design/language.ts: lineLook` |
| Dots: from one to the next | 4.5 | `src/design/sizes.ts: DOTS` |
| Two lines side by side between the same two | 14 apart | `src/ontology/drawing.ts: ASIDE` |
| Text sizes | One scale | `src/design/type.ts: TYPE_SCALE` |

## What an edge says

| What one sees | Now | Where |
| --- | --- | --- |
| One edge: a kind with a table, or a rule, of its own | 1.5 wide | `src/design/sizes.ts: edge = 1.5` |
| **A second, thinner one just inside:** none of its own; what is in it is in its narrower kinds | 0.75 wide, 3 clear of the first. It stays when the mark is selected | `src/design/sizes.ts: MARK`, `src/ontology/workingSet.ts: isThrough` |
| **An outline is the grey of the lines** in light and dark; brighter than them in black | 0.5 of the mark's colour, 0.78 in black | `src/design/roles.ts: OUTLINES` |
| Dotted: nothing says where any of it is | A dot every 5.5 | `src/ontology/workingSet.ts: isRecorded` |
| An ontology on its own has only single edges | No mapping, so none of this is known | `src/ontology/workingSet.ts: isThrough` |

## Pointing and selecting

| What one sees | Now | Where |
| --- | --- | --- |
| **What one points at brightens, and nothing else** | 0.55 of what is left. With `neighbour glow` on, in `show` on either page, what is near brightens a little too: down to a quarter at 1.6 steps | `src/design/light.ts: lift = 0.55`, `src/design/light.ts: falloff = 1.6` |
| An outline fills faintly, and its edges stay as they are | 0.28 of that light | `src/canvas/scene.ts: GLOW = 0.28` |
| Light comes and goes as a button's answer does | 68, even | `src/design/motion.ts: hold = 68` |
| **Grooves: off for now** (owner, 2026-12-26), behind `ki.source.grooves`. On `/definitions` a disc shines as a record does under a lamp: two soft wedges opposite each other, under its name and inside its edge. It comes and goes gently, 210 and 142 | 0.04 of that light all over, 0.14 more in the middle of a wedge, and 0.12 all over a square; the lamp at 135 degrees, up and to the left | `src/canvas/scene.ts: GROOVES`, `src/design/light.ts: lamp = 135` |
| The light goes too when the pointer jumps from a mark onto a panel, and comes back if it goes straight back | After the same wait as over open canvas | `src/g6/renderer.ts: leaveCanvas` |
| **Selected or pointed at, never both:** a selected mark has its moving dots and no light, with the pointer on it or not | The same on both pages. Others still brighten when pointed at | `src/ontology/drawing.ts: drawScene` |
| With `neighbour glow` on, light runs along lines: a selected line lights its two marks | Off until asked for; kept in the browser, one answer for both pages | `src/canvas/namedLines.ts: attentionOver` |
| The words under a name (a count, "not connected", "+3") show while one looks at the mark | In mono at 8, 15 under the last line of the name | `src/ontology/drawing.ts: noteShown`, `src/design/sizes.ts: under = 15` |
| **An unbroken edge breaks into its dots where it stands,** then they set off. Let go, they are drawn out until they meet, and are the edge again | Breaks as things arrive, 210; closes as they leave, 142 | `src/canvas/dots.ts: dotsPath`, `src/canvas/SelectionRing.tsx: level` |
| A selected mark's dots move, and one that is dotted at rest settles again when it is let go | 8 a second from the first moment; no picking up or losing speed, for now | `src/design/sizes.ts: speed = 8`, `src/design/sizes.ts: start = 0` |
| While a mark is held, light and names stay as they were | | `src/stage/CanvasStage.tsx: frozenSubjects` |
| Selecting one of a mark's lines keeps its lines spread | | `src/canvas/fan.ts: fanOwnerForSelection` |
| A mark that is put down stays in front of other marks, but not of what one looks at | | `src/canvas/fieldDepth.ts: restackDepths` |
| A tooltip on a line, and on a name that was cut | | `src/source/SourceCanvas.tsx: lineTitle`, `src/ontology/DrawingCanvas.tsx: lineTitle` |

## Movement

| What one sees | Now | Where |
| --- | --- | --- |
| How long things take to arrive, leave, settle | 210, 142, 240 | `src/design/motion.ts: emit = 210`, `src/design/motion.ts: absorb = 142`, `src/design/motion.ts: settle = 240` |
| A line arrives after its marks, and lets go before they leave | | `src/g6/lifecycle.ts: transitionCanvasData` |
| **Every part comes and goes with its mark or line:** counts, columns, arrowheads, beads | | `src/g6/mark.ts: onframe`, `src/g6/line.ts: getHeadStyle` |
| **`arrange`:** all at once, lines attached, the view with them | 520 | `src/design/motion.ts: GLIDE_PLAN = glide(520)` |
| Marks go round each other on the way | | `src/canvas/ways.ts: planWays` |
| The new picture is turned to stay near the old one | Never top for bottom while something means "above" | `src/ontology/workingSet.ts: nearest` |
| **Folding: off for now** (owner, 2026-12-23), behind `ki.source.folding`. Every concept is a mark of its own | | `src/ontology/DefinitionsPage.tsx: featureShown` |
| When it is on: the bead grows into its mark as it leaves the line, and goes back the same way | 320 | `src/design/motion.ts: FOLD_PLAN = glide(320)` |
| The name appears in the second half of that | | `src/g6/glide.ts: between` |
| **What is selected from a panel, a link, find or Back goes to the middle** of what the panels leave, in view already or not; a line by the middle between its two marks. The zoom stays. What is pressed on the canvas moves nothing | 240. The same on both pages | `src/canvas/framing.ts: toMiddle`, `src/g6/camera.ts: centreElement`, `src/source/workspaceState.ts: centred` |
| Fitting everything in view | 48 of margin, 25% to 200% | `src/g6/camera.ts: FIT` |
| Someone who asked for less motion gets none of these | | `src/g6/lifecycle.ts: reducedMotion` |

## Around the canvas

| What one does | Now | Where |
| --- | --- | --- |
| **Escape** closes an open menu, then the Reader, then the left panel; `.` hides everything but the canvas | | `src/panels/overlayChrome.tsx: useDismissableLayer` |
| **Back** in the Reader | | `src/source/SourceWorkspace.tsx: onBack`, `src/ontology/DefinitionsPage.tsx: history` |
| What the Reader shows fades into the next, and remembers where one had scrolled | | `src/styles/Swap.tsx: Swap`, `src/source/SourcePanel.tsx: useSourceScroll` |
| **Find** and **`show`** in the bar | | `src/panels/CanvasFind.tsx: CanvasFind`, `src/panels/ShowMenu.tsx: ShowMenu` |
| **Right press or Delete** takes a mark off, and hides a line | On definitions find, the Reader and `show` bring the line back | `src/ontology/workingSet.ts: hide`, `src/ontology/workingSet.ts: unhide` |
| **A refresh** brings back what was placed, where, and the view | In this tab; each ontology its own | `src/ontology/workingSet.ts: takeOut`, `src/g6/cameraRecorder.ts: createCameraRecorder` |
| **`arrange`** on definitions | Four ways, the last one used marked; pressing that one lays out again: `near`, `tree`, `layers`, `tables` | `src/ontology/layouts/index.ts: LAYOUTS`, `src/ontology/ArrangeMenu.tsx: ArrangeMenu` |
| One that cannot be used is faint, and says why when pointed at | | `src/ontology/layouts/index.ts: whyNot` |
| **`show` has a switch for each type of line here:** `links`, `kind of`, `from`, `joins` | Concepts and tables always stay, and nothing moves. Asking for a line by name, or for a concept's tables, turns its type back on | `src/ontology/workingSet.ts: LINE_TYPES`, `src/ontology/workingSet.ts: showLine` |
| `tree` and `tables` set those switches to the one type they are about | Others can be turned on over it. The next arrangement has them as they were before | `src/ontology/workingSet.ts: ABOUT`, `src/ontology/workingSet.ts: offFor` |
| Any other arrangement goes by the types that are on | `layers` with only `joins` on goes along the joins | `src/ontology/workingSet.ts: tiesHere` |
| `tree` brings the broader kinds, `tables` the tables | They go when another way is chosen, unless one was dragged or is being read | `src/ontology/layouts/index.ts: layOut` |
| The remark on what definitions opens with goes away | After 6 s | `src/ontology/DefinitionsPage.tsx: REMARK_MS = 6000` |
| How many definitions it opens with | All, up to 28; else the 8 linked to the most others | `src/ontology/workingSet.ts: SMALL = 28`, `src/ontology/workingSet.ts: STARTERS = 8` |

## Menus

The rules for every menu: `show` and `arrange` in the bar, find's list, a column's menu. Accepted 2026-12-25; a new menu follows them too.

| Rule | Now | Where |
| --- | --- | --- |
| **1. Only one is open at a time** | Whoever draws it. Opening one closes the one that was open | `src/ui/oneMenu.ts: useOnlyMenu` |
| **2. Pressing a word opens or closes its menu; only a choice inside acts** | One already open because the pointer rests there stays open at the first press, and closes at the next. In the bar a choice leaves the menu open, so another can be tried; a column's menu closes | `src/panels/ShowMenu.tsx: BarMenu` |
| **3. Resting on a word opens it; crossing it does not** | After 150. With a menu of the bar open already, the next word's opens at once. Opened so, it goes 250 after the pointer has | `src/ui/oneMenu.ts: open = 150`, `src/ui/oneMenu.ts: close = 250` |
| **4. Escape closes the menu first, then the panels** | The focus goes back to the word | `src/panels/overlayChrome.tsx: menu = 250` |
| **5. All come and go the same way, box and words together** | Out of their word, 8.6 of travel, on emit and absorb. One menu of the bar for the next is an answer, not an arrival: on hold, in place | `src/styles/presence.css`, `src/design/motion.ts: travel = 8.6` |
| **6. Mouse, keyboard and touch reach all of it** | Enter or an arrow opens, arrows move inside, Tab goes on. A tap opens and closes. What one can only learn by pointing is said on focus and on a tap too | `src/panels/ShowMenu.tsx: BarMenu` |
| **7. On, off and unavailable each look different** | On, or the current one: in ink, with a line under it. Off, or only not the current one: muted. Unavailable: faint, and says why | `src/panels/show.css` |

## Where the pages differ, on purpose

| | Source, records | Source, schema | Definitions |
| --- | --- | --- | --- |
| Marks | Solid discs, for everything | The same | By meaning: round and square, outline and solid |
| Ends of lines | None | None | Arrowhead; cup for "is a kind of" |
| Names on lines | Near what one looks at | Always; `show` turns them off | Always; `show` turns them off |
| A line behind a mark it doesn't join | Goes on faintly across it | Hidden by it | Hidden by it |
| Where new marks go | A ring round what they came from | A ring, by name | A free place; `arrange` on request, in four ways |
| First view | 100% | Fitted | Fitted |
| Pressing in the left list | A table opens; a row is placed and read | A table opens | Placed and read |
| Pressing the empty canvas | The Reader shows the table | The same | The Reader introduces the ontology |
| Ground | Light or dark, as the browser | Black | Black, or dark or light from the top bar |
| `clear` | Empties the canvas, at the foot of the tables panel | *In the bar, and it means "back to records"* | Empties the canvas, at the foot of the left panel |

## Tests that hold this

`stations` and `names-live` (names and the selection), `marks` (the register, squares, counts, light), `dots`, `ways`, `bar-menus` (the rules for menus), `definitions-live` (arrange, folding, hiding, refresh, keys), and Source's own `source-canvas-*`.

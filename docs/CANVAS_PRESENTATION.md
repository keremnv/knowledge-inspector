# Canvas presentation, layouts and overlaps (roadmap items 13 and 14)

**Status: research, 2026-12-08. No behaviour changed.** The layout direction below needs the owner's choice before
anything is built: it decides when marks move, which the canvas has so far promised they never do on their own.

## 1. What the canvas does today

The Source canvas grows by placement. Nothing is laid out as a whole.

- **Arrival.** A placed record takes the next free slot on a deterministic ring round what it came from
  (`fieldPlacement.ts`, `RING` in `design/sizes.ts`), and standing marks never move unless a person drags
  them. (A collision-only settle, `relax.ts`, ran after each placement until 2026-12-08; it moved nothing and was
  removed with `d3-force`, roadmap item 16.)
- **Collisions.** A slot is taken only when it is clear, so marks do not overlap: 0 overlapping pairs in every
  measurement below.
- **Layers (item 14).** Strokes paint under marks, and marks paint under names, with stated `zIndex` (`fieldLayers.ts`).
  A dragged mark comes to the front and keeps that place (`fieldDepth.ts`).
  Discs are opaque (2026-12-15, `g6/mark.ts`): a stroke beneath one does not show through it.
  Strokes are opaque shades (2026-12-15, `strokeShade` in `g6/line.ts`): where they overlap they do not darken.
- **Crossings (item 14).** A stroke that passes under an unrelated disc is redrawn across it, faint, in the disc's label
  colour, and broken round the disc's name (`canvas/PassThrough.tsx`, from the Stack Exchange investigation: a line
  vanishing at a rim was read as ending there).
- **Names.** Bond names stand a fixed distance from the mark being looked at (`stations.ts`). A selection spreads its
  strokes so their names can be read (`canvas/fan.ts`, `g6/fan.ts`), and where names collide the lower rank fades rather than moving
  (`visibility.ts`).
- **Framing.** The camera frames what a person just introduced, inside what the panels leave clear (`canvas/framing.ts`, `g6/camera.ts`).
- **Removed from Source until this item:** `separate` (collision-only settle of everything) and `reveal`/`gather`
  (re-settle one mark's neighbours around it). World had both as named, undoable actions.

## 2. What goes wrong, measured

Chinook, `ki open`, keep-all enabled, 1440×900. "Through" counts each stroke segment that passes inside an
unrelated disc. "Mean" is the mean stroke length in canvas pixels.

| Walk | Marks | Strokes | Through | Mean |
| --- | --- | --- | --- | --- |
| Album 1 and its 10 tracks | 11 | 10 | not measured | not measured |
| Iron Maiden and its 21 albums | 22 | 21 | 6 | 304 |
| … then the tracks of 4 of those albums | 66 | 65 | 65 | 650 |
| The Genre and MediaType tables kept after Album 1 | 41 | 10 | not measured | not measured |

(Each connection is counted once; the renderer reports two edges per connection, and the raw counts were halved.)

1. **A grown field sprawls.** Each set rings round its parent. Once the near slots are taken (21 albums round one
   artist), later sets settle far out, and their strokes cross the field. Stroke length doubles from one set to the
   next. Overlap never happens, but reading does get harder.
2. **Sets with nothing to connect land as a scatter.** A kept table (no connections drawn) rings round the origin
   among whatever is there. The camera frames the new set, so earlier work goes off screen with nothing to say where
   it went.
3. **Marks sit under panels when a set outgrows the clear area.** Album 1's ring put Track 13 and Track 14 partly
   under the Reader. The frame is right; the set is wider than what is left clear.

## 3. One experiment: pull new marks toward their connections

World's arrival settle passed its connections to the solver; Source's passes none. With the connections passed (new
marks pulled toward their parent at the ring's radius, standing marks still pinned), the Iron Maiden walk measured:

| | Without links (now) | With links |
| --- | --- | --- |
| Mean stroke | 650 | 316 |
| Strokes through unrelated marks | 65 | 91 |

Strokes halve in length, but more of them cross marks, because sets pack round the hub. Not shipped: it trades one
reading problem for another, and it is a choice for the layout direction below, not a fix on its own.

## 4. Directions for item 13

**A. Keep growth by placement; add named re-arrangements.** Bring back World's two actions on the Source canvas, as
named and undoable as they were: `gather` (re-settle one mark's neighbours round it, with links) and `separate`
(collision only). Add links to arrival only for expansions (the experiment above). This is the smallest change, keeps
the promise that marks move only when asked, and fixes problem 1 on request rather than automatically. Since `d3-force` was
removed (item 16), `gather`, `separate` and links on arrival need a small solver of our own.

**B. Group by table.** Each table gets a region (a sector or a band), and new records land in their table's region
near what they connect to. Problem 2 goes away (a kept table has somewhere to go). Strokes between tables become
longer and regular, and crossings fall where tables are adjacent. Mid-sized work: placement changes, the canvas's
memory keeps positions as now, and restoring a field keeps its regions.

**C. A whole-field layout on request.** An `arrange` action runs a layered or force layout over everything (for
example parents above children by foreign key, which suits Chinook's Artist → Album → Track). It is the most legible
for trees and the most disruptive: everything moves, so it needs undo and must never run on its own.

**Recommendation: A now, B next, C only if A and B leave trees unreadable.** A is a few days and restores what World
had. B answers problems 2 and 3 and fits a reading level too (a reading's kinds of thing could be the regions). C is a
second layout model, which the canvas has avoided so far.

## 5. Item 14, what is left

Layers and crossings already have designed answers (§1). What remains is measuring rather than redesign:

- **Stroke over name.** Names stand under strokes of later batches only if `zIndex` is lost; the layer test covers the
  stated order, but crowded fields with fans open have not been checked since the Stack Exchange round.
- **Hit-testing in crowds.** A coarse pointer's self plate flakes with motion on (roadmap item 12,
  `source-canvas-motion.spec.ts:74`); this is the same question as which mark a touch picks when plates overlap.
- **Selection rings over crowded marks.** Ants follow the drawn plate; not measured on a 60-mark field.

Proposed: fold these into item 12's flake work and a crowded-field check (the 66-mark walk above, with a mark
selected and its fan open) rather than a separate design.

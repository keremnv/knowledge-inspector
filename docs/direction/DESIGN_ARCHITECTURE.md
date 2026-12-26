# Where the design lives in the code

2026-12-22, after an audit of `src/` at `6f82ff4`. **Decided:** the register of signals, the black field for definitions, four sizes from 9 px, configurable for builders first (section 6), removing dead code now, the four layers, the scene, the workspace's state and the other cleanups of section 5. **Built:** steps 1 to 7 of section 7, on `main` since 2026-12-26; the branches named there have gone into it. [ARCHITECTURE.md](../ARCHITECTURE.md) says how the code is put together now; this page keeps the audit and the reasons. It answers the owner's request: make the visual language explicit and configurable in the code, agree that first, then implement, so that the new marks don't break rules the app already has.

## 1. What exists, and is good

KI already treats its design as code with reasons attached. The plan extends this; it does not replace it.

| Area | Where | State |
| --- | --- | --- |
| **Motion** | `styles/motion.ts` | The model for the rest. A few physical values (gravity, travel, pull) produce durations and curves; five named intents; adapters turn them into CSS and G6 |
| **Stillness** | `STILL_RULES` | Named reasons for *not* animating, enforced by an attribute |
| **Light** | `styles/light.ts` | One law: light lifts, never dims |
| **Colour, size on canvas** | `styles/graphDna.ts` | One source, by role and theme, with rationale |
| **Type** | `styles/type.ts`, `typography.ts` | Five sizes, three weights, two faces |
| **Controls** | `ui/controls.tsx` | One drawing for each, and a gallery at `/controls` |
| **Words** | `ui/copyTable.ts` | Every sentence, with its history |
| **Enforcement** | `scripts/check_field_laws.py`, in CI | Sizes, weights and durations in stylesheets come from their scales. Passes today |

## 2. What the audit found

**Values that escape.**

1. **Spacing has no scale.** 326 lengths, 68 different ones.
2. **Washes and fades have none either.** Seven different colour mixtures; eight different partial opacities.
3. **The check does not look at colour, spacing, opacity, layers or radius, or at TypeScript at all.**
4. **Fallback times are stale.** 77 `var(--motion-…, 280ms)`-style fallbacks repeat old numbers. The kernel says 210, 142 and 68 ms; they say 280, 190 or 240, and 90. So does `base.css`. They show only where the shell's variables are missing.
5. **Two sources for gravity:** 391 in `motion.ts`, an unused 220 in `graphDna.ts`.

**Code left from World.**

6. **The old schema canvas is never shown.** `SchemaCanvas.tsx` (1,030 lines) is loaded only for one palette constant. It keeps alive `schemaGraph.ts` (654 lines) and the older marks in `marks.ts`: standing plates, spokes, shelves, crowns.
7. **About 257 of 932 CSS rules** name classes that no code mentions, 148 of them in `page.css`. An estimate by text search, to be confirmed rule by rule.
8. **Dials with nothing attached:** the provisional palettes, the status colours, most of `GRAPH_DNA_INTERACTION`, `mixHex`. The workbench that used them is gone.

**Rules the new marks would collide with.** This matters most.

| Signal | Means today | Would also mean |
| --- | --- | --- |
| Hollow | Selected | A kind |
| Filled against outlined | On old plates: written by a person, or mechanical | One of a kind, or the kind itself |
| Dotted outline | Selected; on old plates: unresolved | — |
| Dashed line | A reference KI has not verified | — |
| Dashed outline | — | A concept with no things of its own |
| Dotted line | — | Mapping to data, as first sketched |
| Small rectangle | The name of a link, sitting on its line | A row or a table |
| Black field | The schema view: today it inverts to black | Nothing yet: the sketches drew both levels on the same field |

**Facts that change earlier proposals.**

9. **Link names on the canvas are 7 px, not 9.** The visual identity said 9 was the smallest; that is true of panels only. Eleven would be a 57% increase, and their plates, spacing and stacking are tuned around 7. Canvas text also scales with zoom, so a floor needs a definition.
10. **Muted text is too faint for its size.** On light: 3.15:1 on the canvas and 2.91:1 on panels. On dark: 3.68 and 3.43. The accessibility guideline (WCAG AA) asks for 4.5:1. It is used in about 128 places. The next readable grey in the same family (step 11) gives 5.2 to 9.1.
11. **Numbers that depend on each other are written separately.** A mark's diameter is 90; the room it keeps is 52; the ring around it 190; names sit 52 along a line. Change one and the others are silently wrong. Squares add corners: a 90 px square reaches 64 px from its centre, not 45.
12. **Circles are assumed, but not everywhere.** Selection, crossings and spacing assume a disc. Where a line meets a mark already handles both (`MarkRim` has *disc* and *plate*).
13. **Little of this is guarded.** CI runs three browser test files and the installed-app tests; `source-canvas-parity.spec.ts`, which compares the drawn canvas with the design source, is not among them.

## 3. Proposal: four layers

Motion already works this way. The rest should match it.

| Layer | Holds | Example | May depend on |
| --- | --- | --- | --- |
| **1. Values** | Raw greys, sizes, spaces, physical constants | grey 12; 11, 13, 16; gravity 391 | Nothing |
| **2. Roles** | What a value is for, by theme | ink, muted, rule; small, reading, title; arrive, leave | 1 |
| **3. Language** | What a *meaning* looks like | a concept is a round outline; a folded item is a bead; selected is a dotted ring | 2 |
| **4. Adapters** | Turning it into something drawn | CSS variables; canvas painter; the small marks in panels; later, native | 3 |

Rules:

- **A component asks by meaning.** "Draw a concept, selected", never "draw a 90 px hollow circle".
- **Layers 1 to 3 are plain data and plain functions.** No React, no G6, no CSS. This is what would carry over to a native app, and what makes canvas and panels agree.
- **Dependent numbers are computed,** from the one they depend on, with the reason beside them.
- **Reasons move with their values.** The long comments are the best documentation KI has.

Proposed home: `src/design/`, with `values`, `roles`, `language` and `adapters`.

### The register

The heart of layer 3: one table saying what every signal means, so that nothing means two things. Kept as it is now (2026-12-26):

| Signal | One meaning |
| --- | --- |
| Round / square | Meaning / storage |
| Outline / solid | A kind / one of them |
| **Dotted** (dashed until later the same day) | **Stated, but KI has nothing recorded or verified behind it.** Covers today's unverified reference and a concept with no things of its own |
| **Dots that move** | **Selected**, and only that |
| A cup, `⊂`, its open side to the broader kind | Is a kind of (*first a tapered line, then a hollow arrowhead, both 2026-12-22*) |
| A second, thinner border inside the first | A kind with no table of its own, whose narrower kinds have them. *Being tried* |
| Arrowhead | Which way a link or a join was declared |
| Bead on a line | A folded item. *Off since 2026-12-23* |
| Link names | Bare words on the line, with no visible box, so squares stay storage |
| Mapping line | An ordinary thin line. It joins round to square, which already says it |
| Light | What is pointed at. Never on what is selected |

The mapping line changes from the first sketch, where it was dotted.

### Configurable, for whom?

Proposed: for the people building KI. Every value in one place, and a **design page** (growing from `/controls`) that shows every value, role, mark and state, on every field, and lets them be changed live and copied back. KI had such a workbench once; the comments in `graphDna.ts` describe it. For users: light or dark, as now. More can come later, since roles make it possible.

### What keeps it true

- The check grows to cover colour, spacing, opacity and layers, and literals in canvas code.
- A contrast test for every text-on-field pair, in every theme.
- A test that the register has no signal with two meanings.
- Before-and-after comparison of every CSS variable and every canvas frame while code moves.

## 4. Transitions and physics: later, but shaped now

The motion kernel moves into the layers unchanged. New behaviour needs choreography, and the existing five intents seem to be enough:

| Event | Proposed | Existing rule it must respect |
| --- | --- | --- |
| Fold, unfold | Leave into the line; arrive out of it | *Geometry never tweens*: a mark must not morph into a bead |
| Switch level | One room leaves, the other arrives, as `Swap` does | *Marks never move* |
| Open a linked thing in place | The Reader's existing disclosure | — |
| Show what a concept is read from | Tables arrive from the concept | *Marks never move* |
| Tree or other layout | Undecided | **Breaks *marks never move*** unless asked for. The code already has one exception, an arrangement a person requested |

To keep: an event names its intent in one table, as above, not in each component.

## 5. Other cleanups in the same stage

The owner sees this as an opportunity, and possibly a big stage, with a native app in mind. The limit: **G6 stays for now, where it is needed.** A native app would replace it.

What would carry over to a native app is plain logic. What would not is React, G6 and CSS. So each item moves logic out of those three.

| | Finding | Change |
| --- | --- | --- |
| 1 | **All of the workspace's state sits in one React component:** 55 separate pieces in `SourceWorkspace.tsx` (1,252 lines). Back has to put fourteen of them right | One plain state with named changes, outside React. The largest gain, and needed before a second level doubles it |
| 2 | **G6 is everywhere.** 14 files import it, using about 25 of its operations. `marks.ts` imports nothing, yet describes marks in G6's own words | A scene in KI's words (marks, lines, names, selection), and one folder that turns it into G6. This is layer 4 |
| 3 | **Six files read and write browser storage directly** | One module. Also where a person's own choices would go (stage 4) |
| 4 | **Styles depend on the order files load**, and still use World's names | Sort into sheets by component |
| 5 | **Automatic checks run 3 of 41 browser test files, plus the installed-app tests.** The whole suite takes 13 minutes on two cores | Run all of it, before moving anything |
| 6 | **Three dependencies do little:** two unused fonts; `@antv/util` for one type; `@radix-ui/colors` for grey values | Drop, copying the values used |
| 7 | **`/sqlite` is a second small application**, with its own server and tests. The app uses one function of it | **Stays,** as a development page for looking at components and data on their own (owner, 2026-12-22). First proposed to retire it |

Left alone on purpose: the reading level's interface (a draft, to be replaced by the ontology interface), and the Python side, where Ossie's intake is stage 4.

## 6. Decided 2026-12-22

1. **One meaning per signal,** as in the register. Dotted: stated, with nothing recorded or verified behind it. Dots that move: selected. (Changed by the owner, 2026-12-22; it was dashed and dotted.)
2. **Definitions keep the black field.**
3. **Configurable for builders first:** one place in the code, and a design page to change values live and see every mark. Users have light and dark. A settings page for users may come later, which layer 2 allows.
4. **The smallest text is 9 px,** measured at 100% zoom on the canvas. It replaces the proposed 11. Link names grow from 7 to 9. The scale becomes four sizes: 9 for counts and link names, 11 for labels and marks, 13 for reading, 16 for titles. At 9 px, readable contrast matters more, so muted text gets darker.
5. **"Marks never move" was written for a narrower scope** and will evolve with layouts. It holds until that discussion.
6. **Spacing, colour and canvas code come under rules,** and dead code goes, now.

## 7. Order

Each step can be reviewed by itself. Steps 1 to 5 must not change how KI looks.

**Steps 2 to 5 were done 2026-12-22,** in six commits on `architecture/scene-and-layers`, which starts from the branch of step 1. What was compared with `main`: computed styles on 126 screens, everything handed to the renderer over 15 steps, the whole browser suite, and the installed application. One visible difference: an answer in canvas find no longer fades its highlight, which a rule already asked for.

1. **Remove what is dead.** *Done 2026-12-22:* branch `cleanup/unused-design-code`, from `main`. About 5,300 lines, including 286 of 932 style rules. The whole browser suite passes (345 tests), and 126 screens were compared before and after. Seen on the way, not fixed: in the schema view the legend under *show* squeezes into a column a few words wide.
2. **Run the whole test suite automatically.** *Done.*
3. **Move the design into the layers,** then widen the check to colour, spacing and canvas code. *Done:* `src/design`, `scripts/check_architecture.py`. Spacing is held at the lengths in use, not yet reduced.
4. **The scene,** with G6 behind it. *Done:* only `src/g6` imports it.
5. **The workspace's state,** then storage and stylesheets. *Done:* `src/source/workspaceState.ts`, `src/storage.ts`, `src/styles/index.css`.
6. **Change values:** sizes, contrast, spacing. *Done and accepted by the owner 2026-12-22:* branch `design/values`, on top of the previous one.
7. **The new marks,** first on the design page. *Drawn 2026-12-22 and settled with the owner the same day:* `/controls#marks`, branch `design/marks`, used by the definition canvas prototype. Not yet used by the Source workspace; what that needs is listed in that branch's DECISIONS.
8. **Transitions.** *Some, one at a time as wanted:* arranging, folding (off for now), a border breaking into dots, menus.

The prototype of the definition canvas is built on these layers: branch `prototype/definition-canvas`, 2026-12-22.

*Not proposed:* a design-token library or format. The Design Tokens format has been stable since October 2025 and is meant for exchange between tools. KI has one consumer, and its computed values matter more than exchange. Plain data can be exported to it later.

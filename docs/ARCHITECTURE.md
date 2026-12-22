# How the application is put together

The browser side of Knowledge Inspector, as of 2026-12-22: what each part is for, what it may depend on, and where to go to change something. Why it is this way is in [DECISIONS.md](DECISIONS.md). The service it talks to is described in the [README](../README.md#technical-architecture-and-engineering) and [API_CONTRACT.md](../API_CONTRACT.md).

The aim behind the boundaries: what KI *means* is plain data and plain functions. React, AntV G6 and CSS only show it. A native app would replace those three and keep the rest.

## The parts

```mermaid
flowchart TB
    Design["src/design<br/>what things look like"]
    State["source/workspaceState.ts<br/>what a person is looking at"]
    Scene["source/sourceScene.ts<br/>+ src/canvas<br/>what is on the canvas"]
    G6["src/g6<br/>the renderer"]
    UI["src/source, src/panels, src/ui<br/>React components"]
    CSS["stylesheets"]
    API["src/api<br/>reads from the service"]

    API --> UI
    UI -->|"named changes"| State
    State --> UI
    State --> Scene
    Design --> Scene
    Scene -->|"a scene"| G6
    G6 -->|"what a person did"| UI
    Design -->|"custom properties"| CSS
    CSS --> UI
```

| Part | Holds | May depend on |
| --- | --- | --- |
| `src/design` | The visual language: greys, roles, sizes, type, motion, light, and what each meaning looks like | Nothing |
| `src/canvas` | The canvas in KI's own words: the scene, where names stand, what is in front, what light reaches. Also two overlays drawn over the canvas, the selection ring and lines passing beneath a mark | `design` |
| `src/g6` | The only renderer. Turns a scene into AntV G6 and reports what a person did to it | `canvas`, `design`, `storage` |
| `src/source` | The application: its state, its reads, its panels and what they say | Everything, `g6` only through its index |
| `src/ontology` | The definition canvas (a prototype, `/definitions`): `definitions.ts` is what an ontology says, `workingSet.ts` what a person placed, `drawing.ts` both as a scene. All plain data; `DrawingCanvas.tsx` is the one component that shows a drawing, here and on the marks page | `canvas`, `design`, `g6`, `panels`, `ui`, `api`, and what it shares of `source` |
| `src/panels`, `src/ui` | Docks, bars, and the one drawing of each control. `src/ui` also holds the development page at `/controls`, whose marks view uses `canvas` and `g6` | `design`, `storage` |
| `src/api` | Requests to the service, and the shape of its answers | Nothing |
| `src/storage.ts` | Everything kept in the browser, with a list of the keys | Nothing |
| `src/sqlite` | A small structural page at `/sqlite`, kept for trying components on their own during development | `api` |

`scripts/check_architecture.py` enforces these in CI.

## The design

Four layers. Each reads only the ones before it.

| Layer | Where | Example |
| --- | --- | --- |
| **Values** | `greys.ts`, `sizes.ts`, `type.ts`, `motion.ts` | grey 12; a mark is 90 across; text is 9 or 11; arriving takes 210 ms |
| **Roles** | `roles.ts` | ink, muted, rule, mark, in each of three rooms: light, dark, and the black one for definitions |
| **Language** | `language.ts` | a table is a square outline; an unverified reference is dotted |
| **Adapters** | `css.ts`; `src/g6/toG6.ts` and `src/g6/motion.ts` | `--ink`, `--motion-emit-duration`; G6's node and edge styles |

- **Ask by meaning.** A component asks for "a row, selected". It does not choose a disc, a grey or a dotted line.
- **Numbers that follow from others are computed.** The room a mark keeps comes from its diameter.
- **Every signal has one meaning.** The register is at the top of `language.ts`. All of it can be drawn, and `/controls#marks` draws it; the Source workspace still uses `markLookToday`, solid discs only.
- **Reasons sit beside values.** The comments are the documentation of the design; move them with the value.

**Stylesheets** state no design value: they read the custom properties that `css.ts` writes on the page root. No component imports a stylesheet. `src/styles/index.css` lists them all, in the order they apply.

## The canvas

1. **A scene** (`canvas/scene.ts`) is a list of marks and a list of lines, with places, greys, strengths, names and depths. `source/sourceScene.ts` builds one from the records placed, what is selected and what the pointer is near.
2. **The renderer** (`g6/index.ts`) has one entry, `openCanvas(host, options)`. It gives back `show(scene)`, `fan`, `reveal`, `resize` and `close`, and calls back with things a person did: `selectMark`, `selectLine`, `remove`, `placed`.
3. **Overlays** ask `CanvasView` (`canvas/view.ts`) what is painted, and where. They never see the renderer.

`source/SourceCanvas.tsx` joins the three. It holds what only matters while pointing: the hovered mark, an opened count.

Inside `src/g6`: `toG6.ts` is the translation, and the only place that writes G6 styles. `renderer.ts` has the draw lane (one frame at a time, none under a held mark) and the pointer. `lifecycle.ts` is how marks arrive, change and leave. `line.ts` and `mark.ts` are the two custom shapes. `camera.ts` moves the view. Most of the length is workarounds for G6, each with its reason.

**To replace G6:** write another folder with the same `openCanvas`, and change one import in `SourceCanvas.tsx`.

## The workspace's state

`source/workspaceState.ts` is one plain value and the named ways it changes: `openTable`, `filterRows`, `openRecord`, `selectMark`, `goBack`, `standRecords` and so on. Each takes the state and returns the next.

- **`at`** is where the person is: the table, how it is narrowed, sorted and paged, and the Reader's subject. Back keeps and restores it whole.
- **`canvas`** is what they have placed and how they see it. Back does not touch it.

`SourceWorkspace.tsx` calls these and does what plain functions cannot: reads from the service, cancels reads that are no longer wanted, moves focus, and draws the panels. State that belongs to one control or one read in flight stays in the component or hook that owns it.

| Hook | Its job |
| --- | --- |
| `useSourceRead` | One read: late answers are refused, and `retry` asks again |
| `useKeptCanvas` | Brings back the canvas after a refresh, every record verified again, and keeps it |
| `useRecordLink` | Follows a record named in the address |
| `useDockLayout` | The panels' geometry, and what it leaves of the canvas |
| `useRecordMemory` | What reads have said that is worth keeping: cells for names, exact table sizes |
| `useReferenceDiscovery`, `useBulkRuns`, `useFocusRequest` | A record's references; keeping a whole set; focus after a control goes away |

## Where to change something

| To change | Go to |
| --- | --- |
| A colour, size, duration or typeface | `src/design`, in the file for that kind of value |
| What a kind of thing looks like | `design/language.ts` |
| What is drawn, and where names stand | `source/sourceScene.ts`, `canvas/lineNames.ts` |
| How dragging, picking or animation behaves | `src/g6` |
| What an action does, or what Back restores | `source/workspaceState.ts` |
| A sentence in the interface | `ui/copyTable.ts` and the component that says it |
| What is remembered in the browser | `src/storage.ts` |

## What checks it

| Check | What it holds |
| --- | --- |
| `scripts/check_architecture.py` | The boundaries above; colours only in `greys.ts`; no stale copy of a design value in a stylesheet; distances only from the spacing scale |
| `scripts/check_field_laws.py` | Sizes, weights and durations in stylesheets come from their scales |
| `tests/design.spec.ts` | Every name a stylesheet reads exists; every room uses the greys; words keep 4.5:1 as painted; no text is under 9 px |
| `tests/source-workspace-state.spec.ts` | What each action does to the state, without a browser |
| `tests/ontology.spec.ts`, `tests/definitions-live.spec.ts` | What the definition canvas makes of an ontology, without a browser; and the page over the real server |
| `tests/marks.spec.ts` | The register, and that the page draws it: beads, arrowheads, squares, selection |
| The browser tests | Everything a person can see. CI runs all of them |

## Known debts

- **A choice that is off in the `show` menu is drawn at 28%,** below the contrast the rest of the text keeps. It is the only sign that it is off; the new marks should give it a better one.
- **Class names from an earlier interface** (`world-reader`, `node-reader`, `gm__list`) remain. The sheets are sorted; the names are not.
- **Motion has parts nothing uses yet,** kept for the work on transitions.
- **`SourceWorkspace.tsx` is still about 890 lines,** mostly what the panels show. Its Reader and table halves could become components.
- **The Source canvas and `DrawingCanvas` both wire a scene to the renderer.** The marks page and the definition canvas share the second; the Source canvas joins them when it takes the new marks.
- **`src/ontology` borrows from `src/source`** (reads, sentences, dock geometry). What both need should move somewhere neither owns.

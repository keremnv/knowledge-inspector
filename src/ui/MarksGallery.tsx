/**
 * The marks page (/controls#marks): the register of `design/language.ts`,
 * drawn by the application's own renderer, to judge before the application
 * uses it. Marks can be pressed, dragged, and opened; nothing reads a source.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { observeHostSize } from "../canvas/canvasHost";
import type { Point } from "../canvas/fieldPlacement";
import { orderScene } from "../canvas/paintOrder";
import { SelectionRing } from "../canvas/SelectionRing";
import type { StationMemory } from "../canvas/stations";
import { markLook, SQUARE_FACES, type SquareFace } from "../design/language";
import { ROOMS, type Appearance } from "../design/roles";
import { openCanvas, type FieldCanvas } from "../g6";
import { Button } from "./controls";
import { DRAWINGS, marksScene, type DrawingName, type Shown } from "./marksScenes";
import { Sign } from "./Sign";

const NO_INSETS = { left: 0, right: 0, top: 0, bottom: 0 };
const TITLES: Record<DrawingName, string> = { signs: "every sign", definitions: "definitions", things: "things" };

export function MarksGallery({ mode }: { mode: Appearance }) {
  const [drawing, setDrawing] = useState<DrawingName>("signs");
  const [kinds, setKinds] = useState<Shown["kinds"]>("arrow");
  const [face, setFace] = useState<SquareFace>("listed");
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const folds = DRAWINGS[drawing].joins.flatMap((join) => join.folded ? [join.folded.id] : []);
  const allOpen = folds.every((id) => opened.has(id));
  return <div className="marks-gallery">
    <aside className="marks-gallery__side">
      <Choice name="drawing">{(Object.keys(TITLES) as DrawingName[]).map((name) =>
        <Button key={name} pressed={drawing === name} onClick={() => setDrawing(name)}>{TITLES[name]}</Button>)}</Choice>
      {drawing !== "things" && <Choice name="is a kind of">
        <Button pressed={kinds === "arrow"} onClick={() => setKinds("arrow")}>arrow</Button>
        <Button pressed={kinds === "words"} onClick={() => setKinds("words")}>words</Button>
      </Choice>}
      <Choice name="inside a square">{SQUARE_FACES.map((name) =>
        <Button key={name} pressed={face === name} onClick={() => setFace(name)}>{name}</Button>)}</Choice>
      <Choice name="folded items">
        <Button pressed={!allOpen} onClick={() => setOpened(new Set())}>folded</Button>
        <Button pressed={allOpen} onClick={() => setOpened(new Set(folds))}>open</Button>
      </Choice>
      <h2>the marks, in a panel</h2>
      <ul>
        <li><Sign look={markLook("concept")} /> concept <span>a kind of thing</span></li>
        <li><Sign look={markLook("concept", { recorded: false })} /> concept <span>nothing recorded under it</span></li>
        <li><Sign look={markLook("thing")} /> thing <span>one of them</span></li>
        <li><Sign look={markLook("table", { face })} /> table <span>a kind of row</span></li>
        <li><Sign look={markLook("row", { face })} /> row <span>one of them</span></li>
      </ul>
      <h2>the rules</h2>
      <p>Round is meaning, square is storage. An outline is a kind, a solid mark is one of them.</p>
      <p>Dashed: stated, with nothing recorded or checked behind it.</p>
      <p>A hollow head: is a kind of. It points at the broader kind.</p>
      <p>An open head: which way a link or a join was declared.</p>
      <p>A bead: an item folded onto the line it joins. Press it to open the item.</p>
      <p>Dots for an edge: selected. Press a mark to see it.</p>
    </aside>
    {/* The black room says "definitions", so only they are drawn in it. */}
    <MarksCanvas key={drawing} drawing={drawing} room={drawing === "definitions" ? "definitions" : mode} kinds={kinds} face={face} opened={opened}
      open={(id) => setOpened((now) => new Set([...now, id]))} />
  </div>;
}

function Choice({ name, children }: { name: string; children: ReactNode }) {
  return <div className="marks-gallery__choice" role="group" aria-label={name}><h2>{name}</h2><div className="ui-row">{children}</div></div>;
}

function MarksCanvas({ drawing, room, kinds, face, opened, open }: {
  drawing: DrawingName; room: keyof typeof ROOMS; kinds: Shown["kinds"]; face: SquareFace; opened: ReadonlySet<string>; open: (id: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<FieldCanvas | null>(null);
  const [moved, setMoved] = useState<ReadonlyMap<string, Point>>(new Map());
  const [measures, setMeasures] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const memory = useRef<StationMemory>(new Map());
  const matter = ROOMS[room];

  const drawn = useMemo(() => {
    const now = marksScene(DRAWINGS[drawing], { opened, kinds, face, positions: moved, hovered, selected: chosen, memory: memory.current }, matter);
    orderScene(now.scene, new Map(), (id) => ({ selection: id === chosen, hover: id === hovered, named: true, kind: 0 }));
    return now;
    // `measures` changes what a name measures without changing any input.
  }, [drawing, opened, kinds, face, moved, hovered, chosen, matter, measures]);
  const latest = useRef({ drawn, open });
  latest.current = { drawn, open };
  /** Where marks are, a drag in flight included. */
  const live = useRef(new Map(drawn.positions));

  useEffect(() => {
    const element = host.current!;
    const lineOf = (id: string) => latest.current.drawn.scene.lines.find((line) => line.id === id);
    // Pressing a bead, or the name over it, opens the item.
    const press = (id: string) => {
      const line = lineOf(id), item = line && latest.current.drawn.folded.get(`stroke:${line.from}:${line.to}`);
      if (item) latest.current.open(item);
    };
    const opening = openCanvas(element, {
      standing: latest.current.drawn.scene, fit: true, handleName: "__marksGraph",
      insets: () => NO_INSETS,
      isMark: (id) => latest.current.drawn.positions.has(id),
      lineEnds: (id) => { const line = lineOf(id); return line ? [line.from, line.to] : null; },
      nameKind: (id) => latest.current.drawn.names.has(id) ? "name" : null,
      markTitle: () => "", lineTitle: () => "",
      dropped: () => new Map(),
      rank: () => ({ selection: false, hover: false, named: true, kind: 0 }),
      at: (id) => live.current.get(id),
      hasMoved: () => true,
      follow: (id, at) => {
        live.current.set(id, at);
        return [...latest.current.drawn.names].flatMap(([name, placed]) =>
          placed.from === id || placed.to === id ? [{ id: name, station: placed.station(live.current) }] : []);
      },
      placed: (positions) => { live.current = new Map([...live.current, ...positions]); setMoved(new Map(live.current)); },
      ready: () => setCanvas(opening),
      measuresChanged: () => setMeasures((count) => count + 1),
      contact: () => {},
      hover: setHovered,
      selectMark: setChosen,
      selectNothing: () => setChosen(null),
      selectLine: press, openCount: press,
      remove: () => {},
    });
    const stop = observeHostSize(element, opening.resize);
    return () => { stop(); setCanvas(null); opening.close(); };
  }, []);

  useEffect(() => {
    if (!canvas) return;
    for (const [id, at] of drawn.positions) if (!live.current.has(id)) live.current.set(id, at);
    canvas.show(drawn.scene, { members: new Set(drawn.positions.keys()), arranged: false });
  }, [canvas, drawn]);
  useEffect(() => { canvas?.fan(chosen); }, [canvas, chosen]);

  const target = useMemo(() => drawn.ring(chosen), [drawn, chosen]);
  const gone = useCallback((id: string) => !latest.current.drawn.positions.has(id), []);
  return <div className="marks-gallery__stage world__stage" style={{ background: matter.field }}>
    <div className="world__surface" ref={host} />
    <SelectionRing view={canvas?.view ?? null} target={target} color={matter.mark} traceToken={drawn} gone={gone} />
  </div>;
}

/**
 * The marks page (/controls#marks): the register of `design/language.ts`,
 * drawn by the application's own renderer, to judge before the application
 * uses it. Marks can be pressed, dragged, and opened; nothing reads a source.
 */
import { useMemo, useState, type ReactNode } from "react";
import { designVariables } from "../design/css";
import type { Point } from "../canvas/fieldPlacement";
import { markLook, SQUARE_FACES, type SquareFace } from "../design/language";
import type { Appearance } from "../design/roles";
import { DrawingCanvas } from "../ontology/DrawingCanvas";
import { featureShown } from "../storage";
import { Button } from "./controls";
import { arranged, DRAWINGS, type DrawingName } from "./marksScenes";
import { Sign } from "./Sign";

const TITLES: Record<DrawingName, string> = { signs: "every sign", definitions: "definitions", things: "things" };

export function MarksGallery({ mode }: { mode: Appearance }) {
  const [drawing, setDrawing] = useState<DrawingName>("signs");
  const [face, setFace] = useState<SquareFace>("listed");
  // While folding is not offered, everything stands open here too.
  const [folding] = useState(() => featureShown("folding")), folds = DRAWINGS[drawing].joins.flatMap((join) => join.folded ? [join.folded.id] : []);
  const [unfolded, setOpened] = useState<ReadonlySet<string>>(new Set()), opened = useMemo(() => folding ? unfolded : new Set(folds), [folding, unfolded, drawing]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [moved, setMoved] = useState<ReadonlyMap<string, Point>>(new Map());
  const shown = useMemo(() => {
    const now = arranged(DRAWINGS[drawing], opened);
    return { ...now, items: now.items.map((item) => { const at = moved.get(item.id); return at ? { ...item, at: [at.x, at.y] as [number, number] } : item; }) };
  }, [drawing, opened, moved]);
  const room = drawing === "definitions" ? "black" : mode;
  const allOpen = folds.every((id) => opened.has(id));
  return <div className="marks-gallery">
    <aside className="marks-gallery__side">
      <Choice name="drawing">{(Object.keys(TITLES) as DrawingName[]).map((name) =>
        <Button key={name} pressed={drawing === name} onClick={() => { setDrawing(name); setMoved(new Map()); setChosen(null); }}>{TITLES[name]}</Button>)}</Choice>
      <Choice name="inside a square">{SQUARE_FACES.map((name) =>
        <Button key={name} pressed={face === name} onClick={() => setFace(name)}>{name}</Button>)}</Choice>
      {folding && <Choice name="folded items">
        <Button pressed={!allOpen} onClick={() => setOpened(new Set())}>folded</Button>
        <Button pressed={allOpen} onClick={() => setOpened(new Set(folds))}>open</Button>
      </Choice>}
      <h2>the marks, in a panel</h2>
      <ul>
        <li><Sign look={markLook("concept")} /> concept <span>a kind of thing</span></li>
        <li><Sign look={markLook("concept", { recorded: false })} /> concept <span>nothing recorded under it</span></li>
        <li><Sign look={markLook("concept", { through: true })} /> concept <span>only through its narrower kinds</span></li>
        <li><Sign look={markLook("thing")} /> thing <span>one of them</span></li>
        <li><Sign look={markLook("table", { face })} /> table <span>a kind of row</span></li>
        <li><Sign look={markLook("row", { face })} /> row <span>one of them</span></li>
      </ul>
      <h2>the rules</h2>
      <p>Round is meaning, square is storage. An outline is a kind, a solid mark is one of them.</p>
      <p>Dotted: stated, with nothing recorded or checked behind it.</p>
      <p>A second, thinner edge inside: no table of its own. What is in it is in its narrower kinds.</p>
      <p>A cup, ⊂: is a kind of. It opens toward the broader kind. With the line run into it, ∈: is one of.</p>
      <p>An arrowhead: which way a link or a join was declared.</p>
      {folding && <p>A bead: an item folded onto the line it joins. Press it to open the item.</p>}
      <p>Dots that travel: selected. Press a mark to see it.</p>
    </aside>
    {/* Definitions are drawn in the black room, and only they are. */}
    <div className="marks-gallery__room" style={designVariables(room)}><DrawingCanvas key={drawing} className="marks-gallery__stage" drawing={shown} room={room} face={face} notes standing
      handleName="__marksGraph" selected={chosen} onSelect={setChosen} onOpen={(id) => setOpened((now) => new Set([...now, id]))} onMoved={(at) => setMoved(new Map(at))} /></div>
  </div>;
}

function Choice({ name, children }: { name: string; children: ReactNode }) {
  return <div className="marks-gallery__choice" role="group" aria-label={name}><h2>{name}</h2><div className="ui-row">{children}</div></div>;
}

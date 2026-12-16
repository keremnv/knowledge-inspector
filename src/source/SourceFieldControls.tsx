import { useEffect, useRef, useState } from "react";
import { CANVAS_CONNECTIONS, HIDING_CONNECTIONS, referenceName } from "./SourceReferences";
import { ReaderAction, ReaderActions } from "../panels/ReaderChrome";
import { placedRecordName, type PlacedReference, type PlacedRecord } from "./sourceField";


/**
 * Show on canvas or remove, for a record whose verified read succeeded in this
 * context.
 *
 * Offered only with the record in hand: the workspace renders this beside an
 * exact-record read, never beside a window row. Once placed, only `remove` is
 * offered here (canvas find locates marks already on the canvas).
 */
export function SourcePlacement({ placed, onShow, onRemove }: {
  placed: PlacedRecord | null;
  onShow: () => void;
  onRemove: () => void;
}) {
  return <div className="source-placement" role="group" aria-label="canvas placement">
    <ReaderActions>
      {placed
        ? <ReaderAction data-placement="remove" onClick={onRemove}>remove</ReaderAction>
        : <ReaderAction data-placement="show" onClick={onShow}>show on canvas</ReaderAction>}
    </ReaderActions>
  </div>;
}


/**
 * What on the canvas joins this record: World's "on this disc". Each line is
 * a connection drawn to the record, with its far end; choosing one selects it.
 * Only what is drawn, never what is merely declared — that is the sections above.
 */
export function SourceOnCanvas({ element, records, references, onSelect }: {
  element: string;
  records: PlacedRecord[];
  references: PlacedReference[];
  onSelect: (elementId: string) => void;
}) {
  const incident = references.filter((reference) => reference.child === element || reference.parent === element);
  if (!incident.length) return null;
  return <section className="world-reader__section world-reader__section--list source-on-canvas" aria-label="on this disc"><h3>on this disc</h3>
    <ul className="gm__list">{incident.map((reference) => {
      const outgoing = reference.child === element;
      const far = records.find((record) => record.elementId === (outgoing ? reference.parent : reference.child));
      return <li key={reference.elementId}><button type="button" data-on-canvas={reference.elementId} onClick={() => onSelect(reference.elementId)}>
        <span className="gm__list-name">{referenceName(reference.observation)}</span>
        <span className="gm__list-meta">{outgoing ? "to" : "from"} {far ? placedRecordName(far) : "this record"}</span>
      </button></li>;
    })}</ul>
  </section>;
}

/** What the canvas draws (O8.10): connections, and each table's records. */
export type SourceShow = { connections: boolean; hiddenTables: string[]; /** The schema's "names" toggle (O12); on unless turned off. */ namedAtRest?: boolean };
/** The owner wants schema names on by default (O12, 2026-10-25); World starts with them off. */
export const schemaNamed = (show: SourceShow) => show.namedAtRest ?? true;
export const SOURCE_SHOW_DEFAULT: SourceShow = { connections: true, hiddenTables: [] };

/** The schema view's legend (copy table A3–A6, A9): each standing truth about identity, declarations and values, once. */
const SCHEMA_LEGEND: [string, string][] = [
  ["verified identity", "The row is found again by its key in this capture. It says nothing about whether its values are true."],
  ["resolved", "The referenced row was found in this capture, compared as SQLite compares the parent key. It says nothing about whether the link is true."],
  ["declared foreign key", "What the file declares, not that SQLite enforced it when the rows were written."],
  ["declared type", "What the schema says a column holds; each value is stored as its own class, which may differ."],
  ["REAL", "Shown rounded for reading; its exact bits are under value details."],
];

/**
 * World's show filter, over what Source draws. World's keys are construction
 * origins, which Source data does not have; here they are connections and the
 * tables standing on the canvas. A statement about what the canvas draws,
 * never about the data: hidden records stay on the canvas list and come back
 * with their key. Same cell, same hover-and-pin menu as World's band.
 */
export function SourceShowBand({ show, tables, onShow, schema = false }: {
  show: SourceShow;
  tables: string[];
  onShow: (next: (current: SourceShow) => SourceShow) => void;
  /** The schema view's band: only World's "names" toggle, as World offers in its vocabulary. */
  schema?: boolean;
}) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  // World's: closing by the summary must not be undone by the pointer still on it.
  const suppressHover = useRef(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const open = pinned || hovered;
  useEffect(() => {
    if (!pinned) return;
    const close = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setPinned(false); };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [pinned]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  const key = (name: string, on: boolean, title: string, toggle: () => void, layer: string, describedBy?: string) =>
    <button key={`${layer}:${name}`} type="button" className="world-show__filter" data-layer={layer} aria-pressed={on} title={title} onClick={toggle} aria-describedby={describedBy}>
      <span className="world-show__key" aria-hidden="true" /><span className="world-show__name">{name}</span></button>;
  return <div ref={rootRef} className={`world-filter source-show${open ? " is-open" : ""}`}
    onMouseEnter={() => { window.clearTimeout(closeTimer.current); if (!suppressHover.current) setHovered(true); }}
    onMouseLeave={() => { suppressHover.current = false; window.clearTimeout(closeTimer.current); closeTimer.current = window.setTimeout(() => setHovered(false), 250); }}>
    <div className="instrument__group"><button type="button" className="world-filter__summary" aria-expanded={open} aria-haspopup="true"
      onClick={() => {
        if (!pinned) { setPinned(true); return; }
        setPinned(false); suppressHover.current = true; setHovered(false);
      }}>show</button></div>
    <div className="world-filter__menu"><div className="instrument__group" role="group" aria-label="Show">
      {schema ? key("names", schemaNamed(show), schemaNamed(show) ? "show names on focus only" : "keep names visible",
        () => onShow((current) => ({ ...current, namedAtRest: !schemaNamed(current) })), "names") : <>
      {key("connections", show.connections, `${show.connections ? "hide" : "show"} connections on the canvas`,
        () => onShow((current) => ({ ...current, connections: !current.connections })), "source-connections", "source-show-connections-note")}
      {tables.map((table) => {
        const on = !show.hiddenTables.includes(table);
        return key(table, on, `${on ? "hide" : "show"} ${table} records on the canvas`, () => onShow((current) => ({ ...current,
          hiddenTables: on ? [...current.hiddenTables, table] : current.hiddenTables.filter((name) => name !== table) })), "source-table");
      })}</>}
    </div>{schema
      // The schema view's legend: what identity, resolution, declarations and values mean, said once (copy table A3–A6, A9).
      ? <dl className="world-show__note source-legend" data-schema-legend>{SCHEMA_LEGEND.map(([term, sentence]) => <div key={term}><dt>{term}</dt><dd>{sentence}</dd></div>)}</dl>
      : <p className="world-show__note" id="source-show-connections-note" data-canvas-connections>{CANVAS_CONNECTIONS} {HIDING_CONNECTIONS}</p>}</div>
  </div>;
}

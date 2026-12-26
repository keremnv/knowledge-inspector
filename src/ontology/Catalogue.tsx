/**
 * The definitions, as a list to find them in: every concept under its broader
 * kind, then the tables they are read from. The canvas is for understanding
 * several together; this is where each can be found, placed or not.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TableFooter, TableHeader, TableSearch } from "../panels/tableChrome";
import { markLook, type MarkLook } from "../design/language";
import { Data } from "../ui/Data";
import { Sign } from "../ui/Sign";
import { narrowerOf, type Concept, type Definitions } from "./definitions";
import { byName, matching, openAtFirst, wayDown } from "./treeOrder";
import { groundingWords, isRecorded, isThrough, tableMark, tableOf, tablesOf } from "./workingSet";

/** What a concept says beside its name: how many, or why not. */
export const amountOf = (concept: Concept) =>
  concept.grounding === "read" ? concept.count?.toLocaleString("en-US") ?? "" : groundingWords[concept.grounding];
export const signOf = (concept: Concept): MarkLook => markLook("concept", { recorded: isRecorded(concept), through: isThrough(concept) });
/** Where there is no data to count, how much of the ontology stands under a concept. */
export const kindsText = (count: number) => count ? `${count} ${count === 1 ? "kind" : "kinds"}` : "";

const TABLE_SIGN = markLook("table", { face: "listed" });

export function Catalogue({ name, meta, definitions, shown, selected, onChoose, onTakeOff, onClear, onClose }: {
  name: string; meta: string; definitions: Definitions;
  /** Whether one is on the canvas, as a mark or folded onto a line. */
  shown: (id: string) => boolean;
  selected: string | null;
  onChoose: (id: string) => void;
  /** A right press on one that is on the canvas, as in every table. */
  onTakeOff: (id: string) => void;
  /** Take everything off. Null while nothing is on. */
  onClear: (() => void) | null;
  onClose: () => void;
}) {
  const { concepts, tables, metrics, counted } = definitions;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<ReadonlySet<string>>(() => openAtFirst(definitions));
  const list = useRef<HTMLDivElement>(null);
  // What is read is found in the tree too: the way down to it opens, once, and it comes into view.
  const [led, setLed] = useState<string | null>(null);
  if (selected !== led) {
    setLed(selected);
    const above = selected && concepts.has(selected) ? wayDown(definitions, selected, open) : [];
    if (above.some((id) => !open.has(id))) setOpen(new Set([...open, ...above]));
  }
  useEffect(() => { if (selected) list.current?.querySelector(`[data-definition="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: "nearest" }); }, [selected]);
  const wanted = query.trim().toLowerCase();
  const found = useMemo(() => wanted ? {
    concepts: matching(concepts.keys(), wanted), tables: matching(tables.keys(), wanted),
    metrics: [...metrics.values()].filter(({ name, display_name, notes }) => [name, display_name ?? "", ...notes?.synonyms ?? []].some((word) => word.toLowerCase().includes(wanted))).map(({ id }) => id),
  } : null, [concepts, tables, metrics, wanted]);

  const row = (id: string, sign: MarkLook | null, label: string, amount: ReactNode, depth = 0, fold?: { open: boolean }, key = id) => <div key={key} className="definition-row" style={{ "--depth": depth } as CSSProperties}>
    {fold && <button type="button" className="definition-row__fold" aria-expanded={fold.open} aria-label={`${fold.open ? "hide" : "show"} kinds of ${label}`}
      onClick={() => setOpen((now) => { const next = new Set(now); if (!next.delete(label)) next.add(label); return next; })}>{fold.open ? "▾" : "▸"}</button>}
    <button type="button" className="table__row" data-loaded data-definition={id} data-present={shown(id) || undefined} aria-pressed={selected === id}
      title={shown(id) ? "right-click takes it off the canvas" : metrics.has(id) ? "read it" : "place on the canvas"} onClick={() => onChoose(id)}
      onContextMenu={shown(id) ? (event) => { event.preventDefault(); onTakeOff(id); } : undefined}>
      <span className="definition-row__name">{sign && <Sign look={sign} />}<span title={label}>{tables.has(tableOf(id) ?? "") ? <Data>{label}</Data> : label}</span></span>
      <span className="table__origin">{amount}</span></button>
  </div>;
  const branch = (id: string, depth: number, above: readonly string[]): ReactNode[] => {
    const concept = concepts.get(id);
    // A concept with two broader kinds stands under each; one that leads back to itself stops.
    if (!concept || above.includes(id)) return [];
    const inside = [...concept.narrower].sort(byName), isOpen = open.has(id);
    return [row(id, signOf(concept), id, counted ? <Data>{amountOf(concept)}</Data> : kindsText(narrowerOf(definitions, id).size), depth, inside.length ? { open: isOpen } : undefined, [...above, id].join(" ")),
      ...(isOpen ? inside.flatMap((child) => branch(child, depth + 1, [...above, id])) : [])];
  };
  const roots = [...concepts.values()].filter((concept) => !concept.broader.length).map((concept) => concept.id).sort(byName);
  const shownTables = found?.tables ?? [...tables.keys()].sort(byName), shownMetrics = found?.metrics ?? [...metrics.keys()];
  return <div className="source-table-view">
    <TableHeader title={name} heading meta={meta} onClose={onClose} />
    <TableSearch value={query} onChange={setQuery} label="search definitions" placeholder="search definitions…" />
    <div className="table__scroll table__scroll--flow source-catalogue" ref={list}>
      <div className="table__catalogue source-table-list" role="group" aria-label="concepts">
        {found ? found.concepts.map((id) => row(id, signOf(concepts.get(id)!), id, counted ? <Data>{amountOf(concepts.get(id)!)}</Data> : concepts.get(id)!.broader.join(" · "))) : roots.flatMap((id) => branch(id, 0, []))}</div>
      {shownTables.length > 0 && <>
        {concepts.size > 0 && <h3 className="definition-heading">{counted && !definitions.files?.datasets.length ? "tables they are read from" : "tables"}</h3>}
        <div className="table__catalogue source-table-list" role="group" aria-label="tables">{shownTables.map((table) => {
          const { columns, dataset } = tables.get(table)!;
          return row(tableMark(table), TABLE_SIGN, table, `${columns.length} ${columns.length === 1 ? "column" : "columns"}${dataset ? "" : counted ? " read" : " named"}`);
        })}</div></>}
      {shownMetrics.length > 0 && <>
        <h3 className="definition-heading">metrics</h3>
        <div className="table__catalogue source-table-list" role="group" aria-label="metrics">{shownMetrics.map((id) =>
          row(id, null, metrics.get(id)!.display_name ?? metrics.get(id)!.name, <Data>{tablesOf(definitions, id).join(" · ")}</Data>))}</div></>}
      {found && !found.concepts.length && !found.tables.length && !found.metrics.length && <p className="table__empty">nothing matches</p>}
    </div>
    {/* Where every catalogue has it: one action takes everything off the canvas. */}
    <TableFooter className="table__foot source-canvas-clear"><button type="button" disabled={!onClear} onClick={() => onClear?.()} title="Clear the canvas">clear</button></TableFooter>
  </div>;
}

/**
 * The definitions, as a list to find them in: every concept under its broader
 * kind, then the tables they are read from. The canvas is for understanding
 * several together; this is where each can be found, placed or not.
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { TableHeader, TableSearch } from "../panels/tableChrome";
import { markLook, type MarkLook } from "../design/language";
import { Sign } from "../ui/Sign";
import type { Concept, Definitions } from "./definitions";
import { groundingWords, SMALL, tableMark } from "./workingSet";

const byName = (a: string, b: string) => a.localeCompare(b);

/** What a concept says beside its name: how many, or why not. */
export const amountOf = (concept: Concept) =>
  concept.grounding === "read" ? concept.count?.toLocaleString("en-US") ?? "" : groundingWords[concept.grounding];
export const signOf = (concept: Concept): MarkLook => markLook("concept", { recorded: concept.grounding === "read" && concept.own });
const TABLE_SIGN = markLook("table", { face: "listed" });

export function Catalogue({ name, meta, definitions, shown, selected, onChoose, onClose }: {
  name: string; meta: string; definitions: Definitions;
  /** Whether one is on the canvas, as a mark or folded onto a line. */
  shown: (id: string) => boolean;
  selected: string | null;
  onChoose: (id: string) => void;
  onClose: () => void;
}) {
  const { concepts, tables } = definitions;
  const [query, setQuery] = useState("");
  // A large tree starts closed: 342 rows are not an overview.
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  const startsOpen = concepts.size <= SMALL;
  const wanted = query.trim().toLowerCase();
  const found = useMemo(() => wanted ? {
    concepts: [...concepts.keys()].filter((id) => id.toLowerCase().includes(wanted)).sort(byName),
    tables: [...tables.keys()].filter((id) => id.toLowerCase().includes(wanted)).sort(byName),
  } : null, [concepts, tables, wanted]);

  const row = (id: string, sign: MarkLook, label: string, amount: string, depth = 0, fold?: { open: boolean }) => <div key={`${id}:${depth}`} className="definition-row" style={{ "--depth": depth } as CSSProperties}>
    {fold && <button type="button" className="definition-row__fold" aria-expanded={fold.open} aria-label={`${fold.open ? "hide" : "show"} kinds of ${label}`}
      onClick={() => setTurned((now) => { const next = new Set(now); if (!next.delete(label)) next.add(label); return next; })}>{fold.open ? "▾" : "▸"}</button>}
    <button type="button" className="table__row" data-loaded data-definition={id} data-present={shown(id) || undefined} aria-pressed={selected === id}
      title={shown(id) ? "on the canvas" : "place on the canvas"} onClick={() => onChoose(id)}>
      <span className="definition-row__name"><Sign look={sign} /><span title={label}>{label}</span></span>
      <span className="table__origin">{amount}</span></button>
  </div>;
  const branch = (id: string, depth: number, above: readonly string[]): ReactNode[] => {
    const concept = concepts.get(id);
    // A concept with two broader kinds stands under each; one that leads back to itself stops.
    if (!concept || above.includes(id)) return [];
    const open = startsOpen !== turned.has(id), inside = [...concept.narrower].sort(byName);
    return [row(id, signOf(concept), id, amountOf(concept), depth, inside.length ? { open } : undefined),
      ...(open ? inside.flatMap((child) => branch(child, depth + 1, [...above, id])) : [])];
  };
  const roots = [...concepts.values()].filter((concept) => !concept.broader.length).map((concept) => concept.id).sort(byName);
  const shownTables = found?.tables ?? [...tables.keys()].sort(byName);
  return <div className="source-table-view">
    <TableHeader title={name} heading meta={meta} onClose={onClose} />
    <TableSearch value={query} onChange={setQuery} label="search definitions" placeholder="search definitions…" />
    <div className="table__scroll table__scroll--flow source-catalogue">
      <div className="table__catalogue source-table-list" role="group" aria-label="concepts">
        {found ? found.concepts.map((id) => row(id, signOf(concepts.get(id)!), id, amountOf(concepts.get(id)!))) : roots.flatMap((id) => branch(id, 0, []))}</div>
      {shownTables.length > 0 && <>
        <h3 className="definition-heading">tables they are read from</h3>
        <div className="table__catalogue source-table-list" role="group" aria-label="tables">{shownTables.map((table) => {
          const { columns } = tables.get(table)!;
          return row(tableMark(table), TABLE_SIGN, table, `${columns.length} ${columns.length === 1 ? "column" : "columns"} read`);
        })}</div></>}
      {found && !found.concepts.length && !found.tables.length && <p className="table__empty">nothing matches</p>}
    </div>
  </div>;
}

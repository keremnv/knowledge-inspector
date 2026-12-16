import { Button } from "../ui/controls";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TableSearch } from "../panels/tableChrome";
import type { SourceColumn, SourceCondition, SourceCount, SourceSearchKey, SourceSearchRequest } from "../api/source";
import { SourceFilterChips } from "./SourceFilterChips";

export type SourceFindDraft = {
  mode: "literal" | "primary_key"; text: string; column: string;
  values: Record<string, SourceSearchKey>; precise?: boolean;
  /** Precise lookup's "match case": the exact rule instead of ignoring case (O11). */
  matchCase?: boolean;
  /** Column conditions, all of which must hold (decision of 2026-11-28); the text is one more. */
  conditions?: SourceCondition[];
};
/**
 * Precise lookup (column, match case, exact primary key) is hidden for now; its
 * code and contract stay. The tests that keep the hidden control working turn
 * it on with `localStorage["ki.source.preciseLookup"] = "on"`.
 */
export function preciseLookupShown(): boolean {
  try { return window.localStorage.getItem("ki.source.preciseLookup") === "on"; } catch { return false; }
}
/** Keep all is hidden from the interface until it is reworked (ROADMAP "Keep all, reworked"): the code
 * and its tests stay, turned on with a local flag, as precise lookup is. */
export function keepAllShown(): boolean {
  try { return window.localStorage.getItem("ki.source.keepAll") === "on"; } catch { return false; }
}
/** The reading level (ROADMAP 15) is hidden while its interface is redesigned: the code, the backend and
 * its test stay, turned on with a local flag. Hidden, the workspace never asks for readings, so nothing of
 * a reading shows: no level switch, no "backed by", no thing in the Reader. */
export function readingLevelShown(): boolean {
  try { return window.localStorage.getItem("ki.source.readingLevel") === "on"; } catch { return false; }
}
/** A table's filter runs as typing pauses, as the catalogue's search does. */
export const FILTER_PAUSE_MS = 300;
export const emptySourceFind: SourceFindDraft = { mode: "literal", text: "", column: "", values: {} };

/** Controlled presentation: outgoing Swap snapshots retain their own draft. */
export function SourceFind({ name, columns, draft, onDraft, onEdit, onSubmit, onClear, notCompared, origin, filterBy }: {
  name: string; columns: SourceColumn[]; draft: SourceFindDraft; onDraft: (draft: SourceFindDraft) => void;
  onEdit: () => void; onSubmit: (request: SourceSearchRequest) => void; onClear: () => void;
  /** Per condition: what the last response for these conditions could not compare. */
  notCompared?: (SourceCount | null)[];
  /** A related set's own chip: it stands alone, so the search box and conditions are not offered. */
  origin?: ReactNode;
  /** "filter by …" from a column's menu: a new condition on that column. */
  filterBy?: { column: string; nonce: number } | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const keys = columns.filter((c) => c.pk_order).sort((a, b) => a.pk_order - b.pk_order);
  const { mode, text, column, values } = draft;
  const conditions = draft.conditions ?? [];
  const [editing, setEditing] = useState<{ index: number | null; condition: SourceCondition } | null>(null);
  // A request made before this table's search was shown is not this table's: only a new one opens a condition.
  const handledFilterBy = useRef(filterBy?.nonce ?? 0);
  useEffect(() => {
    if (!filterBy || filterBy.nonce === handledFilterBy.current) return;
    handledFilterBy.current = filterBy.nonce;
    if (mode === "literal") setEditing({ index: null, condition: { column: filterBy.column, op: "is", values: [] } });
  }, [filterBy]);
  const component = (name: string): SourceSearchKey => Object.prototype.hasOwnProperty.call(values, name) ? values[name] : { column: name, storage_class: "integer", exact: "" };
  // Typing schedules the filter; a pause runs it, Enter runs it at once. Only
  // typing schedules: a draft restored by Back does not run again.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = () => { if (pending.current) clearTimeout(pending.current); pending.current = null; };
  useEffect(() => cancel, []);
  const literal = (value: string): SourceSearchRequest => ({ mode: "literal", text: value, ...(column ? { column: JSON.parse(column) as string } : {}), ...(draft.matchCase ? { case: "match" as const } : {}) });
  // With conditions, the text is one more of them (filter mode); without, the literal search as before.
  const request = (value: string, applied: SourceCondition[]): SourceSearchRequest | undefined => applied.length
    ? { mode: "filter", conditions: applied, ...(value ? { text: value } : {}), ...(draft.matchCase ? { case: "match" as const } : {}) }
    : value ? literal(value) : undefined;
  const run = (next: SourceSearchRequest | undefined) => { if (next) onSubmit(next); else onClear(); };
  // The search box's clear empties the text; the conditions are the chips' own to remove.
  const clear = () => { cancel(); onDraft({ ...emptySourceFind, conditions }); run(request("", conditions)); input.current?.focus({ preventScroll: true }); };
  if (origin) return <div className="source-find"><SourceFilterChips columns={columns} conditions={[]} editing={null} onEditing={() => {}} onChange={() => {}} origin={origin} /></div>;
  return <div className="source-find"><form aria-label={`search ${name}`} onSubmit={(event) => {
    event.preventDefault(); cancel();
    if (mode === "literal") run(request(text, conditions));
    else onSubmit({ mode: "primary_key", key: keys.map((key) => component(key.name)) });
  }}>
    <TableSearch maxLength={1024} inputRef={input} label={`search ${name}`} placeholder={mode === "primary_key" ? "exact key lookup" : `search ${name}…`}
      value={mode === "literal" ? text : ""} clearable={!!(text || mode === "primary_key" || column)} clearLabel="clear" onClear={clear}
      onChange={(value) => {
        onDraft({ ...draft, mode: "literal", text: value }); cancel();
        if (value === "") { run(request("", conditions)); return; }
        pending.current = setTimeout(() => { pending.current = null; run(request(value, conditions)); }, FILTER_PAUSE_MS);
      }}>
      {/* Pressed again while a new condition is open, it keeps that condition and returns to it. */}
      {mode === "literal" && <Button data-add-condition aria-expanded={editing?.index === null}
        onMouseDown={(event) => { if (editing?.index === null) event.preventDefault(); }}
        onClick={(event) => {
          if (editing?.index === null) { event.currentTarget.closest(".source-find")?.querySelector<HTMLElement>(".source-condition-editor [aria-haspopup=menu], .source-condition-editor input")?.focus(); return; }
          setEditing({ index: null, condition: { column: "", op: "is", values: [] } });
        }}>+ filter</Button>}
    </TableSearch>
    {preciseLookupShown() && <div className="table__filters source-filter-options"><small>{mode === "primary_key" ? "exact key" : `${draft.matchCase ? "matches case" : "ignores case"}${column ? ` · ${JSON.parse(column) as string}` : ""}`}</small><details open={draft.precise ?? false} onToggle={(event) => { const precise = event.currentTarget.open; if (precise !== (draft.precise ?? false)) onDraft({ ...draft, precise }); }}>
      <summary>precise lookup</summary>
      <label>lookup <select aria-label="lookup mode" value={mode} onChange={(event) => { onDraft({ ...draft, mode: event.target.value as SourceFindDraft["mode"] }); onEdit(); }}>
        <option value="literal">value</option><option value="primary_key" disabled={!keys.length}>exact primary key</option>
      </select></label>
      {mode === "literal" ? <label>column <select aria-label="search columns" value={column} onChange={(event) => { onDraft({ ...draft, column: event.target.value }); onEdit(); }}>
        <option value="">all searchable columns</option>{columns.map((c) => <option key={c.name} value={JSON.stringify(c.name)}>{c.name}</option>)}
      </select></label> : null}
      {mode === "literal" && <label className="source-find__case"><input type="checkbox" checked={draft.matchCase ?? false}
        onChange={(event) => { onDraft({ ...draft, matchCase: event.target.checked }); onEdit(); }} /> match case</label>}
      {mode === "literal" ? null : keys.map((key) => <div className="source-find__line" key={key.name}><label>{key.name}
        <input aria-label={`exact ${key.name}`} value={component(key.name).exact} maxLength={1024} onChange={(event) => {
          onDraft({ ...draft, values: { ...values, [key.name]: { ...component(key.name), exact: event.target.value } } }); onEdit();
        }} />
      </label><select aria-label={`${key.name} storage class`} value={component(key.name).storage_class} onChange={(event) => {
        onDraft({ ...draft, values: { ...values, [key.name]: { ...component(key.name), storage_class: event.target.value as "integer" | "text" } } }); onEdit();
      }}><option value="integer">INTEGER</option><option value="text">TEXT</option></select></div>)}
      {/* With key fields beside the search box, Enter no longer submits by itself: this does. */}
      {mode === "primary_key" && <button type="submit" className="table__action">look up</button>}
      <p>{mode === "literal" ? `Literal TEXT substring, ${draft.matchCase ? "matching case exactly as recorded" : "ignoring case (full Unicode case folding; accents written differently do not match)"}. INTEGER matches exact decimal integers; finite REAL uses numeric equality. NULL and BLOB contents are excluded. Whitespace is literal. Clearing resumes browsing.` : "All primary-key components are required in their actual INTEGER or TEXT storage class. TEXT is case-sensitive and exact. REAL, NULL and BLOB key lookups are unsupported."}</p>
    </details></div>}
  </form>
    {mode === "literal" && <SourceFilterChips columns={columns} conditions={conditions} notCompared={notCompared} editing={editing} onEditing={setEditing}
      onChange={(next) => { cancel(); onDraft({ ...draft, conditions: next }); run(request(text, next)); }} />}
  </div>;
}

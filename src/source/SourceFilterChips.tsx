import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SourceColumn, SourceCondition, SourceConditionOp, SourceCount } from "../api/source";

/**
 * Column filtering (decision of 2026-11-28, docs/DECISIONS.md): the chips under
 * the search box are the sentence that defines the set on show. Each chip is one
 * condition; all must hold. Pressing a chip edits it; its × removes it. Adding,
 * editing or removing a chip refines the set in place, so it is not a Back step.
 */

export const CONDITION_OPS: { op: SourceConditionOp; label: string }[] = [
  { op: "is", label: "is" }, { op: "is_not", label: "is not" }, { op: "any_of", label: "is any of" },
  { op: "contains", label: "contains" }, { op: "not_contains", label: "does not contain" },
  { op: "lt", label: "<" }, { op: "le", label: "≤" }, { op: "gt", label: ">" }, { op: "ge", label: "≥" },
  { op: "empty", label: "is empty" }, { op: "not_empty", label: "is not empty" },
];
const label = (op: SourceConditionOp) => CONDITION_OPS.find((item) => item.op === op)!.label;
const valueless = (op: SourceConditionOp) => op === "empty" || op === "not_empty";

/** A condition as it reads: "outcome is not met, or empty". Negations say that they keep empty cells. */
export function conditionText(condition: SourceCondition): string {
  const values = valueless(condition.op) ? "" : ` ${condition.values.join(", ")}`;
  const empties = condition.op === "is_not" || condition.op === "not_contains" ? ", or empty" : "";
  return `${condition.column} ${label(condition.op)}${values}${empties}`;
}

/** What a condition could not compare, said on its chip; nothing when it compared everything. */
function notComparedText(count: SourceCount | null | undefined): string | null {
  if (!count) return null;
  if (count.status === "exact") return count.value ? `${count.value.toLocaleString("en-US")} not compared` : null;
  if (count.status === "at_least") return `${count.value!.toLocaleString("en-US")}+ not compared`;
  return "comparison unchecked";
}

type Editing = { index: number | null; condition: SourceCondition };

export function SourceFilterChips({ columns, conditions, notCompared, editing, onEditing, onChange, origin }: {
  columns: SourceColumn[];
  conditions: SourceCondition[];
  /** Per condition, from the last response for exactly these conditions. */
  notCompared?: (SourceCount | null)[];
  /** The condition being built or edited, if any (owned by the caller so "+ filter" can open it). */
  editing: Editing | null;
  onEditing: (editing: Editing | null) => void;
  onChange: (conditions: SourceCondition[]) => void;
  /** Where the set comes from, when it is not the whole table: its own chip, first. */
  origin?: ReactNode;
}) {
  const row = useRef<HTMLDivElement>(null);
  const focusChip = (index: number | null) => requestAnimationFrame(() => {
    const target = index === null ? row.current?.closest(".source-find")?.querySelector<HTMLButtonElement>("[data-add-condition]")
      : row.current?.querySelector<HTMLButtonElement>(`[data-condition="${index}"] [data-edit-condition]`);
    target?.focus({ preventScroll: true });
  });
  const apply = (condition: SourceCondition) => {
    const index = editing?.index ?? null;
    const next = index === null ? [...conditions, condition] : conditions.map((item, i) => i === index ? condition : item);
    onEditing(null); onChange(next);
    focusChip(index === null ? next.length - 1 : index);
  };
  const remove = (index: number) => {
    onEditing(null); onChange(conditions.filter((_, i) => i !== index));
    focusChip(null);
  };
  if (!origin && !conditions.length && !editing) return null;
  // A condition is edited where it stands: the chip opens into its column, operator
  // and value, and a new one opens at the end of the row. No frame: the focused
  // field says where the person is.
  const editor = editing && <span role="listitem" className="source-chip-editor" key={`editor-${editing.index ?? "new"}`}>
    <ConditionEditor key={editing.index ?? "new"} columns={columns} initial={editing.condition} isNew={editing.index === null}
      onApply={apply} onCancel={() => { const index = editing.index; onEditing(null); focusChip(index); }}
      onRemove={editing.index !== null ? () => remove(editing.index!) : undefined} /></span>;
  return <div className="source-filter">
    <div className="source-chips" ref={row} role="list" aria-label="filter conditions">
      {origin}
      {conditions.map((condition, index) => {
        if (editing?.index === index) return editor;
        const skipped = notComparedText(notCompared?.[index]);
        // A condition coming into force arrives (emit, opacity only: it does not travel).
        return <span key={index} role="listitem" className="source-chip motion-emit--fade" data-condition={index}>
          <button type="button" data-edit-condition title="edit this condition" onClick={() => onEditing({ index, condition })}>
            {conditionText(condition)}
            {skipped && <small className="source-chip__note" title={`Rows that store ${condition.column} as a different kind of value than this condition compares: text is compared with text, numbers with numbers, and nothing is converted.`}> · {skipped}</small>}
          </button>
          <button type="button" className="source-chip__remove" aria-label={`remove ${conditionText(condition)}`} onClick={() => remove(index)}>×</button>
        </span>;
      })}
      {editing?.index === null && editor}
      {conditions.length > 1 && !editing && <button type="button" className="source-chips__clear" onClick={() => { onEditing(null); onChange([]); focusChip(null); }}>clear all</button>}
    </div>
  </div>;
}

/** One condition being built: a column, an operator that fits, and its value(s). */
function ConditionEditor({ columns, initial, isNew, onApply, onCancel, onRemove }: {
  columns: SourceColumn[]; initial: SourceCondition; isNew: boolean;
  onApply: (condition: SourceCondition) => void; onCancel: () => void; onRemove?: () => void;
}) {
  const [column, setColumn] = useState(initial.column);
  const [op, setOp] = useState<SourceConditionOp>(initial.op);
  // "is any of" collects values one Enter at a time; every other operator has one value.
  const [values, setValues] = useState<string[]>(initial.op === "any_of" ? initial.values : []);
  const [entry, setEntry] = useState(initial.op === "any_of" ? "" : initial.values[0] ?? "");
  const box = useRef<HTMLDivElement>(null);
  // Applied or cancelled once: leaving the box after Enter must not apply it again.
  const settled = useRef(false);
  useEffect(() => {
    const element = box.current;
    const target = isNew && !initial.column ? element?.querySelector<HTMLElement>("select")
      : element?.querySelector<HTMLElement>("input") ?? element?.querySelectorAll<HTMLElement>("select")[1];
    target?.focus({ preventScroll: true });
  }, []);
  const gathered = op === "any_of" ? [...values, ...(entry ? [entry] : [])] : valueless(op) ? [] : entry ? [entry] : [];
  const ready = Boolean(column) && (valueless(op) || gathered.length > 0);
  const condition = (): SourceCondition => ({ column, op, values: gathered });
  const settle = (done: () => void) => { if (settled.current) return; settled.current = true; done(); };
  const submit = () => { if (ready) settle(() => onApply(condition())); };
  const cancel = () => settle(onCancel);
  return <div className="source-condition-editor" ref={box} role="group" aria-label={isNew ? "new condition" : "edit condition"}
    onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); cancel(); } }}
    onBlur={(event) => {
      // Clicking away applies what is ready, and otherwise leaves things as they were.
      if (box.current?.contains(event.relatedTarget as Node | null)) return;
      if (ready) submit(); else cancel();
    }}>
    <select aria-label="column" value={column} onChange={(event) => setColumn(event.target.value)}>
      {!column && <option value="">column…</option>}
      {columns.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
    </select>
    <select aria-label="operator" value={op} onChange={(event) => setOp(event.target.value as SourceConditionOp)}>
      {CONDITION_OPS.map((item) => <option key={item.op} value={item.op}>{item.label}</option>)}
    </select>
    {op === "any_of" && values.map((value, index) => <span key={index} className="source-condition-editor__value">{value}
      <button type="button" aria-label={`remove value ${value}`} onClick={() => setValues(values.filter((_, i) => i !== index))}>×</button></span>)}
    {!valueless(op) && <input aria-label={op === "any_of" ? "add a value" : "value"} maxLength={1024} value={entry}
      placeholder={op === "any_of" ? (values.length ? "another value…" : "a value, then Enter…") : "value…"}
      onChange={(event) => setEntry(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        // Under "is any of", Enter adds the value typed; Enter on an empty field applies.
        if (op === "any_of" && entry) { setValues([...values, entry]); setEntry(""); return; }
        submit();
      }} />}
    <button type="button" className="table__action" disabled={!ready} onClick={submit}>{isNew ? "add" : "apply"}</button>
    {onRemove && <button type="button" className="table__action" onClick={() => settle(onRemove)}>remove</button>}
  </div>;
}

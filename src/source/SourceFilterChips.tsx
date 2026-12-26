import { Data } from "../ui/Data";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SourceColumn, SourceCondition, SourceConditionOp, SourceCount } from "../api/source";
import { Button, Chip, Field, MenuButton } from "../ui/controls";
import { presenceLeaveMs } from "../styles/usePresence";

/**
 * Column filtering (decision of 2026-11-28, docs/DECISIONS.md): the chips under
 * the search box are the sentence that defines the set on show. Each chip is one
 * condition; all must hold. Pressing a chip edits it; its × removes it. Adding,
 * editing or removing a chip refines the set in place, so it is not a Back step.
 *
 * Drawn from the panel controls (src/ui/controls.tsx, "Panel controls"): a chip
 * is lettering until reached; the editor's column and operator are menu buttons.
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

/** The same, as it is drawn: the column and the values are the data's. */
const ConditionWords = ({ condition }: { condition: SourceCondition }) => <><Data>{condition.column}</Data> {label(condition.op)}
  {!valueless(condition.op) && <>{" "}<Data>{condition.values.join(", ")}</Data></>}{condition.op === "is_not" || condition.op === "not_contains" ? ", or empty" : ""}</>;

/** What a condition could not compare, said on its chip; nothing when it compared everything. */
function notComparedText(count: SourceCount | null | undefined): string | null {
  if (!count) return null;
  if (count.status === "exact") return count.value ? `${count.value.toLocaleString("en-US")} not compared` : null;
  if (count.status === "at_least") return `${count.value!.toLocaleString("en-US")}+ not compared`;
  return "comparison unchecked";
}

export type Editing = { index: number | null; condition: SourceCondition };

/** How an edit ended: by a key, which keeps the person in the filter, or by leaving it, which must not pull focus back. */
type Ending = "key" | "away";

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
  // A removed chip absorbs before the set changes, so it leaves rather than vanishes.
  const [leaving, setLeaving] = useState<number | null>(null);
  const focusChip = (index: number | null) => requestAnimationFrame(() => {
    const target = index === null ? row.current?.closest(".source-find")?.querySelector<HTMLButtonElement>("[data-add-condition]")
      : row.current?.querySelector<HTMLButtonElement>(`[data-condition="${index}"] .ui-chip__words`);
    target?.focus({ preventScroll: true });
  });
  const apply = (condition: SourceCondition, ending: Ending) => {
    const index = editing?.index ?? null;
    const next = index === null ? [...conditions, condition] : conditions.map((item, i) => i === index ? condition : item);
    onEditing(null); onChange(next);
    // A new condition hands focus back to the "+ filter" that opened it, not to the chip it made;
    // an edited one returns to its own chip.
    if (ending === "key") focusChip(index);
  };
  const cancel = (ending: Ending) => {
    const index = editing?.index ?? null;
    onEditing(null);
    if (ending === "key") focusChip(index);
  };
  // The conditions as they stand when a removal lands, not when it was asked for:
  // a second removal, or "clear all", inside the leave must not be undone by the first.
  const latest = useRef(conditions);
  latest.current = conditions;
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const remove = (index: number) => {
    const gone = conditions[index];
    onEditing(null); setLeaving(index);
    window.setTimeout(() => {
      setLeaving(null);
      if (latest.current.includes(gone)) changeRef.current(latest.current.filter((condition) => condition !== gone));
      focusChip(null);
    }, presenceLeaveMs());
  };
  if (!origin && !conditions.length && !editing) return null;
  const editor = (isNew: boolean) => editing && <ConditionEditor key={`${editing.index ?? "new"}:${editing.condition.column}`} columns={columns} initial={editing.condition} isNew={isNew}
    onApply={apply} onCancel={cancel} onRemove={editing.index !== null ? () => remove(editing.index!) : undefined} />;
  return <div className="source-filter">
    {/* A new condition opens under the search row, beside the "+ filter" that opened it, above the chips. */}
    {editing?.index === null && editor(true)}
    {(origin || conditions.length > 0) && <div className="source-chips ui-row" ref={row} role="list" aria-label="filter conditions">
      {origin}
      {conditions.map((condition, index) => {
        // An existing condition is edited where its chip stands.
        if (editing?.index === index) return <span key={`editor-${index}`} role="listitem" className="source-chip-editor">{editor(false)}</span>;
        const skipped = notComparedText(notCompared?.[index]);
        // A condition coming into force emits (opacity only: it does not travel); a removed one absorbs.
        return <Chip key={index} className={`source-chip ${leaving === index ? "motion-absorb--fade" : "motion-emit--fade"}`} data-condition={index}
          onPress={() => onEditing({ index, condition })} pressTitle="edit this condition"
          note={skipped && <span title={`Rows that store ${condition.column} as a different kind of value than this condition compares: text is compared with text, numbers with numbers, and nothing is converted.`}>· {skipped}</span>}
          onRemove={() => remove(index)} removeLabel={`remove ${conditionText(condition)}`}><ConditionWords condition={condition} /></Chip>;
      })}
      {conditions.length > 1 && !editing && <Button className="source-chips__clear" onClick={() => { onEditing(null); onChange([]); focusChip(null); }}>clear all</Button>}
    </div>}
  </div>;
}

/** One condition being built: a column, an operator that fits, and its value(s). */
function ConditionEditor({ columns, initial, isNew, onApply, onCancel, onRemove }: {
  columns: SourceColumn[]; initial: SourceCondition; isNew: boolean;
  onApply: (condition: SourceCondition, ending: Ending) => void; onCancel: (ending: Ending) => void; onRemove?: () => void;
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
    const target = isNew && !initial.column ? element?.querySelector<HTMLElement>("[aria-haspopup=menu]")
      : element?.querySelector<HTMLElement>("input") ?? element?.querySelectorAll<HTMLElement>("[aria-haspopup=menu]")[1];
    target?.focus({ preventScroll: true });
  }, []);
  const gathered = op === "any_of" ? [...values, ...(entry ? [entry] : [])] : valueless(op) ? [] : entry ? [entry] : [];
  const ready = Boolean(column) && (valueless(op) || gathered.length > 0);
  const condition = (): SourceCondition => ({ column, op, values: gathered });
  const settle = (done: () => void) => { if (settled.current) return; settled.current = true; done(); };
  const submit = (ending: Ending) => { if (ready) settle(() => onApply(condition(), ending)); };
  const cancel = (ending: Ending) => settle(() => onCancel(ending));
  // A new condition emits with the rise: it is a layer of the panel opening under the search row.
  return <div className={`source-condition-editor ui-row${isNew ? " motion-emit" : ""}`} ref={box} role="group" aria-label={isNew ? "new condition" : "edit condition"}
    onKeyDown={(event) => { if (event.key === "Escape" && !(event.target as Element).closest(".ui-menu")) { event.preventDefault(); cancel("key"); } }}
    onBlur={(event) => {
      // Focus moving into one of its own menus, or to "+ filter", stays in the editor.
      const next = event.relatedTarget as Element | null;
      if (next && (box.current?.contains(next) || next.closest(".ui-menu") || next.closest("[data-add-condition]"))) return;
      // Clicking away applies what is ready and otherwise leaves things as they were; focus stays where the click put it.
      if (ready) submit("away"); else cancel("away");
    }}>
    <MenuButton label="column" value={column || null} placeholder="column…" onChange={setColumn}
      options={columns.map((item) => ({ value: item.name, label: item.name, isData: true }))} />
    <MenuButton label="operator" value={op} onChange={setOp} options={CONDITION_OPS.map((item) => ({ value: item.op, label: item.label }))} />
    {op === "any_of" && values.map((value, index) => <span key={index} className="source-condition-editor__value"><Data>{value}</Data>
      <button type="button" aria-label={`remove value ${value}`} onClick={() => setValues(values.filter((_, i) => i !== index))}>×</button></span>)}
    {!valueless(op) && <Field label={op === "any_of" ? "add a value" : "value"} maxLength={1024} value={entry} onChange={setEntry}
      placeholder={op === "any_of" ? (values.length ? "another value…" : "a value, then Enter…") : "value…"}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        // Under "is any of", Enter adds the value typed; Enter on an empty field applies.
        if (op === "any_of" && entry) { setValues([...values, entry]); setEntry(""); return; }
        submit("key");
      }} />}
    <Button disabled={!ready} onClick={() => submit("key")}>{isNew ? "add" : "apply"}</Button>
    {onRemove && <Button onClick={() => settle(onRemove)}>remove</Button>}
  </div>;
}

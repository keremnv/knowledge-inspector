/**
 * The copy table, to approve row by row (/controls#copy). Marks stay in this
 * browser (localStorage) until "copy marks" hands them over as text; nothing
 * here changes the interface. Built from the panel controls it sits beside.
 */
import { useMemo, useState } from "react";
import { Button, Field, MenuButton } from "./controls";
import { COPY, COPY_APPROVED, COPY_AREAS, type CopyRow } from "./copyTable";

type Mark = { mark: "approve" | "change"; note?: string };
type Marks = Record<string, Mark>;
const STORE = "ki.copy.review.v1";

function readMarks(): Marks {
  try { return JSON.parse(window.localStorage.getItem(STORE) ?? "{}") as Marks; } catch { return {}; }
}
function writeMarks(marks: Marks) {
  try { window.localStorage.setItem(STORE, JSON.stringify(marks)); } catch { /* marks last for this page only */ }
}

const FATE: Record<CopyRow["fate"], string> = {
  once: "said once", label: "label", silence: "silence", keep: "keep", deferred: "not now",
};
const KIND: Record<CopyRow["kind"], string> = { A: "standing truth", B: "absence or normal", C: "exception" };

type Status = "all" | "unmarked" | "approve" | "change" | "question" | "unapplied" | "applied";

export function CopyReview() {
  const [marks, setMarks] = useState<Marks>(readMarks);
  const [area, setArea] = useState<string>("all");
  const [status, setStatus] = useState<Status>("all");
  const [handed, setHanded] = useState<string | null>(null);
  const update = (next: Marks) => { setMarks(next); writeMarks(next); };
  const mark = (id: string, value: Mark | null) => {
    const next = { ...marks };
    if (value) next[id] = value; else delete next[id];
    update(next);
  };
  const shows = (row: CopyRow) => status === "all" ? true : status === "question" ? !!row.question
    : status === "applied" ? !!row.applied : status === "unapplied" ? !row.applied && row.fate !== "keep" && row.fate !== "deferred"
    : status === "unmarked" ? !marks[row.id] : marks[row.id]?.mark === status;
  const applied = COPY.filter((row) => row.applied).length;
  const toApply = COPY.filter((row) => !row.applied && row.fate !== "keep" && row.fate !== "deferred").length;
  const rows = useMemo(() => COPY.filter((row) => (area === "all" || row.area === area) && shows(row)), [area, status, marks]);
  const approved = COPY.filter((row) => marks[row.id]?.mark === "approve").length;
  const changed = COPY.filter((row) => marks[row.id]?.mark === "change").length;
  const text = () => ["copy table marks", ...COPY.filter((row) => marks[row.id]).map((row) => {
    const value = marks[row.id];
    return value.mark === "approve" ? `${row.id} approve` : `${row.id} change: ${value.note?.trim() || "(no note)"}`;
  })].join("\n");
  const hand = async () => {
    const out = text();
    try { await navigator.clipboard.writeText(out); setHanded("copied: paste it into the conversation"); }
    catch { setHanded(out); }
  };
  return <section className="copy-review" aria-label="copy table">
    <header className="copy-review__top">
      <p>Every sentence the Source interface says, what it becomes, and where. Approved as proposed on {COPY_APPROVED}; {applied} applied, {toApply} still to apply. Kept as the record: mark a row to change it again, with a note. Marks stay in this browser until you copy them.</p>
      <div className="ui-row">
        <MenuButton label="area" prefix="area" value={area} onChange={setArea}
          options={[{ value: "all", label: "all" }, ...COPY_AREAS.map((name) => ({ value: name, label: name }))]} />
        <MenuButton label="rows" prefix="rows" value={status} onChange={setStatus} options={[
          { value: "all", label: "all" }, { value: "unmarked", label: "unmarked" }, { value: "approve", label: "approved" },
          { value: "change", label: "to change" }, { value: "question", label: "with a question" },
          { value: "unapplied", label: "still to apply" }, { value: "applied", label: "applied" }]} />
        <span className="copy-review__count" role="status">{approved} approved · {changed} to change · {COPY.length} rows</span>
        <span className="copy-review__spacer" />
        <Button onClick={hand} disabled={!approved && !changed}>copy marks</Button>
        <Button onClick={() => { update({}); setHanded(null); }} disabled={!approved && !changed}>clear marks</Button>
      </div>
      {handed && <pre className="copy-review__handed" aria-live="polite">{handed}</pre>}
    </header>
    <ol className="copy-review__rows">
      {rows.map((row) => <CopyLine key={row.id} row={row} mark={marks[row.id]} onMark={(value) => mark(row.id, value)} />)}
    </ol>
    {!rows.length && <p className="copy-review__empty">no rows</p>}
  </section>;
}

function CopyLine({ row, mark, onMark }: { row: CopyRow; mark?: Mark; onMark: (mark: Mark | null) => void }) {
  return <li className="copy-line" data-copy-row={row.id} data-mark={mark?.mark} data-fate={row.fate}>
    <div className="copy-line__id"><b>{row.id}</b><small>{row.kind} · {KIND[row.kind]}</small></div>
    <div className="copy-line__now">
      <small className="copy-line__head">now</small>
      <p className="copy-line__current">{row.current}</p>
      <small className="copy-line__where">{row.where}</small>
    </div>
    <div className="copy-line__then">
      <small className="copy-line__head">becomes · <span className={`copy-line__fate copy-line__fate--${row.fate}`}>{FATE[row.fate]}</span></small>
      {row.fate === "silence" ? <p className="copy-line__silence">removed</p> : row.proposed && <p className="copy-line__proposed">{row.proposed}</p>}
      {row.home && <small className="copy-line__home">where · {row.home}</small>}
      {row.details && <small className="copy-line__details">details · {row.details}</small>}
      {row.question && <small className="copy-line__question">? {row.question}</small>}
      {row.applied && <small className="copy-line__applied">applied · {row.applied}</small>}
      {row.revised?.map((change) => <small key={change.date + change.note} className="copy-line__revised">revised {change.date} · {change.note}</small>)}
    </div>
    <div className="copy-line__mark">
      <div className="ui-row">
        <Button pressed={mark?.mark === "approve"} onClick={() => onMark(mark?.mark === "approve" ? null : { mark: "approve" })}>approve</Button>
        <Button pressed={mark?.mark === "change"} onClick={() => onMark(mark?.mark === "change" ? null : { mark: "change", note: mark?.note })}>change</Button>
      </div>
      {mark?.mark === "change" && <Field label={`what to change in ${row.id}`} placeholder="what to change…" value={mark.note ?? ""}
        onChange={(note) => onMark({ mark: "change", note })} />}
    </div>
  </li>;
}

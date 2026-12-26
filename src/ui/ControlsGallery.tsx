/**
 * The controls gallery (/controls): every panel control, in every state, on
 * both panel surfaces, in either theme — and the table panel's filter row
 * built from them, to try. Beside it, the copy table to approve
 * (/controls#copy), and the marks the canvas is to draw (/controls#marks).
 * Nothing here reads a source.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { designVariables } from "../design/css";
import { useBrowserTheme } from "../styles/useBrowserTheme";
import { usePresence } from "../styles/usePresence";
import { Button, Chip, Field, Menu, MenuButton, type MenuItem } from "./controls";
import { CopyReview } from "./CopyReview";
import { MarksGallery } from "./MarksGallery";

type Mode = "light" | "dark";

const VIEWS = ["controls", "copy", "marks"] as const;
type View = typeof VIEWS[number];
const viewOf = (): View => VIEWS.find((view) => window.location.hash === `#${view}`) ?? "controls";

export function ControlsGallery() {
  const browser = useBrowserTheme();
  const [chosen, setChosen] = useState<Mode | null>(null);
  const mode = chosen ?? browser;
  // Which page of the gallery, kept in the address so a link opens it.
  const [view, setView] = useState<View>(viewOf);
  useEffect(() => {
    const follow = () => setView(viewOf());
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const go = (next: View) => { window.location.hash = next === "controls" ? "" : next; setView(next); };
  return <div data-ui-root className={`controls-gallery${view === "marks" ? " controls-gallery--full" : ""}`} style={designVariables(mode)}>
    <header className="controls-gallery__top">
      <h1>{view}</h1>
      {view === "controls" && <p>Every panel control, drawn by <code>src/ui/controls.css</code>. Left: on a table panel. Right: on the reader, which is canvas-coloured.</p>}
      <div className="ui-row">
        {VIEWS.map((name) => <Button key={name} pressed={view === name} onClick={() => go(name)}>{name}</Button>)}
        <span className="controls-gallery__gap" />
        <Button pressed={mode === "light"} onClick={() => setChosen("light")}>light</Button>
        <Button pressed={mode === "dark"} onClick={() => setChosen("dark")}>dark</Button>
        <a className="controls-gallery__back" href="/source">source</a>
      </div>
    </header>
    {view === "marks" ? <MarksGallery mode={mode} /> : view === "copy" ? <CopyReview /> : <>
    <div className="controls-gallery__surfaces">
      <Surface name="table panel" tone="panel" />
      <Surface name="reader" tone="canvas" />
    </div>
    <section className="controls-gallery__context">
      <h2>in place: the table panel's filter</h2>
      <p>"+ filter" opens a condition under the search row, above the chips. Enter adds it; × removes it. A chip arriving emits (opacity only, it does not travel); a chip removed absorbs. Pressing "+ filter" while one is open keeps it open; clicking away cancels it without taking focus.</p>
      <TablePanelSketch />
    </section>
    </>}
  </div>;
}

function Surface({ name, tone }: { name: string; tone: "panel" | "canvas" }) {
  const [subject, setSubject] = useState("world");
  const [size, setSize] = useState(50);
  const [naming, setNaming] = useState<string>("key");
  const [column, setColumn] = useState<string | null>(null);
  const [text, setText] = useState("trec");
  return <section className={`controls-gallery__surface controls-gallery__surface--${tone}`} aria-label={name}>
    <h2>{name}</h2>

    <Group title="button" note="A command. The faint box is always there; under the pointer the label and box go to ink.">
      <States render={(show) => <Button data-show={show}>table info</Button>} />
      <States render={(show) => <Button icon aria-label="remove" data-show={show}>×</Button>} />
      <div className="ui-row"><Button>tables</Button><Button>back</Button><span className="controls-gallery__gap">gap 6px</span><Button>table info</Button><Button>close</Button></div>
    </Group>

    <Group title="toggle" note="One of a set: the current one is in ink with an underline.">
      <div className="ui-row">{["world", "frontier", "obligations"].map((item) =>
        <Button key={item} pressed={subject === item} onClick={() => setSubject(item)}>{item}</Button>)}</div>
    </Group>

    <Group title="menu button" note="In place of the browser's dropdown: says its choice, opens the shared menu. Arrow keys, Home, End or a letter move; Enter chooses; Escape returns.">
      <div className="ui-row">
        <MenuButton label="rows per page" value={size} onChange={setSize}
          options={[1, 10, 25, 50].map((value) => ({ value, label: `${value} rows` }))} />
        <MenuButton label="name records by" prefix="name by" value={naming} onChange={setNaming}
          options={["key", "name", "record", "source"].map((value) => ({ value, label: value }))} />
        <MenuButton label="column" value={column} onChange={setColumn} placeholder="column…"
          options={["ref", "record", "source", "name", "field"].map((value) => ({ value, label: value }))} />
      </div>
      <States render={(show) => <button type="button" data-show={show} className="ui-button ui-menubutton" aria-haspopup="menu">
        <span className="ui-menubutton__value">50 rows</span><span className="ui-menubutton__mark" aria-hidden="true">▾</span></button>} />
    </Group>

    <Group title="menu" note="The column menu of step 3, built from the same menu: sort, then filter, naming and hiding.">
      <ColumnMenuSketch />
    </Group>

    <Group title="field" note="Text you type into keeps the canvas fill. Its clear is inside it.">
      <div className="ui-row controls-gallery__wide"><Field label="search span" placeholder="search span…" value={text} onChange={setText} onClear={() => setText("")} clearLabel="clear search" type="search" /></div>
      <div className="ui-row controls-gallery__wide"><Field label="value" placeholder="value…" value="" onChange={() => {}} data-show="focus" /><span className="controls-gallery__state">focus</span></div>
    </Group>

    <Group title="chip" note="A word of the sentence that defines the set, drawn as the canvas draws its chrome: lettering at rest, and the faint box lifts when the pointer or focus reaches it. The words edit it; × removes it.">
      <div className="ui-row" role="list">
        <Chip onPress={() => {}} onRemove={() => {}} removeLabel="remove field is text">field is text</Chip>
        <Chip onPress={() => {}} onRemove={() => {}} removeLabel="remove position > 1" note="· 1 not compared">position &gt; 1</Chip>
        <Chip onRemove={() => {}} removeLabel="whole table">referencing <b>trial:NCT00001412</b></Chip>
      </div>
      <div className="controls-gallery__states" role="list">
        <figure><Chip onPress={() => {}} onRemove={() => {}} removeLabel="remove">field is text</Chip><figcaption>rest</figcaption></figure>
        <figure><Chip onPress={() => {}} onRemove={() => {}} removeLabel="remove" data-show="hover">field is text</Chip><figcaption>hover</figcaption></figure>
        <figure><Chip onPress={() => {}} onRemove={() => {}} removeLabel="remove" data-show="remove">field is text</Chip><figcaption>hover on ×</figcaption></figure>
        <figure><Chip onPress={() => {}} onRemove={() => {}} removeLabel="remove" data-show="focus">field is text</Chip><figcaption>focus</figcaption></figure>
      </div>
    </Group>
  </section>;
}

function Group({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return <div className="controls-gallery__group">
    <h3>{title}</h3>
    <p>{note}</p>
    {children}
  </div>;
}

/** One control in each state, forced, with its name under it. */
function States({ render }: { render: (show: string | undefined) => ReactNode }) {
  const states: [string, string | undefined][] = [["rest", undefined], ["hover", "hover"], ["focus", "focus"]];
  return <div className="controls-gallery__states">
    {states.map(([name, show]) => <figure key={name}>{render(show)}<figcaption>{name}</figcaption></figure>)}
    <figure><Disabled>{render(undefined)}</Disabled><figcaption>disabled</figcaption></figure>
  </div>;
}

function Disabled({ children }: { children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => { box.current?.querySelectorAll("button").forEach((button) => { button.disabled = true; }); }, []);
  return <span ref={box} className="controls-gallery__disabled">{children}</span>;
}

function ColumnMenuSketch() {
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<"asc" | "desc" | null>("asc");
  const [named, setNamed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const items: MenuItem[] = [
    { key: "asc", label: "sort ascending", kind: "radio", checked: sort === "asc", onSelect: () => setSort("asc") },
    { key: "desc", label: "sort descending", kind: "radio", checked: sort === "desc", onSelect: () => setSort("desc") },
    ...(sort ? [{ key: "off", label: "stop sorting", kind: "action" as const, onSelect: () => setSort(null) }] : []),
    { key: "filter", label: "filter by record…", kind: "action", separated: true, onSelect: () => {} },
    { key: "name", label: "name records by this", kind: "checkbox", checked: named, onSelect: () => setNamed(!named) },
    { key: "hide", label: "hide column", kind: "action", onSelect: () => {} },
  ];
  return <div className="controls-gallery__header-sketch">
    <span>ref</span>
    <button ref={button} type="button" className="controls-gallery__column" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
      record{sort && <span aria-hidden="true"> {sort === "asc" ? "↑" : "↓"}</span>} <span className="controls-gallery__column-mark" aria-hidden="true">▾</span></button>
    <span>source</span>
    <Menu anchor={button.current} open={open} label="record column" items={items}
      onClose={(refocus) => { setOpen(false); if (refocus) button.current?.focus({ preventScroll: true }); }} />
  </div>;
}

/* ------------------------------------------------- the filter row, to try */

type Condition = { id: number; column: string; op: string; value: string; leaving?: boolean };
const OPS = ["is", "is not", "contains", "does not contain", "<", ">", "is empty"];

function TablePanelSketch() {
  const [text, setText] = useState("");
  const [conditions, setConditions] = useState<Condition[]>([{ id: 1, column: "field", op: "is", value: "text" }]);
  const [editing, setEditing] = useState(false);
  const editor = useRef<HTMLDivElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const next = useRef(2);
  const open = () => {
    if (editing) { editor.current?.querySelector<HTMLElement>("button, input")?.focus(); return; }
    setEditing(true);
  };
  const add = (condition: Omit<Condition, "id">) => {
    setConditions((all) => [...all, { ...condition, id: next.current++ }]);
    setEditing(false);
  };
  const remove = (id: number) => {
    setConditions((all) => all.map((item) => item.id === id ? { ...item, leaving: true } : item));
    window.setTimeout(() => setConditions((all) => all.filter((item) => item.id !== id)), 200);
  };
  return <div className="controls-gallery__panel">
    <div className="controls-gallery__bar ui-row">
      <Button>tables</Button><Button>back</Button><b>span</b><span className="controls-gallery__spacer" /><Button>table info</Button><Button>close</Button>
    </div>
    <div className="controls-gallery__search ui-row">
      <Field label="search span" placeholder="search span…" value={text} onChange={setText} onClear={() => setText("")} clearLabel="clear search" type="search" />
      <Button ref={plus} aria-expanded={editing} onMouseDown={(event) => { if (editing) event.preventDefault(); }} onClick={open}>+ filter</Button>
    </div>
    <ConditionEditor open={editing} box={editor} opener={plus} onAdd={add} onCancel={() => setEditing(false)} />
    {conditions.length > 0 && <div className="controls-gallery__chips ui-row" role="list" aria-label="filter conditions">
      {conditions.map((item) => <Chip key={item.id} className={item.leaving ? "motion-absorb--fade" : "motion-emit--fade"}
        onPress={() => {}} pressTitle="edit this condition" onRemove={() => remove(item.id)} removeLabel={`remove ${item.column} ${item.op} ${item.value}`}>
        {item.column} {item.op}{item.op === "is empty" ? "" : ` ${item.value}`}</Chip>)}
    </div>}
    <div className="controls-gallery__rows">{Array.from({ length: 4 }, (_, index) => <div key={index}>note:trec-2022-1@trec2022#s{index}</div>)}</div>
    <div className="controls-gallery__foot ui-row">
      <Button icon aria-label="previous rows" disabled>‹</Button>
      <span>1–7 of 7</span>
      <Button icon aria-label="next rows" disabled>›</Button>
      <MenuButton label="rows per page" value={50} onChange={() => {}} options={[1, 10, 25, 50].map((value) => ({ value, label: `${value} rows` }))} />
      <span className="controls-gallery__spacer" />
      <Button>keep all 7</Button>
    </div>
  </div>;
}

function ConditionEditor({ open, box, opener, onAdd, onCancel }: {
  open: boolean; box: RefObject<HTMLDivElement | null>; opener: RefObject<HTMLButtonElement | null>; onAdd: (condition: Omit<Condition, "id">) => void; onCancel: () => void;
}) {
  const { mounted, shown } = usePresence(open);
  const [column, setColumn] = useState<string | null>(null);
  const [op, setOp] = useState("is");
  const [value, setValue] = useState("");
  useEffect(() => { if (open) { setColumn(null); setOp("is"); setValue(""); } }, [open]);
  useEffect(() => {
    if (!open || !shown) return;
    box.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [open, shown]);
  // Clicking away cancels and leaves focus where the click put it.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const target = event.target as Element;
      if (box.current?.contains(target) || opener.current?.contains(target) || target.closest?.(".ui-menu")) return;
      onCancel();
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [open, onCancel]);
  if (!mounted) return null;
  const ready = Boolean(column) && (op === "is empty" || value.length > 0);
  return <div ref={box} role="group" aria-label="new condition" className={`controls-gallery__editor ui-row motion-layer motion-layer--rise${shown ? " is-in" : ""}`}
    onKeyDown={(event) => { if (event.key === "Escape" && !(event.target as Element).closest(".ui-menu")) { event.preventDefault(); onCancel(); } }}>
    <MenuButton label="column" value={column} onChange={setColumn} placeholder="column…"
      options={["ref", "record", "source", "name", "field"].map((item) => ({ value: item, label: item }))} />
    <MenuButton label="operator" value={op} onChange={setOp} options={OPS.map((item) => ({ value: item, label: item }))} />
    {op !== "is empty" && <Field label="value" placeholder="value…" value={value} onChange={setValue}
      onKeyDown={(event) => { if (event.key === "Enter" && ready) onAdd({ column: column!, op, value }); }} />}
    <Button disabled={!ready} onClick={() => onAdd({ column: column!, op, value })}>add</Button>
  </div>;
}

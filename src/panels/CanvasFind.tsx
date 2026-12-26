/**
 * Find on this canvas (DECISIONS 2026-11-29): the list of what is on it, and
 * its filter, in the bar of every canvas.
 *
 * Only what is on the canvas, in memory. Focusing the field opens the list at
 * once, also when nothing is typed, marks first and then the lines under their
 * own divider, so pointer and keyboard share one way to reach what is there.
 * What answers a query, and in what order, is for the page to say.
 */
import { Data } from "../ui/Data";
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { still } from "../design/motion";
import { usePresence } from "../styles/usePresence";
import { useOnlyMenu } from "../ui/oneMenu";

const PROMPT = "find…";

/** One thing on the canvas, as the list says it. `hidden`: it is there, and not drawn now. */
export type CanvasFindEntry = { elementId: string; label: string; anchor?: string; hidden?: boolean;
  /** Which of the two stand in the data (`ui/Data.tsx`). */
  data?: "label" | "anchor" | "both" };
/** Marks are listed first, then the lines between them. */
export type CanvasFindGroup = { title: string; lines: boolean; items: readonly CanvasFindEntry[] };

export function CanvasFind({ find, selected, onPick }: {
  /** What answers a query, in groups. Keep it the same function until what is on the canvas changes. */
  find: (query: string) => readonly CanvasFindGroup[];
  selected: string | null;
  onPick: (elementId: string, keyboard: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const groups = useMemo(() => find(query).filter((group) => group.items.length), [find, query]);
  const items = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const safeActive = items.length ? Math.min(active, items.length - 1) : 0;
  const presence = usePresence(open);
  useOnlyMenu(open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    return () => document.removeEventListener("pointerdown", closeOutside, true);
  }, [open]);

  // Reset highlight to the top hit when typing; when opening empty, start on the selected mark if present.
  useEffect(() => { setActive(0); }, [query]);
  const openList = () => {
    if (!open) {
      const current = !query.trim() && selected ? items.findIndex((item) => item.elementId === selected) : -1;
      setActive(current >= 0 ? current : 0);
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open || !items.length) return;
    listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(`${listId}-${safeActive}`)}`)?.scrollIntoView({ block: "nearest" });
  }, [open, safeActive, items.length, listId]);

  const choose = (item: CanvasFindEntry | undefined, keyboard: boolean) => {
    if (!item) return;
    onPick(item.elementId, keyboard);
    setQuery("");
    setOpen(false);
    if (!keyboard) inputRef.current?.blur();
  };

  const renderOption = (item: CanvasFindEntry, index: number, isConnection: boolean) => {
    const isCurrent = item.elementId === selected;
    const rowClass = [
      "nodefind__row",
      index === safeActive && "nodefind__row--active",
      isConnection && "nodefind__row--connection",
    ].filter(Boolean).join(" ");
    return <li
      key={item.elementId}
      id={`${listId}-${index}`}
      role="option"
      aria-selected={index === safeActive}
      data-field-record={!isConnection ? item.elementId : undefined}
      data-field-reference={isConnection ? item.elementId : undefined}
      data-current={isCurrent ? "true" : undefined}
      data-hidden-on-canvas={item.hidden ? "true" : undefined}
      {...still("answersDoNotTween")}
      className={rowClass}
      onMouseDown={(event) => { event.preventDefault(); choose(item, false); }}
      // Only a pointer that moves chooses: the list can open under one that rests, and Enter would take what happens to be there.
      onMouseMove={(event) => { if (event.movementX || event.movementY) setActive(index); }}
    >
      <span className="nodefind__label">{item.data === "label" || item.data === "both" ? <Data>{item.label}</Data> : item.label}</span>
      {item.anchor && <span className="nodefind__anchor">{item.data === "anchor" || item.data === "both" ? <Data>{item.anchor}</Data> : item.anchor}</span>}
    </li>;
  };

  // One kind of thing needs no heading, unless it is the lines: they say so.
  const headed = (group: CanvasFindGroup) => group.lines || groups.length > 1;
  const before = (at: number) => groups.slice(0, at).reduce((sum, group) => sum + group.items.length, 0);

  return <div
    ref={rootRef}
    className="nodefind source-canvas-find"
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }}
  >
    <input
      ref={inputRef}
      className="nodefind__input"
      type="text"
      role="combobox"
      aria-label="Find on canvas"
      placeholder={PROMPT}
      aria-expanded={open}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={open && items[safeActive] ? `${listId}-${safeActive}` : undefined}
      value={query}
      onFocus={openList}
      onClick={openList}
      onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (open) { event.preventDefault(); event.stopPropagation(); setOpen(false); }
          else if (query) { event.preventDefault(); event.stopPropagation(); setQuery(""); }
          return;
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          if (!open) openList();
          else if (items.length) setActive((index) => (index + 1) % items.length);
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          if (!open) openList();
          else if (items.length) setActive((index) => (index - 1 + items.length) % items.length);
          return;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          if (open && items[safeActive]) choose(items[safeActive], true);
          else openList();
        }
      }}
    />
    <span className="nodefind__word" aria-hidden="true">{query || PROMPT}</span>
    {presence.mounted && <ul
      ref={listRef}
      id={listId}
      role="listbox"
      // It scrolls, so a browser would stop at it on Tab. The arrow keys move in it from the field.
      tabIndex={-1}
      aria-label="On canvas"
      className={`nodefind__list motion-layer motion-layer--rise motion-layer--above${presence.shown ? " is-in" : ""}`}
    >
      {groups.map((group, at) => <Fragment key={group.title}>
        {headed(group) && <li className={`nodefind__group${at ? " nodefind__group--separated" : ""}`} role="presentation">{group.title}</li>}
        {group.items.map((item, index) => renderOption(item, before(at) + index, group.lines))}
      </Fragment>)}
      {!items.length && <li className="nodefind__row nodefind__row--empty" role="presentation">no matches</li>}
    </ul>}
  </div>;
}

/**
 * Find on this canvas (DECISIONS 2026-11-29): the canvas list and its filter.
 *
 * Searches only what is placed on the record canvas, in memory, with no server
 * requests. Focusing the field opens the list immediately even when empty —
 * placed records first, then drawn connections under their own divider — so
 * both pointer and keyboard users share one way to reach canvas marks. Typing
 * narrows it live, matching display name, table, key and loaded cell values
 * (name/table/key ranked first).
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { SourceCell } from "../api/source";
import { still } from "../design/motion";
import { usePresence } from "../styles/usePresence";
import type { SourceShow } from "./workspaceState";
import { findOnCanvas, type CanvasFindItem } from "./sourceCanvasFind";
import type { PlacedRecord, PlacedReference } from "./sourceField";

const PROMPT = "find…";

export function SourceCanvasFind({
  records,
  references,
  names,
  cells,
  show,
  selected,
  onPick,
}: {
  records: readonly PlacedRecord[];
  references: readonly PlacedReference[];
  /** Each placed record's name by element id (O17). */
  names: ReadonlyMap<string, string>;
  /** Loaded cells by record_id, used for cell-value matching. */
  cells: ReadonlyMap<string, readonly SourceCell[]>;
  show: SourceShow;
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

  const matches = useMemo(
    () => findOnCanvas({ records, references, names, cells, show, query }),
    [records, references, names, cells, show, query],
  );
  const items: CanvasFindItem[] = useMemo(
    () => [...matches.records, ...matches.connections],
    [matches.records, matches.connections],
  );
  const safeActive = items.length ? Math.min(active, items.length - 1) : 0;
  const presence = usePresence(open);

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

  const choose = (item: CanvasFindItem | undefined, keyboard: boolean) => {
    if (!item) return;
    onPick(item.elementId, keyboard);
    setQuery("");
    setOpen(false);
    if (!keyboard) inputRef.current?.blur();
  };

  const renderOption = (item: CanvasFindItem, index: number) => {
    const isCurrent = item.elementId === selected;
    const isConnection = item.kind === "connection";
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
      onMouseEnter={() => setActive(index)}
    >
      <span className="nodefind__label">{item.label}</span>
      {item.anchor && <span className="nodefind__anchor">{item.anchor}</span>}
    </li>;
  };

  const showRecordHeader = matches.records.length > 0 && matches.connections.length > 0;
  const showConnectionHeader = matches.connections.length > 0;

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
      aria-label="On canvas"
      className={`nodefind__list motion-layer motion-layer--fade${presence.shown ? " is-in" : ""}`}
    >
      {showRecordHeader && <li className="nodefind__group" role="presentation">records</li>}
      {matches.records.map((item, index) => renderOption(item, index))}
      {showConnectionHeader && <li
        className={`nodefind__group${matches.records.length > 0 ? " nodefind__group--separated" : ""}`}
        role="presentation"
      >connections</li>}
      {matches.connections.map((item, index) => renderOption(item, matches.records.length + index))}
      {!items.length && <li className="nodefind__row nodefind__row--empty" role="presentation">no matches</li>}
    </ul>}
  </div>;
}

/**
 * The panel controls (docs/DECISIONS.md, 2026-11-28 "Panel controls"). One drawing,
 * in controls.css; every panel builds its controls from these, so two panels
 * cannot draw the same act two ways.
 *
 *   Button      a command, or a toggle when `pressed` is given
 *   Field       text you type into; the canvas fill says "type here"
 *   MenuButton  a choice of one; drawn as a button with ▾, opens a Menu
 *   Menu        the shared floating list (also the column menu, step 3)
 *   Chip        a word of the sentence that defines a set, with its ×
 *
 * The canvas's chrome keeps its own rule (lettering until approached); these
 * are for panels, where a control always shows its faint box.
 */
import {
  useEffect, useLayoutEffect, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref,
} from "react";
import { createPortal } from "react-dom";
import { usePresence } from "../styles/usePresence";
import { Data } from "./Data";
import { useOnlyMenu } from "./oneMenu";

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ Button */

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** A toggle: the current one is in ink with the underline. Leave out for a command. */
  pressed?: boolean;
  /** A square button holding one glyph (×, ‹, ›); it needs an aria-label. */
  icon?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({ pressed, icon, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cx("ui-button", icon && "ui-button--icon", className)} aria-pressed={pressed} {...props} />;
}

/* ------------------------------------------------------------------- Field */

export type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
  /** The accessible name; also the placeholder unless one is given. */
  label: string;
  /** An × inside the field, at its end, while there is something to clear. */
  onClear?: () => void;
  clearLabel?: string;
  /** Whether the × shows; by default, while the field holds text. */
  clearable?: boolean;
  inputRef?: Ref<HTMLInputElement>;
};

export function Field({ value, onChange, label, placeholder = label, onClear, clearLabel = "clear", clearable: shown, inputRef, className, ...props }: FieldProps) {
  const clearable = Boolean(onClear && (shown ?? value));
  return <span className={cx("ui-field", clearable && "ui-field--clearable", className)}>
    <input ref={inputRef} aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} {...props} />
    {clearable && <button type="button" className="ui-field__clear" aria-label={clearLabel} title={clearLabel} onClick={onClear}>×</button>}
  </span>;
}

/* -------------------------------------------------------------------- Menu */

export type MenuItem = {
  key: string;
  label: ReactNode;
  /** radio: one of a set (✓ on the chosen one); checkbox: on or off; action: does a thing; note: a muted line, not pressed. */
  kind?: "radio" | "checkbox" | "action" | "note";
  checked?: boolean;
  disabled?: boolean;
  /** A hairline above this item: the start of another group. */
  separated?: boolean;
  /** The value it stands for, as `data-value` (what tests and callers pick by). */
  value?: string;
  onSelect?: () => void;
};

/**
 * A floating list under (or, without room, over) the control that opened it.
 * It is drawn in the panel's root so the panel's tokens apply, and placed
 * against the window so no scrolling area clips it. Arrow keys, Home, End and
 * a typed letter move; Enter or Space chooses; Escape or Tab closes and gives
 * focus back to the opener.
 */
export function Menu({ anchor, items, label, open, onClose }: {
  anchor: HTMLElement | null; items: MenuItem[]; label: string; open: boolean; onClose: (refocus: boolean) => void;
}) {
  const { mounted, shown } = usePresence(open);
  useOnlyMenu(open, () => onClose(true));
  const list = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; above: boolean; minWidth: number } | null>(null);

  useLayoutEffect(() => {
    if (!mounted || !anchor) return;
    const measure = () => {
      const box = anchor.getBoundingClientRect();
      const height = list.current?.offsetHeight ?? 0;
      const above = box.bottom + 4 + height > window.innerHeight - 8 && box.top - 4 - height > 8;
      const width = list.current?.offsetWidth ?? box.width;
      const left = Math.max(8, Math.min(box.left, window.innerWidth - 8 - width));
      setPlace({ left, top: above ? box.top - 4 - height : box.bottom + 4, above, minWidth: box.width });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [mounted, anchor, items.length]);

  // Focus the chosen item (or the first) once shown: a hidden item cannot take focus.
  useEffect(() => {
    if (!open || !shown || !place) return;
    const frame = requestAnimationFrame(() => {
      const all = enabled();
      (all.find((item) => item.getAttribute("aria-checked") === "true") ?? all[0])?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, shown, Boolean(place)]);

  // Until focus has moved into it, keys pressed on its opener still belong to the menu:
  // Escape closes it, an arrow moves into it. Otherwise a quick Escape after opening was lost.
  useEffect(() => {
    if (!open) return;
    const keys = (event: globalThis.KeyboardEvent) => {
      if (!anchor?.contains(document.activeElement)) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onClose(true); return; }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const all = [...(list.current?.querySelectorAll<HTMLElement>("[role^=menuitem]:not([aria-disabled=true])") ?? [])];
      if (!all.length) return;
      event.preventDefault();
      (event.key === "ArrowDown" ? all[0] : all[all.length - 1]).focus({ preventScroll: true });
    };
    document.addEventListener("keydown", keys, true);
    return () => document.removeEventListener("keydown", keys, true);
  }, [open, anchor, onClose]);

  // A press anywhere else closes it, leaving focus where that press put it.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      if (list.current?.contains(target) || anchor?.contains(target)) return;
      onClose(false);
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [open, anchor, onClose]);

  const enabled = () => [...(list.current?.querySelectorAll<HTMLElement>("[role^=menuitem]:not([aria-disabled=true])") ?? [])];
  const keys = (event: KeyboardEvent) => {
    const all = enabled();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const go = (index: number) => { event.preventDefault(); all[(index + all.length) % all.length]?.focus({ preventScroll: true }); };
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") go(at - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(all.length - 1);
    else if (event.key === "Escape") { event.preventDefault(); onClose(true); }
    else if (event.key === "Tab") { event.preventDefault(); onClose(true); }
    else if (event.key.length === 1 && /\S/.test(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey) {
      // Every printable key belongs to the menu while it is open, matched or not: none
      // reaches a product shortcut ("." hides the chrome) behind it.
      event.preventDefault();
      const letter = event.key.toLowerCase();
      const order = [...all.slice(at + 1), ...all.slice(0, at + 1)];
      // Match the label, not the ✓ before it.
      order.find((item) => item.querySelector(".ui-menu__label")?.textContent?.trim().toLowerCase().startsWith(letter))?.focus({ preventScroll: true });
    }
  };

  if (!mounted || !anchor) return null;
  const root = anchor.closest<HTMLElement>("[data-ui-root], .product-shell") ?? document.body;
  return createPortal(<div ref={list} role="menu" aria-label={label} tabIndex={-1} onKeyDown={keys}
    className={cx("ui-menu", "motion-layer", "motion-layer--rise", place?.above && "motion-layer--above", shown && place && "is-in")}
    style={{ left: place?.left ?? -9999, top: place?.top ?? -9999, minWidth: place?.minWidth }}>
    {items.map((item) => item.kind === "note" ? <div key={item.key} role="none" className={cx("ui-menu__note", item.separated && "ui-menu__item--separated")}>{item.label}</div>
      : <div key={item.key} role={item.kind === "radio" ? "menuitemradio" : item.kind === "checkbox" ? "menuitemcheckbox" : "menuitem"}
      aria-checked={item.kind && item.kind !== "action" ? Boolean(item.checked) : undefined} aria-disabled={item.disabled || undefined}
      tabIndex={-1} data-value={item.value} className={cx("ui-menu__item", item.separated && "ui-menu__item--separated")}
      onClick={() => { if (item.disabled) return; item.onSelect?.(); onClose(true); }}
      onKeyDown={(event) => { if ((event.key === "Enter" || event.key === " ") && !item.disabled) { event.preventDefault(); item.onSelect?.(); onClose(true); } }}>
      <span className="ui-menu__check" aria-hidden="true">{item.checked ? "✓" : ""}</span>
      <span className="ui-menu__label">{item.label}</span>
    </div>)}
  </div>, root);
}

/* -------------------------------------------------------------- MenuButton */

export type MenuOption<T> = { value: T; label: string; disabled?: boolean; /** Its label stands in the data (`Data.tsx`). */ isData?: boolean };

/**
 * A choice of one, in place of the browser's dropdown: a button that says the
 * choice ("50 rows ▾", "name by key ▾") and opens the shared menu.
 */
export function MenuButton<T extends string | number>({ label, prefix, value, options, onChange, placeholder = "choose…", className, title }: {
  /** What is being chosen, for assistive technology ("rows per page"). */
  label: string;
  /** Words before the choice, shown on the button ("name by"). */
  prefix?: string;
  value: T | null;
  options: MenuOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  className?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const chosen = options.find((option) => option.value === value);
  const close = (refocus: boolean) => { setOpen(false); if (refocus) button.current?.focus({ preventScroll: true }); };
  return <>
    <button ref={button} type="button" className={cx("ui-button", "ui-menubutton", !chosen && "ui-menubutton--empty", className)}
      aria-haspopup="menu" aria-expanded={open} aria-label={`${label}: ${chosen?.label ?? "none chosen"}`} title={title} data-value={value ?? ""}
      onClick={() => setOpen(!open)}
      onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setOpen(true); } }}>
      {prefix && <span className="ui-menubutton__prefix">{prefix}</span>}
      <span className="ui-menubutton__value">{chosen?.isData ? <Data>{chosen.label}</Data> : chosen?.label ?? placeholder}</span>
      <span className="ui-menubutton__mark" aria-hidden="true">▾</span>
    </button>
    <Menu anchor={button.current} open={open} label={label} onClose={close}
      items={options.map((option) => ({ key: String(option.value), value: String(option.value), label: option.isData ? <Data>{option.label}</Data> : option.label, kind: "radio", checked: option.value === value,
        disabled: option.disabled, onSelect: () => onChange(option.value) }))} />
  </>;
}

/* -------------------------------------------------------------------- Chip */

/**
 * A word of the sentence that defines a set: no box, its words in ink, then
 * its ×. Pressing the words edits it, when it can be edited.
 */
export function Chip({ children, note, onPress, pressTitle, onRemove, removeLabel, className, ...props }: {
  children: ReactNode;
  /** A muted aside after the words ("1 not compared"). */
  note?: ReactNode;
  onPress?: () => void;
  pressTitle?: string;
  onRemove?: (event: MouseEvent<HTMLButtonElement>) => void;
  removeLabel?: string;
  className?: string;
} & Record<`data-${string}`, string | number | boolean | undefined>) {
  return <span role="listitem" className={cx("ui-chip", className)} {...props}>
    {onPress
      ? <button type="button" className="ui-chip__words" title={pressTitle} onClick={onPress}><span>{children}{note && <>{" "}<small className="ui-chip__note">{note}</small></>}</span></button>
      : <span className="ui-chip__words"><span>{children}{note && <>{" "}<small className="ui-chip__note">{note}</small></>}</span></span>}
    {onRemove && <button type="button" className="ui-chip__remove" aria-label={removeLabel} title={removeLabel} onClick={onRemove}>×</button>}
  </span>;
}

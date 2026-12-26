import { Data } from "../ui/Data";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { barMenuOpen, MENU_WAIT, useOnlyMenu } from "../ui/oneMenu";
import { OVERLAY_RANK, useDismissableLayer } from "./overlayChrome";

/**
 * A word in the bar with a menu over it. Pressing the word opens the menu and
 * closes it; only what is in the menu acts. Resting the pointer on the word
 * opens it too, until the pointer leaves; pressed, it stays. The rules are in
 * docs/CANVAS_BEHAVIOUR.md, "Menus".
 */
export function BarMenu({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState<"pointed at" | "pressed" | null>(null);
  // One menu giving way to another is an answer to the pointer, not an arrival.
  const [swapped, setSwapped] = useState(false);
  // Closed on purpose with the pointer still on it: it does not open again until the pointer has left.
  const refused = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null), word = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const go = (to: typeof open, swap = false) => { window.clearTimeout(timer.current); setSwapped(swap); setOpen(to); };
  const dismiss = () => {
    refused.current = !!root.current?.matches(":hover");
    if (menu.current?.contains(document.activeElement)) word.current?.focus({ preventScroll: true });
    go(null);
  };
  useOnlyMenu(open !== null, (forAnother) => go(null, forAnother), true);
  useDismissableLayer(open !== null, OVERLAY_RANK.menu, dismiss);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) go(null); };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [open]);

  const keys = () => [...menu.current!.querySelectorAll<HTMLElement>("button:not(:disabled)")];
  const onKeyDown = (event: KeyboardEvent) => {
    const all = keys(), at = all.indexOf(document.activeElement as HTMLElement);
    const to = at < 0 ? (event.key === "ArrowUp" || event.key === "ArrowDown") && Math.max(0, all.findIndex((key) => key.getAttribute("aria-pressed") === "true"))
      : event.key === "ArrowRight" ? at + 1 : event.key === "ArrowLeft" ? at - 1 : event.key === "Home" ? 0 : event.key === "End" ? all.length - 1 : false;
    if (to === false || !all.length) return;
    event.preventDefault();
    // Seen from its first frame, so what is in it can take the focus at once.
    if (at < 0 && open !== "pressed") { go("pressed"); requestAnimationFrame(() => all[to]?.focus({ preventScroll: true })); }
    else all[(to + all.length) % all.length].focus({ preventScroll: true });
  };

  return <div ref={root} className={`world-filter source-show${open ? " is-open" : ""}`} onKeyDown={onKeyDown}
    onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) go(null); }}
    onPointerEnter={() => { if (open) window.clearTimeout(timer.current); }}
    onPointerLeave={() => {
      refused.current = false;
      window.clearTimeout(timer.current);
      if (open === "pointed at") timer.current = window.setTimeout(() => go(null), MENU_WAIT.close);
    }}>
    <div className="instrument__group"
      onPointerEnter={(event) => {
        if (event.pointerType === "touch" || open || refused.current) return;
        if (barMenuOpen()) go("pointed at", true);
        else timer.current = window.setTimeout(() => go("pointed at"), MENU_WAIT.open);
      }}>
      <button ref={word} type="button" className="world-filter__summary" aria-expanded={open !== null} aria-controls={id}
        onClick={() => { if (open === "pressed") dismiss(); else go("pressed"); }}>{name}</button></div>
    <div ref={menu} id={id} className={`world-filter__menu motion-layer motion-layer--rise motion-layer--above${swapped ? " motion-layer--swapped" : ""}${open ? " is-in" : ""}`}>{children}</div>
  </div>;
}

/** The bar's `show`: what the canvas draws, never what is on it. */
export const ShowMenu = ({ children, note }: { children: ReactNode; note?: ReactNode }) =>
  <BarMenu name="show"><div className="instrument__group" role="group" aria-label="Show">{children}</div>{note}</BarMenu>;

/** The one key every canvas has: see `useNeighbourGlow`. */
export const GlowKey = ({ on, onToggle }: { on: boolean; onToggle: () => void }) =>
  <ShowKey name="neighbour glow" on={on} title={on ? "brighten only what you point at" : "brighten what is near it a little too"} onToggle={onToggle} layer="neighbour-glow" />;

/** One thing that can be shown or not. */
export function ShowKey({ name, isData = false, on, title, onToggle, layer, describedBy }: { name: string; isData?: boolean; on: boolean; title: string; onToggle: () => void; layer: string; describedBy?: string }) {
  return <button type="button" className="world-show__filter" data-layer={layer} aria-pressed={on} title={title} onClick={onToggle} aria-describedby={describedBy}>
    <span className="world-show__key" aria-hidden="true" /><span className="world-show__name">{isData ? <Data>{name}</Data> : name}</span></button>;
}

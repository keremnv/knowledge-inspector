import { useEffect, useRef, useState, type ReactNode } from "react";

/** The bar's `show`: what the canvas draws, never what is on it. Opens on hover, and stays when pressed. */
export function ShowMenu({ children, note }: { children: ReactNode; note?: ReactNode }) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  // World's: closing by the summary must not be undone by the pointer still on it.
  const suppressHover = useRef(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const open = pinned || hovered;
  useEffect(() => {
    if (!pinned) return;
    const close = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setPinned(false); };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [pinned]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  return <div ref={rootRef} className={`world-filter source-show${open ? " is-open" : ""}`}
    onMouseEnter={() => { window.clearTimeout(closeTimer.current); if (!suppressHover.current) setHovered(true); }}
    onMouseLeave={() => { suppressHover.current = false; window.clearTimeout(closeTimer.current); closeTimer.current = window.setTimeout(() => setHovered(false), 250); }}>
    <div className="instrument__group"><button type="button" className="world-filter__summary" aria-expanded={open} aria-haspopup="true"
      onClick={() => {
        if (!pinned) { setPinned(true); return; }
        setPinned(false); suppressHover.current = true; setHovered(false);
      }}>show</button></div>
    <div className="world-filter__menu"><div className="instrument__group" role="group" aria-label="Show">{children}</div>{note}</div>
  </div>;
}

/** The one key every canvas has: see `useNeighbourGlow`. */
export const GlowKey = ({ on, onToggle }: { on: boolean; onToggle: () => void }) =>
  <ShowKey name="neighbour glow" on={on} title={on ? "brighten only what you point at" : "brighten what is near it a little too"} onToggle={onToggle} layer="neighbour-glow" />;

/** One thing that can be shown or not. */
export function ShowKey({ name, on, title, onToggle, layer, describedBy }: { name: string; on: boolean; title: string; onToggle: () => void; layer: string; describedBy?: string }) {
  return <button type="button" className="world-show__filter" data-layer={layer} aria-pressed={on} title={title} onClick={onToggle} aria-describedby={describedBy}>
    <span className="world-show__key" aria-hidden="true" /><span className="world-show__name">{name}</span></button>;
}

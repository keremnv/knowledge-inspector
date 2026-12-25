import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A word in the bar with a menu over it. It opens on hover, on keyboard focus
 * within it, and stays when pressed. `onPress`, where the word is an action of
 * its own: pressing does that, and the menu is only there to choose from.
 */
export function BarMenu({ name, title, onPress, disabled, children }: { name: string; title?: string; onPress?: () => void; disabled?: boolean; children: ReactNode }) {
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
    onFocus={onPress && ((event) => { if (event.target.matches(":focus-visible")) setHovered(true); })}
    onBlur={onPress && ((event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false); })}
    onMouseEnter={() => { window.clearTimeout(closeTimer.current); if (!suppressHover.current) setHovered(true); }}
    onMouseLeave={() => { suppressHover.current = false; window.clearTimeout(closeTimer.current); closeTimer.current = window.setTimeout(() => setHovered(false), 250); }}>
    <div className="instrument__group"><button type="button" className="world-filter__summary" aria-expanded={open} aria-haspopup="true" title={title} disabled={disabled}
      onClick={() => {
        if (onPress) { onPress(); return; }
        if (!pinned) { setPinned(true); return; }
        setPinned(false); suppressHover.current = true; setHovered(false);
      }}>{name}</button></div>
    <div className="world-filter__menu">{children}</div>
  </div>;
}

/** The bar's `show`: what the canvas draws, never what is on it. */
export const ShowMenu = ({ children, note }: { children: ReactNode; note?: ReactNode }) =>
  <BarMenu name="show"><div className="instrument__group" role="group" aria-label="Show">{children}</div>{note}</BarMenu>;

/** The one key every canvas has: see `useNeighbourGlow`. */
export const GlowKey = ({ on, onToggle }: { on: boolean; onToggle: () => void }) =>
  <ShowKey name="neighbour glow" on={on} title={on ? "brighten only what you point at" : "brighten what is near it a little too"} onToggle={onToggle} layer="neighbour-glow" />;

/** One thing that can be shown or not. */
export function ShowKey({ name, on, title, onToggle, layer, describedBy }: { name: string; on: boolean; title: string; onToggle: () => void; layer: string; describedBy?: string }) {
  return <button type="button" className="world-show__filter" data-layer={layer} aria-pressed={on} title={title} onClick={onToggle} aria-describedby={describedBy}>
    <span className="world-show__key" aria-hidden="true" /><span className="world-show__name">{name}</span></button>;
}

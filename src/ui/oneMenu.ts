/**
 * One menu at a time, whoever draws it: a word's menu in the bar, find's list,
 * a column's menu. Opening one closes the one that was open. How a menu
 * behaves is written in docs/CANVAS_BEHAVIOUR.md, "Menus".
 */
import { useLayoutEffect, useRef } from "react";

/** How long the pointer rests on a word before its menu opens, and how long it may be away before the menu goes. */
export const MENU_WAIT = {
  open: 150,
  close: 250,
} as const;

type OpenMenu = { inBar: boolean; close: (forAnother: boolean) => void };
let current: OpenMenu | null = null;

/** Whether a menu of the bar is open now: then the next word opens its own at once. */
export const barMenuOpen = () => current?.inBar === true;

/** `close` is told whether it makes way for another menu of the bar. */
export function useOnlyMenu(open: boolean, close: (forAnother: boolean) => void, inBar = false) {
  const latest = useRef(close);
  latest.current = close;
  // Before the browser paints, so two are never seen open.
  useLayoutEffect(() => {
    if (!open) return;
    const mine: OpenMenu = { inBar, close: (forAnother) => latest.current(forAnother) }, before = current;
    current = mine;
    before?.close(inBar && before.inBar);
    return () => { if (current === mine) current = null; };
  }, [open, inBar]);
}

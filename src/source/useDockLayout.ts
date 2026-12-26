import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { readStoredPanelSize, storePanelSize } from "../panels/Resize";
import { measuredHandles, sourceDockLayout, SOURCE_HANDLES_FINE } from "./sourceLayout";
import type { Dock } from "./workspaceState";

/**
 * One geometry for the drawn docks, the canvas insets and the camera, from the
 * stage as measured and the widths a person dragged (kept in the browser).
 * `lead` is told which dock a drag or a narrowing window should favour.
 */
export function useDockLayout(docks: { tablesOpen: boolean; readerOpen: boolean; primary: Dock }, lead: (dock: Dock) => void) {
  const [widths, setWidths] = useState<Record<Dock, number>>(() => ({
    tables: readStoredPanelSize("ki.source.tables.width", 420), reader: readStoredPanelSize("ki.source.reader.width", 380) }));
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(() => window.innerWidth);
  const [handles, setHandles] = useState(SOURCE_HANDLES_FINE);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      // A narrowing viewport keeps the dock that holds focus: in the compact
      // arrangement it is the one drawn, and at desktop width the other yields.
      const focused = document.activeElement?.closest("#source-tables, #source-reader")?.id;
      if (focused) lead(focused === "source-tables" ? "tables" : "reader");
      setStageWidth(Math.round(stage.getBoundingClientRect().width));
      setHandles((current) => {
        const next = measuredHandles(stage);
        return current.left === next.left && current.right === next.right ? current : next;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  // The palette and the dock insets ease only after the first frame, so the
  // opening appearance is not itself a transition.
  const [motionReady, setMotionReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMotionReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return {
    stageRef, motionReady,
    layout: sourceDockLayout(stageWidth, { ...docks, tablesWidth: widths.tables, readerWidth: widths.reader }, handles),
    resizeDock: (dock: Dock, width: number) => {
      setWidths((current) => ({ ...current, [dock]: width }));
      lead(dock);
      storePanelSize(`ki.source.${dock}.width`, width);
    },
  };
}

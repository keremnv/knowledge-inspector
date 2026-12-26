import { useCallback, useState } from "react";
import { keep, recall } from "../storage";

const KEY = "ki.canvas.neighbourGlow";

/** Whether what is near the mark one looks at brightens a little too. How a person likes a canvas, so one answer for every page; off until asked for. */
export function useNeighbourGlow(): [boolean, () => void] {
  const [on, setOn] = useState(() => recall("browser", KEY) === true);
  return [on, useCallback(() => { keep("browser", KEY, !on); setOn(!on); }, [on])];
}

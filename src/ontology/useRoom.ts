import { useCallback, useState } from "react";
import type { Room } from "../design/roles";
import { keep, recall } from "../storage";

const KEY = "ki.definitions.room";
/** In the order they are offered. The first is what definitions have until a person asks for another. */
export const OFFERED: readonly Room[] = ["black", "dark", "light"];

/** Which room definitions are drawn in: how a person likes to read, so kept for the browser and not for one ontology. */
export function useRoom(): [Room, (room: Room) => void] {
  const [room, setRoom] = useState(() => OFFERED.find((one) => one === recall("browser", KEY)) ?? OFFERED[0]);
  return [room, useCallback((next: Room) => { keep("browser", KEY, next); setRoom(next); }, [])];
}

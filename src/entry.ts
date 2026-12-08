/** Which page a path opens. The Source workspace is the application; the
 * other three are development pages, each at its own path. */
export function inspectorEntry(path: string): "source" | "sqlite" | "icons" | "controls" {
  if (path === "/icon-preview") return "icons";
  if (path === "/controls") return "controls";
  if (path === "/sqlite") return "sqlite";
  return "source";
}

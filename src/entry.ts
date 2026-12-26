/** Which page a path opens. The Source workspace is the application; the
 * other pages are for development, each at its own path. */
export function inspectorEntry(path: string): "source" | "sqlite" | "icons" | "controls" | "definitions" {
  if (path === "/icon-preview") return "icons";
  if (path === "/controls") return "controls";
  if (path === "/definitions") return "definitions";
  if (path === "/sqlite") return "sqlite";
  return "source";
}

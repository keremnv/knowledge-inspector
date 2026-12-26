/**
 * Which paints in front of which: the two rules of `fieldLayers.ts`, applied to
 * a scene. Every canvas shares this order; none tunes its own.
 */
import { paintDepths } from "./fieldDepth";
import { LINE_RISE, MARK_POINTED, MARK_SELECTED, PAINT_LAYER_MARK, PAINT_LAYER_NAME, PAINT_LAYER_STROKE } from "./fieldLayers";
import { isLineName, type Scene, type SceneLine } from "./scene";

/** `dropped` is the marks a person put down, with the depth each got. What is selected or pointed at is a mark, or a line by its name. */
export function orderScene(scene: Scene, dropped: ReadonlyMap<string, number>, { selected, hovered }: { selected: string | null; hovered: string | null }): void {
  const depths = paintDepths(dropped);
  for (const mark of scene.marks) mark.depth = mark.id === selected ? MARK_SELECTED : mark.id === hovered ? MARK_POINTED : depths.get(mark.id) ?? PAINT_LAYER_MARK;

  /** A mark has its lines with it; a line, its stroke and whatever shares that. */
  const belongs = (id: string | null) => {
    const line = id === null ? undefined : scene.lines.find((item) => item.id === id);
    return ({ from, to }: SceneLine) => id !== null && (from === id || to === id || line !== undefined && (from === line.from && to === line.to || from === line.to && to === line.from));
  };
  const withSelected = belongs(selected), withHovered = belongs(hovered);
  const rise = (line: SceneLine) => withSelected(line) ? LINE_RISE.selected : withHovered(line) ? LINE_RISE.pointed : LINE_RISE.rest;
  // The same names in the same order whatever one looks at: only what belongs to it moves.
  const names = scene.lines.filter(isLineName).map(({ id }) => id).sort(), place = new Map(names.map((id, i) => [id, (i + 1) / (names.length + 1)]));
  for (const line of scene.lines) line.depth = isLineName(line)
    ? PAINT_LAYER_NAME + rise(line) + LINE_RISE.pointed * place.get(line.id)!
    : PAINT_LAYER_STROKE + rise(line);
}

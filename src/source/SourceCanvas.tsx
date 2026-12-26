import { useCallback, useMemo } from "react";
import type { Point } from "../canvas/fieldPlacement";
import type { CameraInsets } from "../canvas/framing";
import { markNameCut } from "../canvas/text";
import type { Room } from "../design/roles";
import { CanvasStage, type Looking } from "../stage/CanvasStage";
import { sourceConnectionName, sourceKeyLabel, type SourceField } from "./sourceField";
import type { SourcePresentation } from "./sourcePresentation";
import { sourceAttention, sourceCarrierReference, sourceScene } from "./sourceScene";

/**
 * One canvas of the Source workspace: records with the references between
 * them, or, in the schema view, tables with theirs.
 *
 * It turns the field a person built into a scene (`sourceScene.ts`) for the
 * canvas every page has (`stage/CanvasStage.tsx`), and reports back what was
 * done to a mark or a line by its element id. The workspace decides what that
 * means.
 */
export function SourceCanvas({ field, members, arrangeToken, room, selected, reveal, insets, onSelect, onPositions, onRemove, presentation, labels: names, cameraRoom, standing, handleName, namedAtRest = false, glow = false, fit, passThrough = false }: {
  field: SourceField;
  /** Every mark the field holds, drawn or not: `field` is what is drawn, and a record `show` hides is still a member. */
  members?: ReadonlySet<string>;
  arrangeToken?: number;
  room: Room;
  /** Draw the hidden part of a line across a mark it does not join (`PassThrough`). The records only (O12). */
  passThrough?: boolean;
  /** The field this canvas mounts with is a remembered one (O8.8), so the remembered camera is the viewpoint rather than a first placement's framing. */
  standing?: boolean;
  handleName: string;
  /** Every connection named at rest: the "names" toggle (O12). */
  namedAtRest?: boolean;
  /** What is near the mark one looks at brightens a little too. */
  glow?: boolean;
  fit?: boolean;
  cameraRoom?: string;
  presentation: SourcePresentation;
  /** Each mark's name by element id (O17); a mark not named here is called by its key. */
  labels?: ReadonlyMap<string, string>;
  /** The mark or line the Reader is open on, by element id. */
  selected: string | null;
  reveal: { id: string; token: number } | null;
  insets: CameraInsets;
  onSelect: (elementId: string | null) => void;
  onPositions: (positions: Map<string, Point>, droppedId?: string) => void;
  onRemove: (elementId: string) => void;
}) {
  const labels = useMemo(
    () => new Map(field.records.map((record) => [record.elementId, names?.get(record.elementId) ?? sourceKeyLabel(record.table, record.key)])),
    [field.records, names],
  );
  const references = useMemo(() => new Map(field.references.map((reference) => [reference.elementId, reference])), [field.references]);
  const lines = useMemo(() => new Map(field.references.map((reference) => [reference.elementId, [reference.child, reference.parent] as const])), [field.references]);
  const draw = useCallback((looking: Looking) => sourceScene(field, { ...looking, names: labels, presentation,
    attention: sourceAttention(field, looking.hovered, looking.selected, namedAtRest, glow) }), [field, labels, presentation, namedAtRest, glow]);
  const markTitle = (id: string) => {
    const name = labels.get(id) ?? "";
    return markNameCut(name) ? name.replace("\n", " · ") : "";
  };
  const lineTitle = (id: string) => {
    const reference = references.get(id);
    return reference ? sourceConnectionName(reference, (mark) => labels.get(mark) ?? mark) : "";
  };
  return <CanvasStage className="source-field__stage" positions={field.positions} depth={field.depth} lines={lines} draw={draw} members={members} arrangeToken={arrangeToken}
    room={room} passThrough={passThrough ? sourceCarrierReference : undefined} standing={standing} handleName={handleName} fit={fit} cameraRoom={cameraRoom}
    selected={selected} reveal={reveal} insets={insets} markTitle={markTitle} lineTitle={lineTitle} onSelect={onSelect} onPositions={onPositions} onRemove={onRemove} />;
}

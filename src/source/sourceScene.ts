/**
 * The Source canvas as a scene: records (or, in the schema view, tables) as
 * marks, and the references between them as lines with names. Which record is
 * where, what is selected and what is near it come in; a scene comes out.
 * Nothing here knows how it is drawn.
 */
import { hopsFromGraph, namesFromAttention } from '../canvas/hops';
import type { LineEnd } from '../canvas/lineNames';
import { lineNameStation } from '../canvas/lineNames';
import { groupParallel, parallelLabelPlan } from '../canvas/parallelLabels';
import { lightMark, sceneCount, sceneLineName, sceneMark, sceneStroke, type Matter, type Scene, type SceneLine } from '../canvas/scene';
import { bondStation, type StationMemory, type StationSubjects } from '../canvas/stations';
import { lineNameWidth } from '../canvas/text';
import type { Point } from '../canvas/fieldPlacement';
import { linePattern, markLook, type MarkMeaning } from '../design/language';
import { lift, NAMING_HOPS } from '../design/light';
import type { PlacedReference, SourceField } from './sourceField';
import type { SourcePresentation } from './sourcePresentation';

const ends = (ref: PlacedReference) => ({ from: ref.child, to: ref.parent });
export const sourceSummaryId = (ref: PlacedReference) => `source-summary:${ref.elementId}`;
const CARRIER = 'source-carrier:';
export const sourceCarrierId = (ref: PlacedReference) => `${CARRIER}${ref.elementId}`;
/** The reference a stroke is drawn for: the first of its pair. */
export const sourceCarrierReference = (stroke: string) => stroke.slice(CARRIER.length);
/** A declaration the reader could not verify (the schema view draws every
 * recorded declaration, O8.12): named as such, never drawn as if it held. */
export const unverifiedDeclaration = (ref: PlacedReference) => ref.observation.declaration.validation.status !== 'verified_declaration';
const DECLARATION_MARK: Record<string, string> = { invalid: 'invalid', unsupported: 'unchecked' };
const samePair = (a: PlacedReference, b: PlacedReference) =>
  a.child === b.child && a.parent === b.parent || a.child === b.parent && a.parent === b.child;

/** `namedAtRest`: every connection keeps its name, World's "names" toggle (O12). */
export function sourceAttention(field: SourceField, hovered: string | null, selected: string | null, namedAtRest = false) {
  const adjacency = new Map<string, Set<string>>(field.records.map((r) => [r.elementId, new Set<string>()]));
  const link = (a: string, b: string) => {
    if (a === b) return;
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b); adjacency.get(b)!.add(a);
  };
  for (const ref of field.references) {
    link(ref.child, ref.parent); link(ref.elementId, ref.child); link(ref.elementId, ref.parent);
  }
  const active = hovered ?? selected;
  const hops = active ? hopsFromGraph(adjacency, active) : null;
  const named = namesFromAttention([hovered, selected], (id) => id === active ? hops : hopsFromGraph(adjacency, id), NAMING_HOPS);
  for (const id of [hovered, selected]) {
    const origin = field.references.find((r) => r.elementId === id);
    if (origin) for (const sibling of field.references) if (samePair(origin, sibling)) named?.add(sibling.elementId);
  }
  const atRest = namedAtRest ? new Set([...(named ?? []), ...field.references.map((ref) => ref.elementId)]) : named;
  return { named: atRest, incident: hops ? (id: string) => lift(hops.get(id) ?? null) : null };
}
/** How a line's name was placed, so a drag can place it again without a new scene. */
export type NamePose = {
  from: string; to: string; near: LineEnd;
  /** The name it belongs to: itself, or for a count the first name it stands for. */
  owner: string; count: boolean;
  offset: Point; along: number; half: number;
};

export function sourceScene(field: SourceField, options: {
  /** What a mark stands for here. */
  marks: MarkMeaning;
  /** Where marks are now: a drag in flight is ahead of the field. */
  positions: ReadonlyMap<string, Point>;
  names: ReadonlyMap<string, string>;
  matter: Matter;
  selected: string | null;
  subjects: StationSubjects;
  memory: StationMemory;
  attention: ReturnType<typeof sourceAttention>;
  presentation: SourcePresentation;
  /** The count a person opened, if any. */
  opened: string | null;
}): { scene: Scene; poses: Map<string, NamePose>; named: Set<string> } {
  const { matter, selected, subjects, memory, attention, presentation, opened } = options;
  const named = new Set(attention.named);
  const at = (id: string) => options.positions.get(id) ?? field.positions.get(id) ?? { x: 0, y: 0 };
  const marks = field.records.map((record) => {
    const id = record.elementId;
    const mark = sceneMark(id, at(id), options.names.get(id) ?? record.table, markLook(options.marks, id === selected), matter);
    if (attention.incident) lightMark(mark, attention.incident(id));
    return mark;
  });
  const lines: SceneLine[] = [], poses = new Map<string, NamePose>();
  for (const group of groupParallel(field.references, ends).values()) {
    const texts = (ref: PlacedReference) => {
      const fk = ref.observation.declaration;
      const named = fk.pairs.length ? fk.pairs.map((pair) => pair.child_column ?? '?').join(' + ') : fk.recorded_pairs.map((pair) => pair.from).join(' + ');
      const columns = unverifiedDeclaration(ref) ? `${named} · ${DECLARATION_MARK[fk.validation.status] ?? fk.validation.status}` : named;
      const declaration = `${columns} → ${fk.parent_table}.${fk.pairs.map((pair) => pair.parent_column ?? '?').join(' + ')}`;
      return { shown: presentation.direction === 'selected' && ref.elementId === selected ? declaration : columns,
        reserved: presentation.direction === 'selected' ? declaration : columns };
    };
    const plan = parallelLabelPlan(group, {
      id: (ref) => ref.elementId, ends, order: (ref) => `${texts(ref).reserved}\u0000${ref.elementId}`,
      summaryId: sourceSummaryId, countLabel: (count) => {
        const unverified = group.filter(unverifiedDeclaration).length;
        return unverified ? `${count} references · ${unverified} unverified` : `${count} references`;
      },
      named: (id) => attention.named?.has(id) ?? false,
      selected, selectedEndpoint: field.positions.has(selected ?? '') ? selected : null,
      hovered: subjects.hovered, opened,
    });
    const first = plan.first, from = first.child, to = first.parent;
    // One physical orientation/station per pair, including opposing FK evidence.
    // Direction remains in each observation's Source data and Reader, not the wire.
    const near = bondStation(ends(first), subjects, memory, first.elementId, (id) => {
      const sibling = field.references.find((ref) => ref.elementId === id || sourceSummaryId(ref) === id);
      return sibling ? ends(sibling) : null;
    }, 'from');
    const half = Math.max(...group.map((ref) => lineNameWidth(texts(ref).reserved) / 2));
    // One line per pair: unverified only when nothing it carries is a verified declaration.
    const meaning = group.every(unverifiedDeclaration) ? 'unverified reference' : 'reference';
    lines.push(sceneStroke(sourceCarrierId(first), from, to, linePattern(meaning), matter));
    for (const ref of plan.group) {
      const id = ref.elementId;
      memory.set(id, near);
      const offset = plan.stacks.get(id)!;
      const station = lineNameStation(at(from), at(to), near, offset, { half });
      poses.set(id, { from, to, near, offset, along: station.along, half, owner: id, count: false });
      const isNamed = plan.names.get(id) ?? false;
      if (isNamed) named.add(id); else named.delete(id);
      lines.push(sceneLineName(id, from, to, matter, { text: texts(ref).shown, shown: isNamed, station }));
    }
    if (plan.summary) {
      const { id, label, shown, interactive, stack } = plan.summary, countHalf = lineNameWidth(label) / 2;
      const station = lineNameStation(at(from), at(to), near, stack, { half: countHalf });
      poses.set(id, { from, to, near, offset: stack, along: station.along, half: countHalf, owner: first.elementId, count: true });
      if (shown) named.add(id);
      lines.push(sceneCount(id, from, to, matter, { text: label, shown, pressable: interactive, station }));
    }
  }
  return { scene: { marks, lines }, poses, named };
}

/** Where the names of a moved mark's lines stand now. */
export function movedNames(moved: string, positions: ReadonlyMap<string, Point>, poses: ReadonlyMap<string, NamePose>) {
  return [...poses].flatMap(([id, pose]) => {
    if (pose.from !== moved && pose.to !== moved) return [];
    const from = positions.get(pose.from), to = positions.get(pose.to);
    return from && to ? [{ id, station: lineNameStation(from, to, pose.near, pose.offset, { half: pose.half, station: pose.along }) }] : [];
  });
}

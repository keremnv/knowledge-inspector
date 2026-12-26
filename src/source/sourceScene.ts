/**
 * The Source canvas as a scene: records (or, in the schema view, tables) as
 * marks, and the references between them as lines with names. Which record is
 * where, what is selected and what is near it come in; a scene comes out.
 * Nothing here knows how it is drawn, and how lines carry their names is every
 * canvas's (`canvas/namedLines.ts`).
 */
import { attentionOver, namedLines, type NamedLine, type NamePose } from '../canvas/namedLines';
import { groupParallel } from '../canvas/parallelLabels';
import { lightMark, rimOf, sceneMark, type Matter, type Scene, type SceneLine } from '../canvas/scene';
import type { StationMemory, StationSubjects } from '../canvas/stations';
import type { Point } from '../canvas/fieldPlacement';
import { lineLookToday, markLookToday } from '../design/language';
import { LINE } from '../design/sizes';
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
/** `namedAtRest`: every connection keeps its name, World's "names" toggle (O12). `glow`: what is near brightens a little too. */
export const sourceAttention = (field: SourceField, hovered: string | null, selected: string | null, namedAtRest = false, glow = false) =>
  attentionOver(field.records.map((record) => record.elementId), field.references.map((ref) => ({ id: ref.elementId, ...ends(ref) })), hovered, selected, namedAtRest, glow);

export function sourceScene(field: SourceField, options: {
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
    const mark = sceneMark(id, at(id), options.names.get(id) ?? record.table, markLookToday(id === selected), matter);
    if (attention.incident) lightMark(mark, attention.incident(id));
    return mark;
  });
  const bodies = new Map(marks.map((mark) => [mark.id, { at: at(mark.id), rim: rimOf(mark) }]));
  const lines: SceneLine[] = [], poses = new Map<string, NamePose>();
  for (const group of groupParallel(field.references, ends).values()) {
    const line = (ref: PlacedReference): NamedLine => {
      const fk = ref.observation.declaration;
      const said = fk.pairs.length ? fk.pairs.map((pair) => pair.child_column ?? '?').join(' + ') : fk.recorded_pairs.map((pair) => pair.from).join(' + ');
      const columns = unverifiedDeclaration(ref) ? `${said} · ${DECLARATION_MARK[fk.validation.status] ?? fk.validation.status}` : said;
      const declaration = `${columns} → ${fk.parent_table}.${fk.pairs.map((pair) => pair.parent_column ?? '?').join(' + ')}`;
      return { id: ref.elementId, ...ends(ref), isData: true, text: presentation.direction === 'selected' && ref.elementId === selected ? declaration : columns,
        reserved: presentation.direction === 'selected' ? declaration : columns };
    };
    const refs = new Map(group.map((ref) => [ref.elementId, ref])), unverified = group.filter(unverifiedDeclaration).length;
    const all = group.map(line);
    lines.push(...namedLines(all, {
      at, matter, attention, selected, selectedIsMark: field.positions.has(selected ?? ''), subjects, memory, opened, poses, named, rest: 'from', bodies,
      // One line per pair: unverified only when nothing it carries is a verified declaration.
      look: lineLookToday(unverified === group.length ? 'unverified reference' : 'reference'), strength: LINE.strength,
      strokeId: (first) => sourceCarrierId(refs.get(first.id)!), summaryId: (first) => sourceSummaryId(refs.get(first.id)!),
      countLabel: (count) => unverified ? `${count} references · ${unverified} unverified` : `${count} references`,
    }));
  }
  return { scene: { marks, lines }, poses, named };
}

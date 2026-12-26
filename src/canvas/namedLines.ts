/**
 * Lines that carry names: which are named and lit, where each name stands, and
 * how several between the same two marks share one stroke. Every canvas draws
 * its lines through this, so no two can come to behave differently. Which mark
 * is where, and what the words are, come in; scene lines come out.
 */
import type { LineLook } from "../design/language";
import { LINE_NAME } from "../design/sizes";
import { lift, NAMING_HOPS } from "../design/light";
import type { Point } from "./fieldPlacement";
import { hopsFromGraph, namesFromAttention } from "./hops";
import { beadNameStation, lineNameStation, NAME_STEP, type LineEnd, type LineNameStation, type Rim } from "./lineNames";
import { parallelLabelPlan } from "./parallelLabels";
import { sceneCount, sceneLineName, sceneStroke, type Matter, type SceneLine } from "./scene";
import { clearPast, type Body, type RestingPlace } from "./clearNames";
import { bondStation, type StationMemory, type StationSubjects } from "./stations";
import { lineNameWidth } from "./text";

/** One line a person can look at and select, by the id its name has on the canvas. */
export type NamedLine = {
  id: string; from: string; to: string;
  /** What it says now, and the longest it may say: room is kept for that. */
  text: string; reserved?: string;
  /** Whether it is columns, and so in mono. */
  isData?: boolean;
};

type Ends = { from: string; to: string };
const samePair = (a: Ends, b: Ends) => a.from === b.from && a.to === b.to || a.from === b.to && a.to === b.from;

export type Attention = { named: ReadonlySet<string> | null; incident: ((id: string) => number) | null };

/**
 * What is near what a person looks at. A line is a thing to look at too, one
 * step from each of its marks. `atRest`: every line keeps its name, looked at
 * or not. `glow`: light runs on along the lines to what is near; without it only
 * the one thing looked at is lit. Names do not depend on it.
 */
export function attentionOver(marks: Iterable<string>, lines: readonly (Ends & { id: string })[], hovered: string | null, selected: string | null, atRest: boolean, glow: boolean): Attention {
  const adjacency = new Map<string, Set<string>>([...marks].map((id) => [id, new Set<string>()]));
  const link = (a: string, b: string) => {
    if (a === b) return;
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b); adjacency.get(b)!.add(a);
  };
  for (const { id, from, to } of lines) { link(from, to); link(id, from); link(id, to); }
  const active = hovered ?? selected;
  const hops = active ? hopsFromGraph(adjacency, active) : null;
  const named = namesFromAttention([hovered, selected], (id) => id === active ? hops : hopsFromGraph(adjacency, id), NAMING_HOPS);
  for (const id of [hovered, selected]) {
    const origin = lines.find((line) => line.id === id);
    if (origin) for (const sibling of lines) if (samePair(origin, sibling)) named?.add(sibling.id);
  }
  return { named: atRest ? new Set([...(named ?? []), ...lines.map((line) => line.id)]) : named, incident: hops ? (id) => lift(glow || id === active ? hops.get(id) ?? null : null) : null };
}

/** How a line's name was placed, so a drag can place it again without a new scene. */
export type NamePose = {
  from: string; to: string;
  /** The end it measures from. Without one it stands at `share`, or in the middle. */
  near: LineEnd | undefined;
  share?: number;
  /** How far from that end, when its usual place there is on another mark. */
  past?: number;
  /** The name it belongs to: itself, or for a count the first name it stands for. */
  owner: string; count: boolean;
  offset: Point; half: number;
  fromRim?: Rim; toRim?: Rim;
  /** Beside the bead of an item folded onto the line. */
  bead?: boolean;
};

export function poseStation({ near, share, past, offset, half, fromRim, toRim, bead }: NamePose, from: Point, to: Point): LineNameStation {
  return bead ? beadNameStation(from, to, half) : lineNameStation(from, to, near, offset, { half, fromRim, toRim, rest: share, past });
}

/** Where the names of a moved mark's lines stand now. */
export function movedNames(moved: string, positions: ReadonlyMap<string, Point>, poses: ReadonlyMap<string, NamePose>) {
  return [...poses].flatMap(([id, pose]) => {
    if (pose.from !== moved && pose.to !== moved) return [];
    const from = positions.get(pose.from), to = positions.get(pose.to);
    return from && to ? [{ id, station: poseStation(pose, from, to) }] : [];
  });
}

export type NamedLinesOptions = {
  at: (mark: string) => Point;
  /** The rim of a mark that is not the usual disc. */
  rim?: (mark: string) => Rim | undefined;
  matter: Matter;
  look: LineLook;
  strength?: number;
  /** Beside the straight way between its marks, when other lines join the same two. */
  aside?: number;
  strokeId: (first: NamedLine) => string;
  summaryId: (first: NamedLine) => string;
  countLabel: (count: number) => string;
  attention: Attention;
  /** On the canvas now, by element id: a mark's or a line's. */
  selected: string | null;
  selectedIsMark: boolean;
  subjects: StationSubjects;
  memory: StationMemory;
  /** The count a person opened, if any. */
  opened: string | null;
  /** Where a name nobody has looked at yet stands. Afterwards it stays where it last was, so it never moves off as the pointer comes to it. */
  rest: LineEnd | "middle";
  /** Where on the line that is, when the middle is on a mark or on another name. */
  place?: RestingPlace;
  /** Every mark on the canvas: a name that comes to one keeps clear of the others. */
  bodies: ReadonlyMap<string, Body>;
  poses: Map<string, NamePose>;
  named: Set<string>;
};

/** The one stroke between two marks and the names it carries: one by one, or as a count until someone looks. */
export function namedLines(group: readonly NamedLine[], options: NamedLinesOptions): SceneLine[] {
  const { at, matter, selected, subjects, memory, poses, named, attention, aside } = options, lines: SceneLine[] = [];
  const reserved = (line: NamedLine) => line.reserved ?? line.text;
  const plan = parallelLabelPlan(group, {
    id: (line) => line.id, ends: (line) => line, order: (line) => `${reserved(line)}\u0000${line.id}`,
    summaryId: options.summaryId, countLabel: options.countLabel,
    named: (id) => attention.named?.has(id) ?? false,
    selected, selectedEndpoint: options.selectedIsMark ? selected : null, hovered: subjects.hovered, opened: options.opened,
  });
  const { first } = plan, { from, to } = first;
  // One physical orientation and station for the pair, also when what it stands for goes both ways.
  const siblings = new Map(group.flatMap((line) => [[line.id, line], [options.summaryId(line), line]] as const));
  const near = bondStation(first, subjects, memory, first.id, (id) => siblings.get(id) ?? null, options.rest === "middle" ? null : options.rest) ?? undefined;
  const rims = { ...(options.rim?.(from) ? { fromRim: options.rim(from) } : {}), ...(options.rim?.(to) ? { toRim: options.rim(to) } : {}) };
  const half = Math.max(...group.map((line) => lineNameWidth(reserved(line), line.isData) / 2));
  const beside = aside ? { aside } : {}, share = near ? undefined : options.place?.share;
  // Without a clear place, it is left out until someone looks at it or at what it joins.
  const looked = (id: string | null) => id !== null && (id === from || id === to || siblings.has(id));
  const room = near !== undefined || options.place?.clear !== false || looked(selected) || looked(subjects.hovered) || looked(options.opened);
  lines.push({ ...sceneStroke(options.strokeId(first), from, to, options.look, matter, null, options.strength), ...beside });
  const rows = Math.min(group.length, LINE_NAME.stackMax) + (group.length > LINE_NAME.stackMax ? 1 : 0);
  const past = near && clearPast({ from, to, aside: aside ?? 0 }, near, half, (rows * NAME_STEP - LINE_NAME.stackGap) / 2, options.bodies);
  const pose = (offset: Point, half: number, owner: string, count: boolean) => {
    const pose: NamePose = { from, to, near, share, past, offset, half, owner, count, ...rims };
    return { pose, station: poseStation(pose, at(from), at(to)) };
  };
  for (const line of plan.group) {
    if (near) memory.set(line.id, near);
    const placed = pose(plan.stacks.get(line.id)!, half, line.id, false), shown = room && (plan.names.get(line.id) ?? false);
    poses.set(line.id, placed.pose);
    if (shown) named.add(line.id); else named.delete(line.id);
    lines.push({ ...sceneLineName(line.id, from, to, matter, { text: line.text, isData: line.isData, shown, station: placed.station }), ...beside });
  }
  if (plan.summary) {
    const { id, label, stack } = plan.summary, shown = room && plan.summary.shown, interactive = room && plan.summary.interactive, placed = pose(stack, lineNameWidth(label) / 2, first.id, true);
    poses.set(id, placed.pose);
    if (shown) named.add(id);
    lines.push({ ...sceneCount(id, from, to, matter, { text: label, shown, pressable: interactive, station: placed.station }), ...beside });
  }
  return lines;
}

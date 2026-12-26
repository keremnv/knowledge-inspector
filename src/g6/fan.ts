/**
 * The fan, held in the renderer. `canvas/fan.ts` decides where a selected
 * mark's names stand; this opens and closes them there, on the motion spine,
 * and writes each frame straight into the drawn lines.
 */
import type { Graph } from "@antv/g6";
import { planFan, type FanField, type FanWaypoint } from "../canvas/fan";
import { ROUND_RIM } from "../canvas/lineNames";
import { scaleMotionPlan, type MotionPlan, type MotionPlans } from "../design/motion";
import { LINE_NAME } from "../design/sizes";
import { updateFilamentFans, type FilamentFanPatch } from "./line";
import { SQUARE_NODE } from "./mark";

/**
 * How much faster than the spine the fan runs, as a speed.
 *
 * The strokes answer a hold directly, so at spine pace (210ms out, 142ms
 * back) they lag the pointer; at 1.5× they land in ~140ms out and ~95ms
 * back. A speed, not a duration, so slowing the spine slows the fan with it.
 */
const SPREAD_PACE = 1.5;

/** The field as the renderer holds it: ids it does not hold answer nothing rather than throw. */
function fanField(graph: Graph): FanField {
  const field: FanField = {
    bodies: () => new Map(graph.getNodeData().flatMap(({ id }) => { const at = field.at(String(id)); return at ? [[String(id), { at, rim: field.rim(String(id)) }]] : []; })),
    at: (id) => {
      try {
        const at = graph.getElementPosition(id);
        return at && Number.isFinite(at[0]) && Number.isFinite(at[1]) ? { x: at[0], y: at[1] } : null;
      } catch {
        return null;
      }
    },
    rim: (id) => {
      try {
        const node = graph.getNodeData(id), { bodyWidth, bodyHeight } = (node?.style ?? {}) as { bodyWidth?: number; bodyHeight?: number };
        return node?.type === SQUARE_NODE ? { shape: "box", halfWidth: Number(bodyWidth) / 2, halfHeight: Number(bodyHeight) / 2 } : ROUND_RIM;
      } catch {
        return ROUND_RIM;
      }
    },
    lines: (held) => {
      // A selection routinely names a mark the canvas has not drawn yet: the
      // Reader opens on it while the frame carrying it is still queued.
      if (!graph.hasNode(held)) return [];
      return graph.getRelatedEdgesData(held).map((edge) => {
        const fromHeld = String(edge.source) === held;
        const { labelText, labelBackgroundWidth, bondAlong } = (edge.style ?? {}) as { labelText?: unknown; labelBackgroundWidth?: unknown; bondAlong?: unknown };
        return {
          id: String(edge.id),
          fromHeld,
          other: String(fromHeld ? edge.target : edge.source),
          width: typeof labelText === "string" && labelText ? Number(labelBackgroundWidth) : 0,
          along: typeof bondAlong === "number" && Number.isFinite(bondAlong) ? bondAlong : LINE_NAME.along,
        };
      });
    },
  };
  return field;
}

export type Fan = {
  /** State what is held. `null` puts every stroke back on its chord. */
  commit: (heldId: string | null) => void;
  /**
   * A pointer owns the field: retract the fan until it lets go.
   *
   * Retract, not drop — this is the spread run backwards, and it is on the
   * pointer's time rather than instant. See `relax`.
   */
  suspend: () => void;
  dispose: () => void;
};

export function createFan(options: {
  graph: Graph;
  motion: () => MotionPlans;
  reduced: () => boolean;
  /** Called after every write, which moves names and tells G6 nothing. */
  moved: () => void;
}): Fan {
  const { graph } = options;
  const field = fanField(graph);
  let frame = 0;
  const amounts = new Map<string, number>();
  const anims = new Map<
    string,
    { from: number; to: number; started: number; plan: MotionPlan }
  >();
  const standing = new Set<string>();
  const targets = new Map<string, FanWaypoint>();

  const apply = () => {
    if (graph.destroyed) return;
    const ids = new Set([
      ...amounts.keys(),
      ...anims.keys(),
      ...standing,
      ...targets.keys(),
    ]);
    if (!ids.size) return;
    const patches: FilamentFanPatch[] = [];
    for (const id of ids) {
      const amount = amounts.get(id) ?? 0;
      const target = targets.get(id);
      // Forgotten only once nothing is still flying it home. A collapse
      // passes under this threshold a frame or two before it lands; dropping
      // the stroke there left its last frame unpainted, so it kept the bend
      // that frame stated — past the renderer's own cut-off at 0.01 when the
      // frame fell between the two.
      if (amount < 0.02 && !standing.has(id) && !anims.has(id)) {
        amounts.delete(id);
        targets.delete(id);
      }
      patches.push({
        id,
        amount,
        angle: target?.angle ?? 0,
        along: target?.along ?? 0,
        fromSource: target?.fromSource ?? true,
      });
    }
    updateFilamentFans(graph, patches);
    options.moved();
  };

  const forget = () => {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    anims.clear();
    standing.clear();
    amounts.clear();
    targets.clear();
  };

  /**
   * Letting go of the fan, on the same two curves that opened it.
   *
   * `suspend` used to be instant, and that was defensible while it
   * fired on `dragstart`, where the fan's job was to be gone before the mark
   * started moving. It fires on *hold* now, so the collapse is something a
   * person watches, and an instant collapse against an eased spread reads as
   * two different mechanisms rather than one gesture reversed.
   *
   * `commit(null)` already is the animated collapse: nothing is held, so every
   * standing stroke is aimed at zero, and `aim` picks `absorb` for a value
   * falling — the time reverse of the `emit` that opened it, which is what
   * `design/motion.ts` means by the pair. The geometry stays in `targets`
   * while the amounts run down, so the strokes retract along the arcs they
   * fanned out on instead of cutting to their chords.
   */
  const relax = () => commit(null);

  const tick = (now: number) => {
    frame = 0;
    let running = false;
    for (const [id, anim] of anims) {
      const value =
        anim.from + (anim.to - anim.from) * anim.plan.sample(now - anim.started);
      if (now - anim.started >= anim.plan.durationMs) {
        amounts.set(id, anim.to);
        anims.delete(id);
        if (anim.to < 0.02) amounts.delete(id);
      } else {
        amounts.set(id, value);
        running = true;
      }
    }
    apply();
    if (running && !graph.destroyed) frame = requestAnimationFrame(tick);
  };

  const aim = (id: string, to: number) => {
    const from = amounts.get(id) ?? 0;
    if (Math.abs(from - to) < 0.02 && !anims.has(id)) {
      amounts.set(id, to);
      if (to < 0.02) amounts.delete(id);
      return;
    }
    if (options.reduced()) {
      anims.delete(id);
      if (to < 0.02) amounts.delete(id);
      else amounts.set(id, to);
      return;
    }
    // A stroke already flying at this destination keeps its clock. Re-aiming
    // it restarts the easing mid-flight, and the fresh curve's opening
    // velocity lands as a kick — which is what a commit landing on top of an
    // unfinished reopen looked like. Only a changed destination re-aims.
    if (anims.get(id)?.to === to) return;
    const plans = options.motion();
    anims.set(id, {
      from,
      to,
      started: performance.now(),
      // A stroke opening out is matter leaving its rest and returning to it,
      // so it takes the same two curves everything else on this canvas does —
      // and slowing the spine slows this with it. Run half again as
      // fast as the spine: the fan answers a hold directly, and at spine pace
      // it lags the pointer. Both directions scale together, so the close
      // stays the time reverse of the open.
      plan: scaleMotionPlan(
        to > from ? plans.emit : plans.absorb,
        SPREAD_PACE,
      ),
    });
  };

  const commit = (heldId: string | null) => {
    if (graph.destroyed) return;
    const next = heldId ? planFan(heldId, field) : new Map<string, FanWaypoint>();
    standing.clear();
    for (const [id, waypoint] of next) {
      standing.add(id);
      targets.set(id, waypoint);
      aim(id, 1);
    }
    for (const id of [...targets.keys()]) {
      if (!next.has(id)) aim(id, 0);
    }
    apply();
    if (options.reduced()) return;
    if (!frame && anims.size) frame = requestAnimationFrame(tick);
  };

  return { commit, suspend: relax, dispose: forget };
}

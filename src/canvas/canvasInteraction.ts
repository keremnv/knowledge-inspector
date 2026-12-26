/**
 * Pointer contact on canvas matter, expressed independently of G6.
 *
 * Selection is deliberately absent. G6 emits click only after a successful
 * press/release, and the World page owns that committed observer state. This
 * machine owns the physical episode before it: load, manipulation and the
 * release back to equilibrium.
 */

export type ContactState =
  | { phase: "idle" }
  | { phase: "pressed"; id: string }
  | { phase: "dragging"; id: string }
  | { phase: "releasing"; id: string };

export type ContactEvent =
  | { type: "press"; id: string }
  | { type: "drag"; id: string }
  | { type: "release" }
  | { type: "settled"; id: string };

export const IDLE_CONTACT: ContactState = Object.freeze({ phase: "idle" });

export function transitionContact(
  state: ContactState,
  event: ContactEvent,
): ContactState {
  // One observer contact owns the load episode. A second pointer cannot move
  // the load to another body and strand the first one in compression.
  if (event.type === "press") {
    return state.phase === "idle"
      ? { phase: "pressed", id: event.id }
      : state;
  }

  if (event.type === "drag") {
    return state.phase === "pressed" && state.id === event.id
      ? { phase: "dragging", id: event.id }
      : state;
  }

  if (event.type === "release") {
    return state.phase === "pressed" || state.phase === "dragging"
      ? { phase: "releasing", id: state.id }
      : state;
  }

  return state.phase === "releasing" && state.id === event.id
    ? IDLE_CONTACT
    : state;
}

/** Whether a mark is in hand, so what is lit and where names stand hold still. */
export function contactOwnsPointer(phase: ContactState["phase"]) {
  return phase === "pressed" || phase === "dragging";
}

/**
 * Which contact phases hold the lane, and why `releasing` is not one of them.
 *
 * A pointer that is down owns the field: `pressed` and `dragging` are both
 * cases where the person is still authoring, and a global redraw underneath
 * them would answer a question they have not finished asking.
 *
 * `releasing` is the opposite. The pointer is already up, the click has
 * already committed, and what is still running is one body relaxing a load
 * on its own two shapes — a transform G6 leaves alone across `setData`, so
 * nothing about a redraw disturbs it. Holding the lane through it made the
 * observer's aperture wait out the body's viscoelastic return, which are two
 * different causes with no reason to be serialized: the person acted once
 * and should see one answer, not the slower of two.
 */
export function contactHoldsLane(phase: ContactState["phase"]) {
  return phase === "pressed" || phase === "dragging";
}

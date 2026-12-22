/** A mark, small, for a line of words: the same shape and body as on the canvas (`design/language.ts`). */
import type { MarkLook } from "../design/language";

const SIZE = 11, EDGE = 1.25;

export function Sign({ look }: { look: MarkLook }) {
  const inset = look.body === "solid" ? 0.5 : 0.5 + EDGE / 2, side = SIZE - 2 * inset;
  const round = look.shape === "square" ? 4 * (side - 1) : Math.PI * side;
  // Six dashes whatever the shape: at this size a canvas dash would be most of a side.
  const dash = look.edge ? `${round / 12} ${round / 12}` : undefined;
  const paint = look.body === "solid" ? { fill: "currentColor" } : { fill: "none", stroke: "currentColor", strokeWidth: EDGE, strokeDasharray: dash };
  return <svg className="ui-sign" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
    {look.shape === "square"
      // The same area as the disc, as on the canvas.
      ? <rect x={inset + 0.5} y={inset + 0.5} width={side - 1} height={side - 1} {...paint} />
      : <circle cx={SIZE / 2} cy={SIZE / 2} r={side / 2} {...paint} />}
  </svg>;
}

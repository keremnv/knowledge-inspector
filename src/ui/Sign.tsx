/** A mark, small, for a line of words: the same shape, body and face as on the canvas (`design/language.ts`). */
import type { MarkLook, SquareFace } from "../design/language";

const SIZE = 11, EDGE = 1.25;

/** Where the lines inside a square stand, across the top or down the left, on an 11 px sign. No words fit. */
const LINES: Record<SquareFace, { across: number[]; down: number[] }> = {
  plain: { across: [], down: [] }, listed: { across: [4], down: [] }, ruled: { across: [4, 7], down: [] }, "key column": { across: [], down: [4] },
};

export function Sign({ look }: { look: MarkLook }) {
  const solid = look.body === "solid", { across, down } = LINES[look.face];
  // The same area as the disc, as on the canvas.
  const from = look.shape === "square" ? 1 : 0.5, side = SIZE - 2 * from;
  const inset = from + (solid ? 0 : EDGE / 2), inner = SIZE - 2 * inset;
  // Fewer than on the canvas, or they would run together: a gap as wide as a dot. A square has one on each corner.
  const round = look.shape === "square" ? 4 * inner : Math.PI * inner, dots = look.shape === "square" ? 12 : 11;
  const paint = solid ? { fill: "currentColor" }
    : { fill: "none", stroke: "currentColor", strokeWidth: EDGE, ...(look.edge ? { strokeLinecap: "round" as const, strokeDasharray: `0 ${round / dots}` } : {}) };
  // A line inside a solid mark is a gap in it, so it shows on any ground.
  const parts = (cuts: number[]) => [from, ...cuts].map((start, i) => {
    const begin = i ? start + 1 : start;
    return { begin, length: (cuts[i] ?? from + side) - begin };
  });
  return <svg className="ui-sign" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
    {look.shape === "round" ? <><circle cx={SIZE / 2} cy={SIZE / 2} r={inner / 2} {...paint} />
      {look.double && <circle cx={SIZE / 2} cy={SIZE / 2} r={inner / 2 - EDGE * 1.7} fill="none" stroke="currentColor" strokeWidth={EDGE / 2} />}</>
      : solid ? parts(across).flatMap((row) => parts(down).map((column) =>
        <rect key={`${row.begin}:${column.begin}`} x={column.begin} y={row.begin} width={column.length} height={row.length} {...paint} />))
        : <>
          <rect x={inset} y={inset} width={inner} height={inner} {...paint} />
          {across.map((y) => <rect key={y} x={from} y={y} width={side} height={1} fill="currentColor" />)}
          {down.map((x) => <rect key={x} x={x} y={from} width={1} height={side} fill="currentColor" />)}
        </>}
  </svg>;
}

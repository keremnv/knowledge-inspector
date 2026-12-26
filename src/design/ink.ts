/**
 * Ink at a strength over a ground, as one opaque colour.
 *
 * What the eye sees where `ink` at `strength` lies on `ground` alone. Drawn
 * opaque, it looks the same over open field and adds nothing where two of
 * them overlap. Non-hex colours are returned unmixed.
 */
export function premixedInk(ink: string, canvas: string, albedo: number): string {
  const channels = (hex: string): [number, number, number] | null => {
    const match = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!match) return null;
    const v = match[1];
    return [
      parseInt(v.slice(0, 2), 16),
      parseInt(v.slice(2, 4), 16),
      parseInt(v.slice(4, 6), 16),
    ];
  };
  const top = channels(ink);
  const ground = channels(canvas);
  if (!top || !ground) return ink;
  const mixed = top.map((c, i) =>
    Math.round(c * albedo + ground[i] * (1 - albedo)),
  );
  const hex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");
  return `#${hex(mixed[0])}${hex(mixed[1])}${hex(mixed[2])}`;
}

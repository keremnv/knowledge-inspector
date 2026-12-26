/**
 * What stands in the data or in a file, in the mono; everything else is in
 * Jost (owner, 2026-12-25 and 26: "mono is closer to data, jost is closer to
 * abstraction, and everything else").
 *
 * In mono: the name of a table or a column, a value, a key, an expression, an
 * address, a type a database gives a column, and how many rows or things were
 * counted, or "not connected" where that count would stand.
 *
 * In Jost: concepts, links, properties and what types they have, the name of a
 * thing (which names a mark, whatever it was read from), titles, controls, and
 * what KI says in its own words, with any number in it.
 *
 * On the canvas the same rule is in `canvas/squareFace.ts` (tables),
 * `design/sizes.ts` (the words under a name) and `ontology/drawing.ts` (joins).
 */
import type { ReactNode } from "react";

export const Data = ({ children }: { children: ReactNode }) => <span className="ui-data">{children}</span>;

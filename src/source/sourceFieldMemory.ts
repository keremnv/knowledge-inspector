/**
 * The Source canvas, remembered on refresh: in this tab, for one
 * identical capture (owner decisions O8.8, O20, O21).
 * A tab's storage may survive browser session restoration. A new application
 * launch has a fresh namespace, so it never reopens this exploration. This
 * is ephemeral display state, not a saved project or secure deletion.
 *
 * Keyed by the source namespace and the capture's SHA-256, so a different
 * capture never sees another's canvas. What is kept is the arrangement and how
 * to find each record again (its handle, and its table and key for a new
 * generation of the same capture), never the evidence: every record and
 * connection is read and verified again before it stands. Display state only,
 * and it says nothing about the data.
 */
import type { SourceCell, SourceContext } from "../api/source";
import { keep, recall } from "../storage";
import type { RememberedField, SourceField } from "./sourceField";

export type StoredSourceField = RememberedField & {
  version: 1;
  namespace: string;
  digest: string;
  /** The generation the handles below were minted in. */
  generation: string;
  records: { elementId: string; recordId: string; table: string; key: SourceCell[] }[];
  references: { elementId: string; child: string; parent: string; declarationId: string }[];
};

const captureOf = (context: SourceContext) => `${context.source_namespace}:${context.capture_digest}`;
const keyOf = (what: "field" | "naming" | "show", context: SourceContext) => `ki.source.${what}:${captureOf(context)}`;

/** The camera room for this capture. */
export const sourceCameraRoom = (context: SourceContext): string => `source:${captureOf(context)}`;

/** Put the canvas away; an empty canvas forgets what was kept. */
export function writeSourceField(context: SourceContext, field: SourceField): void {
  const stored: StoredSourceField | null = !field.records.length ? null : {
    version: 1, namespace: context.source_namespace, digest: context.capture_digest, generation: context.generation,
    sequence: field.sequence,
    records: field.records.map(({ elementId, recordId, table, key }) => ({ elementId, recordId, table, key })),
    references: field.references.map(({ elementId, child, parent, observation }) =>
      ({ elementId, child, parent, declarationId: observation.declaration.declaration_id })),
    positions: [...field.positions], depth: [...field.depth], expansions: [...field.expansions],
  };
  keep("tab", keyOf("field", context), stored);
}

/** Take the canvas kept for this capture back out, or nothing. */
export function readSourceField(context: SourceContext): StoredSourceField | null {
  const stored = recall("tab", keyOf("field", context)) as Partial<StoredSourceField> | null;
  if (!stored || stored.version !== 1 || stored.namespace !== context.source_namespace || stored.digest !== context.capture_digest ||
      typeof stored.generation !== "string" || typeof stored.sequence !== "number" || !Array.isArray(stored.records) ||
      !Array.isArray(stored.references) || !Array.isArray(stored.positions) || !Array.isArray(stored.depth) ||
      !Array.isArray(stored.expansions)) return null;
  return stored as StoredSourceField;
}

/** Which column names each table's records (O17), as the person chose it, for this capture. */
export type SourceNaming = Readonly<Record<string, string>>;
export function readSourceNaming(context: SourceContext): SourceNaming {
  const stored = recall("tab", keyOf("naming", context));
  return stored && typeof stored === "object" && !Array.isArray(stored) &&
    Object.values(stored).every((column) => typeof column === "string") ? stored as SourceNaming : {};
}
export const writeSourceNaming = (context: SourceContext, naming: SourceNaming): void =>
  keep("tab", keyOf("naming", context), naming);

/** The show filter kept for this capture (O8.10). */
export type SourceShow = { connections: boolean; hiddenTables: string[]; namedAtRest?: boolean };
export function readSourceShow(context: SourceContext): SourceShow | null {
  const stored = recall("tab", keyOf("show", context)) as Partial<SourceShow> | null;
  return stored && typeof stored.connections === "boolean" && Array.isArray(stored.hiddenTables) &&
    stored.hiddenTables.every((name: unknown) => typeof name === "string") &&
    (stored.namedAtRest === undefined || typeof stored.namedAtRest === "boolean") ? stored as SourceShow : null;
}
export const writeSourceShow = (context: SourceContext, show: SourceShow): void =>
  keep("tab", keyOf("show", context), show);

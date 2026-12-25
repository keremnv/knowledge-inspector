/**
 * Readings evaluated over the Source capture: `/reading/v1/*`
 * (docs/READING_CONTRACT.md). A reading says what the tables mean; every thing
 * and link it serves is backed by recorded rows of this capture, or reported
 * as unresolved or unknown.
 */
import type { SourceContext } from "./source";
import { CONTEXT_FIELDS, read, SourceReadError } from "./sourceClient";

/** A Source cell: exact values, as Source encodes them. */
export type ReadingCell = {
  storage_class: "null" | "integer" | "real" | "text" | "blob";
  exact?: string | null; display?: string; ieee754_hex?: string; bytes?: number; reason?: string;
};
export type ReadingCount = { status: "exact" | "unavailable" | "not_checked"; value: number | null; reason: string | null };
export type ReadingOrigin = { kind: string; note: string | null; converter?: string; converter_version?: string; from_format?: string };
export type ReadingDiagnostic = { code: string; at: string; detail: string | null };

export type ReadingSummary = {
  reading_id: string; name: string; description: string | null; origin: ReadingOrigin;
  reading_digest: string; ossie_version: string | null; state: "accepted" | "rejected"; diagnostics: ReadingDiagnostic[];
};

export type ThingRef = {
  id: string | null; concept: string; identifier: { path: string; value: ReadingCell }[]; label: ReadingCell | null;
  resolution: "resolved" | "unresolved" | "unknown"; reason: string | null;
};
export type ReadingValue = ReadingCell | ThingRef;
export const isThingRef = (value: ReadingValue | null | undefined): value is ThingRef =>
  !!value && "resolution" in value;

export type ReadingBacking = {
  table: string; record_id: string | null; reason: string | null;
  key: ({ column: string } & ReadingCell)[]; columns: string[];
};
export type RolePlayed = {
  relationship: string; role: number; role_name: string | null; role_concept: string; facet: boolean;
  total: ReadingCount; outgoing: ReadingCount; incoming: ReadingCount;
};
export type Thing = {
  id: string | null; concept: string; concepts: string[];
  identifier: { relationship: string; value: ReadingValue }[];
  label: ReadingCell | null; label_source: "declared" | "identifier";
  facets: { relationship: string; value: ReadingValue; columns: string[] }[];
  part_of: ThingRef | null; list: { owner: ReadingValue | undefined; position: ReadingValue | undefined } | null;
  backings: ReadingBacking[];
  relationships?: RolePlayed[];
};
export type ReadingRole = { concept: string; name: string | null };
export type ReadingConcept = {
  kind: "concept"; concept: string; type: "EntityType" | "ValueType"; extends: string[]; subtypes: string[];
  description: string | null; iri: string | null; ki: Record<string, unknown>; requires: unknown[];
  identifier: { root: string; relationships: string[]; paths: string[]; sources: { table: string; columns: string[]; key_kind: string; expressions?: string[] }[] } | null;
  identity: { concept: string; table: string; key_kind: string; key_columns: string[]; status: string; reason: string | null }[];
  /** `written`: the files say where, and no database was read (`api/ossie.ts`). */
  count: ReadingCount | null; evaluation: "evaluated" | "written" | "not_mapped" | "not_applicable";
  derived_by?: string[]; identify_by?: string[];
  /** A mapping names it, and the ontology that says what it is was not among the files. */
  named_only?: boolean;
};
export type ReadingRelationship = {
  kind: "relationship"; id: string; roles: ReadingRole[]; multiplicity: string | null; link_identity: "prefix" | "tuple";
  verbalizations: string[]; description: string | null; iri: string | null;
  evaluation: "evaluated" | "written" | "definition_only" | "not_mapped"; definition: unknown;
  derived_by?: string[]; requires?: string[];
  /** Where it is read: what stands in each role there (the declared concept or a narrower one) and its columns, and how many times. */
  sources: { table: string; columns: string[]; roles: { concept: string; columns: string[] }[]; count: ReadingCount | null; expressions?: string[] }[]; count: ReadingCount | null; unresolved: ReadingCount | null;
};
export type ReadingCatalogue = {
  items: (ReadingConcept | ReadingRelationship)[]; total: number; offset: number; returned: number;
  has_more: boolean; next_offset: number | null;
};
type Window = { offset: number; returned: number; has_more: boolean; next_offset: number | null };
export type ThingsWindow = Window & {
  concept: string; things: Thing[]; count: ReadingCount; incomplete: boolean;
  identity: ReadingConcept["identity"];
};
export type ReadingLink = {
  id: string; relationship: string; roles: { role: number; name: string | null; concept: string; value: ReadingValue }[];
  recorded_on: number | null; recorded_times: number; facet: boolean; direction?: "outgoing" | "incoming";
  backings: ReadingBacking[]; columns: string[];
};
export type LinksWindow = Window & {
  thing: ThingRef; relationship: string; role: number; role_name: string | null; links: ReadingLink[];
  count: ReadingCount; outgoing: ReadingCount; incoming: ReadingCount;
};
export type ReadingSelection = {
  thing: ThingRef; unit: string; status: "available" | "unavailable";
  reason: "field_unresolved" | "value_unavailable" | "out_of_range" | "start_after_end" | null;
  field: ThingRef | null; text: { relationship: string; backing: ReadingBacking | null; column: string } | null;
  start: ReadingCell | null; end: ReadingCell | null;
  code_points: { start: number; end: number; length: number } | null; utf16: { start: number; end: number; length: number } | null;
};
export type ReadingBacked = {
  record_id: string; table: string; things: { thing: ThingRef; columns: string[] }[]; links: ReadingLink[];
};

type Envelope<T> = { context: SourceContext & { reading_id?: string }; data: T };

export function readingClient(context: SourceContext) {
  const established = { ...context };
  async function get<T>(route: string, parameters: Record<string, string>, reading: string | null, signal?: AbortSignal) {
    const query = new URLSearchParams({ ...parameters, ...(reading ? { reading } : {}),
      session: established.session, generation: established.generation });
    const envelope = await read<Envelope<T>>(`/reading/v1/${route}?${query}`, signal);
    // The same complete Source context, and the reading asked for.
    if (!envelope?.context || CONTEXT_FIELDS.some((key) => envelope.context[key] !== established[key]) ||
        (reading && envelope.context.reading_id !== reading)) {
      throw new SourceReadError("source_context_mismatch", 409);
    }
    return envelope.data;
  }
  const window = (limit: number, offset: number) => ({ limit: String(limit), offset: String(offset) });
  return {
    readings: (signal?: AbortSignal) => get<{ readings: ReadingSummary[] }>("readings", {}, null, signal).then((data) => data.readings),
    catalogue: (reading: string, offset: number, signal?: AbortSignal) => get<ReadingCatalogue>("catalogue", window(100, offset), reading, signal),
    things: (reading: string, concept: string, limit: number, offset: number, signal?: AbortSignal) =>
      get<ThingsWindow>("things", { concept, ...window(limit, offset) }, reading, signal),
    thing: (reading: string, id: string, signal?: AbortSignal) => get<Thing>("thing", { id }, reading, signal),
    links: (reading: string, thing: string, relationship: string, role: number, limit: number, offset: number, signal?: AbortSignal) =>
      get<LinksWindow>("links", { thing, relationship, role: String(role), ...window(limit, offset) }, reading, signal),
    selection: (reading: string, thing: string, signal?: AbortSignal) => get<ReadingSelection>("selection", { thing }, reading, signal),
    backed: (reading: string, record: string, signal?: AbortSignal) => get<ReadingBacked>("backed", { record }, reading, signal),
  };
}
export type ReadingClient = ReturnType<typeof readingClient>;

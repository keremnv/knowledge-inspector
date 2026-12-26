/**
 * What the Ossie files given to KI say: `/ossie/v1/documents`
 * (docs/OSSIE_DOCUMENTS.md). Read from files, whole, with no database and no
 * session: nothing here was checked against data. Concepts and relationships
 * have the shape a reading's have (`reading.ts`), so one page draws both.
 */
import type { ReadingConcept, ReadingOrigin, ReadingRelationship } from "./reading";
import { read } from "./sourceClient";

/** Words written for agents (`ai_context`), which a person can read too. */
export type OssieNotes = { instructions: string | null; synonyms: string[]; examples: string[] };
export type OssieField = {
  name: string; display_name: string | null; label: string | null; description: string | null;
  /** As written, and in whose dialect when it is not the portable one. `column` when it is only a column's name. */
  expression: string | null; dialect: string | null; column: string | null;
  datatype: string | null; notes: OssieNotes | null; is_time: boolean; hidden: boolean;
};
export type OssieMetric = {
  name: string; display_name: string | null; description: string | null; expression: string | null; dialect: string | null;
  datatype: string | null; notes: OssieNotes | null; dataset: string | null; datasets: string[];
};
export type OssieDataset = {
  name: string; model: string; source: string | null;
  /** Its source is a query, not a table's name. */
  query: boolean;
  description: string | null; notes: OssieNotes | null; primary_key: string[]; unique_keys: string[][]; fields: OssieField[]; metrics: OssieMetric[];
};
export type OssieJoin = {
  name: string; from: string; to: string; from_columns: string[]; to_columns: string[];
  /** `stated` is false when the file leaves it out, which the specification reads as ManyToOne. */
  cardinality: string; stated: boolean; notes: OssieNotes | null;
};
export type OssieProblem = { code: string; at: string; detail: string | null };
export type OssieSet = {
  name: string; description: string | null; origin: ReadingOrigin; ossie_version: string | null;
  /** The same as the `reading_digest` of a reading of the same documents. */
  digest: string;
  files: { file: string; kind: "ontology" | "mapping" | "semantic model"; name: string }[];
  /** What a mapping names that was not among the files. */
  missing: { kind: string; name: string }[];
  concepts: ReadingConcept[]; relationships: ReadingRelationship[];
  datasets: OssieDataset[]; joins: OssieJoin[]; metrics: OssieMetric[];
  requires: string[]; notes: OssieNotes | null; problems: OssieProblem[];
};
export type OssieDocuments = {
  /** Whether a database is open beside them. */
  database: boolean; sets: OssieSet[]; problems: OssieProblem[] };

export const ossieDocuments = (signal?: AbortSignal) => read<{ data: OssieDocuments }>("/ossie/v1/documents", signal).then((body) => body.data);

/** What a table's filter controls hold, whether or not it has been submitted. */
import type { SourceCondition, SourceSearchKey } from "../api/source";

export type SourceFindDraft = {
  mode: "literal" | "primary_key"; text: string; column: string;
  values: Record<string, SourceSearchKey>; precise?: boolean;
  /** Precise lookup's "match case": the exact rule instead of ignoring case (O11). */
  matchCase?: boolean;
  /** Column conditions, all of which must hold (decision of 2026-11-28); the text is one more. */
  conditions?: SourceCondition[];
};

export const emptySourceFind: SourceFindDraft = { mode: "literal", text: "", column: "", values: {} };

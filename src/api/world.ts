/**
 * The relation, role and tuple shapes the shared canvas still draws with.
 * They began as the `/world` read plane's types; the World page and its
 * adapter are gone (roadmap item 15), and the canvas engine that keeps these
 * names is renamed under item 10. Nothing here reads from a server.
 */

export type RoleKindList = string[];

export type WorldRole = {
  name: string;
  /**
   * What `type` means is producer-specific unless `type_basis` says so.
   * For the generic SQLite adapter it is the column's SQLite type affinity
   * (INTEGER, REAL, TEXT, NUMERIC, BLOB): a property of the column
   * declaration, not a guarantee about any stored value. It is never a
   * temporal or decimal type.
   */
  type: string;
  /** "sqlite_affinity" when `type` is the column's SQLite affinity. */
  type_basis?: "sqlite_affinity";
  /** The SQL column type as declared (`NUMERIC(10,2)`); "" when undeclared. */
  declared_type?: string;
  column?: string;
  referent: boolean;
  /** Referent namespaces this role has actually been filled with. */
  kinds?: RoleKindList;
};

export type WorldCompleteness = {
  status: "COMPLETE" | "INCOMPLETE" | "UNKNOWN";
  universe: string | null;
  current: boolean;
  known_gaps: unknown[];
};

export type WorldRelation = {
  name: string;
  description: string | null;
  mode: "BASE" | "DERIVED";
  arity: number;
  referent_arity: number;
  roles: WorldRole[];
  count: number;
  stale: boolean;
  /**
   * Construction origins observed in this relation's tuples.
   *
   * SHOW reads this, not mode: a BASE relation can be SEMANTIC
   * (`acceptable_replacement`) or MECHANICAL (`listing_of`), and collapsing
   * those onto BASE would hide the semantic seam the toggle exists to keep.
   */
  origins: string[];
  /**
   * WORLD or PURPOSE, from the admission sidecar — `null` where none was
   * recorded.
   *
   * Not derivable from anything else here: a PURPOSE relation is an artefact
   * of one purpose's bookkeeping, a WORLD relation is a claim about the world,
   * and nothing about mode, arity or origin separates them. `null` means the
   * world carries no admission document — never assume WORLD, which is the
   * stronger claim.
   */
  scope: "WORLD" | "PURPOSE" | null;
  completeness: WorldCompleteness | null;
  derivation?: { state?: string; inputs: string[] } & Record<string, unknown>;
};

/** Metadata about this reading, not producer schema or semantic certification.
 * Absent means this attribution channel is unavailable; infer no ownership.
 */
export type WorldTuple = {
  assertion_id: string;
  /** The recorded occurrence state, where the source supplied one. */
  occurrence_state?: string;
  /** Scalar compatibility summary; use `origins` for the complete answer. */
  origin: string;
  /** Every construction/support-path origin represented by this assertion. */
  origins?: string[];
  values: Record<string, unknown>;
};

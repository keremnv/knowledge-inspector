/**
 * What an ontology says, as the definition canvas needs it: concepts, the links
 * between them, and the tables they are read from. Made from what the service
 * serves of an Ossie ontology and mapping. Plain data; nothing here is inferred
 * from a name, and nothing says how it is drawn.
 */
import type { OssieDataset, OssieJoin, OssieMetric, OssieSet } from "../api/ossie";
import type { ReadingConcept, ReadingRelationship } from "../api/reading";

/**
 * Whether KI can get from a definition to its data. `not connected` is a fact
 * about the documents: they do not say where the data is. `cannot be read` is a
 * limit of KI or of the database: they say, and KI could not. Neither is 0.
 *
 * `written` is what the files alone can tell: they say where it is, or give the
 * rule it follows, and no database was read.
 *
 * `no data given` is an ontology on its own, where nothing is connected. Then
 * it is a fact about the ontology, said once, and no mark is singled out for it.
 */
export type Grounding = "read" | "written" | "not connected" | "cannot be read" | "no data given";

export type Concept = {
  id: string;
  description: string | null;
  /** The broader kinds it is one of, and the narrower ones that are one of it. */
  broader: string[];
  narrower: string[];
  grounding: Grounding;
  /** Things of it in this capture, its narrower kinds included. Null when not known. */
  count: number | null;
  /** Whether a table gives it things directly. Without one, its things are its narrower kinds'. */
  own: boolean;
  tables: string[];
  /** Relationships to a value: its properties. */
  properties: ReadingRelationship[];
  /** The properties or links that tell one from another, by name. */
  identifiedBy: string[];
  /** The rule it follows, when it is worked out and not recorded; and what must hold of it. */
  derivedBy: string[];
  requires: string[];
  iri: string | null;
  /** A mapping names it and the ontology is not here, so its name is all that is known. */
  namedOnly: boolean;
};

/**
 * A relationship between two concepts, in the direction it was declared. Often
 * it is declared between broad ones, "water flows into water", and what is
 * recorded is narrower: rivers flow into seas. Then there is a link for what
 * was declared and one for each pair that the data joins, marked `narrower`.
 */
export type Link = {
  id: string;
  from: string;
  to: string;
  /** The ontology's own words between the two, or the relationship's name when it gives none. */
  words: string;
  grounding: Grounding;
  /** How many are recorded. Null when not known. */
  count: number | null;
  narrower: boolean;
  relationship: ReadingRelationship;
};

/** A table, as the ontology reads it and, where there is a semantic model, as that describes it. */
export type Table = {
  /** The model's fields in their order, or only the columns that are read. */
  columns: string[];
  /** The types it gives objects to. */
  concepts: string[];
  dataset: OssieDataset | null;
};
/** Two tables a semantic model joins. */
export type TableJoin = OssieJoin & { id: string };
export type Metric = OssieMetric & { id: string };

export type Definitions = {
  concepts: ReadonlyMap<string, Concept>;
  links: readonly Link[];
  tables: ReadonlyMap<string, Table>;
  joins: readonly TableJoin[];
  metrics: ReadonlyMap<string, Metric>;
  /** Relationships the ontology gives to no concept in particular. */
  unplaced: readonly ReadingRelationship[];
  /** Whether anything in it leads to data, or says where data would be. */
  connected: boolean;
  /** Whether a database was read, so that there are counts. */
  counted: boolean;
  /** The files it is from, what they name that is not here, and what KI could not make out. */
  files: OssieSet | null;
  /** What must hold of all of it, and any type's value: `Latitude <= 90`. */
  rules: ReadonlyMap<string, string[]>;
  /** Items that only lead somewhere, and the two links that make each a line. */
  foldable: ReadonlyMap<string, readonly [Link, Link]>;
};

/**
 * OWL's own top concept, "anything at all". Every concept is under it, so it
 * says nothing on a canvas or at the head of a tree. Known by its address and
 * never by its name: an ontology may have a `Thing` that means something.
 */
const EVERYTHING = new Set(["owl:Thing", "http://www.w3.org/2002/07/owl#Thing"]);

const groundingOf = (evaluation: string, unread: boolean): Grounding =>
  evaluation === "written" ? "written" : evaluation === "not_mapped" ? "not connected" : unread || evaluation === "definition_only" ? "cannot be read" : "read";

/** `{Invoice} is billed to {Customer}` gives "is billed to". */
function wordsOf(relationship: ReadingRelationship): string {
  const between = /^\s*\{[^}]+\}\s*(.*?)\s*\{[^}]+\}\s*$/.exec(relationship.verbalizations[0] ?? "")?.[1];
  return between && !/[{}]/.test(between) ? between : relationship.id.split(".").slice(1).join(".");
}

/** `folding`: whether an item that only links two others may stand on the line between them. Not offered for now (`storage.ts`). */
export function readDefinitions(served: ReadonlyMap<string, ReadingConcept>, relationships: ReadonlyMap<string, ReadingRelationship>, folding: boolean, files: OssieSet | null = null): Definitions {
  const isEverything = (name: string) => EVERYTHING.has(served.get(name)?.iri ?? "");
  const isEntity = (name: string) => served.get(name)?.type === "EntityType" && !isEverything(name);
  const unplaced: ReadingRelationship[] = [];
  const concepts = new Map<string, Concept>(), links: Link[] = [];
  const tables = new Map<string, { columns: Set<string>; concepts: Set<string> }>();
  // A database's reading names tables, and a model may give them names of its own.
  const datasets = new Map(files?.datasets.map((dataset) => [dataset.name, dataset]));
  const reads = (concept: string, sources: readonly { table: string; columns: string[] }[], identifies: boolean) => {
    for (const { table, columns } of sources) {
      const read = tables.get(table) ?? { columns: new Set(), concepts: new Set() };
      for (const column of columns) read.columns.add(column);
      if (identifies) read.concepts.add(concept);
      tables.set(table, read);
    }
  };
  for (const item of served.values()) {
    if (!isEntity(item.concept)) continue;
    const sources = item.identifier?.sources ?? [];
    reads(item.concept, sources, true);
    const unread = item.count?.status === "unavailable" || item.identity.some((state) => state.status !== "verified");
    concepts.set(item.concept, { id: item.concept, description: item.description,
      broader: item.extends.filter(isEntity), narrower: item.subtypes.filter(isEntity),
      grounding: groundingOf(item.evaluation, unread), count: item.count?.status === "exact" ? item.count.value : null,
      own: sources.length > 0 || !!item.derived_by?.length, identifiedBy: item.identify_by ?? item.identifier?.relationships ?? [],
      derivedBy: item.derived_by ?? [], requires: (item.requires ?? []).filter((rule): rule is string => typeof rule === "string"), iri: item.iri, namedOnly: !!item.named_only, tables: [...new Set(sources.map((source) => source.table))], properties: [] });
  }
  for (const relationship of relationships.values()) {
    const [from, to] = relationship.roles.map((role) => role.concept);
    reads(from, relationship.sources, false);
    const owner = concepts.get(from);
    if (!owner) {
      if (isEverything(from)) unplaced.push(relationship);
      continue;
    }
    // Three or more things in one relationship: no line can say it, so for now the Reader does.
    if (relationship.roles.length !== 2 || !concepts.has(to)) owner.properties.push(relationship);
    else {
      const joined = new Map<string, { from: string; to: string; count: number | null }>();
      for (const { roles: [{ concept: a }, { concept: b }], count } of relationship.sources) {
        if (!concepts.has(a) || !concepts.has(b)) continue;
        const pair = JSON.stringify([a, b]), so = joined.get(pair), more = count?.status === "exact" ? count.value : null;
        joined.set(pair, { from: a, to: b, count: !so ? more : so.count === null || more === null ? null : so.count + more });
      }
      const all = relationship.count?.status === "exact" ? relationship.count.value : null;
      const shared = { words: wordsOf(relationship), relationship };
      links.push({ ...shared, id: relationship.id, from, to, count: all, grounding: groundingOf(relationship.evaluation, false), narrower: false });
      for (const pair of joined.values()) if (pair.from !== from || pair.to !== to) links.push({ ...shared, ...pair, id: `${relationship.id}:${pair.from}:${pair.to}`, grounding: groundingOf(relationship.evaluation, false), narrower: true });
    }
  }
  // A rule alone leads to no data: only a table does.
  const connected = tables.size > 0 || [...concepts.values(), ...links].some((item) => item.grounding === "read" || item.grounding === "cannot be read");
  if (!connected) for (const item of [...concepts.values(), ...links]) item.grounding = "no data given";
  const read = new Map([...tables].map(([name, { columns, concepts: of }]): [string, Table] => {
    const dataset = datasets.get(name) ?? null;
    return [name, { columns: dataset ? [...new Set([...dataset.fields.map((field) => field.name), ...columns])] : [...columns], concepts: [...of], dataset }];
  }));
  // A table of the model that no mapping reads is a table all the same.
  for (const [name, dataset] of datasets) if (!read.has(name)) read.set(name, { columns: dataset.fields.map((field) => field.name), concepts: [], dataset });
  const metrics = [...files?.datasets.flatMap((dataset) => dataset.metrics) ?? [], ...files?.metrics ?? []]
    .map((metric): [string, Metric] => { const id = metricMark(metric.dataset ? `${metric.dataset}.${metric.name}` : metric.name); return [id, { ...metric, id }]; });
  return { concepts, links, unplaced, connected, counted: [...concepts.values()].some(({ grounding }) => grounding === "read" || grounding === "cannot be read"), files,
    joins: (files?.joins ?? []).map((join, i) => ({ ...join, id: `join:${i}:${join.name}` })), metrics: new Map(metrics),
    rules: new Map([...served.values()].flatMap((item) => item.type === "ValueType" && item.requires?.length ? [[item.concept, item.requires.filter((rule): rule is string => typeof rule === "string")]] : [])), foldable: folding ? foldableOf(concepts, links) : new Map(),
    tables: read };
}

const METRIC = "metric:";
export const metricMark = (name: string) => `${METRIC}${name}`;

/** The definitions the files give by themselves. */
export const fromFiles = (files: OssieSet, folding: boolean): Definitions =>
  readDefinitions(new Map(files.concepts.map((item) => [item.concept, item])), new Map(files.relationships.map((item) => [item.id, item])), folding, files);

/**
 * Nothing points at it, it is no kind of anything, and it links exactly two
 * other concepts: an order line, a citation. Judged from structure alone, so it
 * works on an ontology nobody prepared (decided 2026-12-22).
 */
function foldableOf(concepts: ReadonlyMap<string, Concept>, links: readonly Link[]) {
  const foldable = new Map<string, readonly [Link, Link]>(), declared = links.filter((link) => !link.narrower);
  for (const { id, broader, narrower } of concepts.values()) {
    if (broader.length || narrower.length || declared.some((link) => link.to === id)) continue;
    const [first, second, more] = declared.filter((link) => link.from === id);
    if (first && second && !more && first.to !== second.to) foldable.set(id, [first, second]);
  }
  return foldable;
}

/** The concepts one step from this one, by a link either way or as a broader or narrower kind. */
export function neighboursOf({ concepts, links }: Definitions, id: string): Set<string> {
  const concept = concepts.get(id), near = new Set<string>([...(concept?.broader ?? []), ...(concept?.narrower ?? [])]);
  for (const { from, to } of links) if (from === id) near.add(to); else if (to === id) near.add(from);
  near.delete(id);
  return near;
}

/**
 * What can be said of one of these: its own properties, then those of its
 * broader kinds, with whose they are. Where there is data, a broader kind's is
 * here only if it is recorded for this one, or a river would have an inflation.
 * From files alone it is what the ontology declares.
 */
export function propertiesOf(definitions: Definitions, id: string): { property: ReadingRelationship; from: string | null }[] {
  const { concepts, unplaced, counted } = definitions;
  const said = (property: ReadingRelationship) => property.sources.some((source) => source.roles[0].concept === id);
  return [...(concepts.get(id)?.properties ?? []).map((property) => ({ property, from: null })),
    ...unplaced.filter(said).map((property) => ({ property, from: null })),
    ...broaderOf(definitions, id).flatMap((from) => concepts.get(from)!.properties.filter((property) => !counted || said(property)).map((property) => ({ property, from })))];
}

/** Every kind of it, at any depth. */
export function narrowerOf({ concepts }: Definitions, id: string): Set<string> {
  const found = new Set<string>(), queue = [...(concepts.get(id)?.narrower ?? [])];
  for (let next = queue.pop(); next; next = queue.pop()) {
    if (next === id || found.has(next)) continue;
    found.add(next);
    queue.push(...(concepts.get(next)?.narrower ?? []));
  }
  return found;
}

/** The tables a semantic model joins to this one. */
export function joinedTo({ joins }: Definitions, table: string): Set<string> {
  const near = new Set(joins.flatMap(({ from, to }) => from === table ? [to] : to === table ? [from] : []));
  near.delete(table);
  return near;
}

/** The links between two concepts, whichever way each goes, or of one to itself: what one line on the canvas stands for. */
export const linksBetween = ({ links }: Definitions, one: string, other: string): Link[] =>
  links.filter(({ from, to }) => from === one && to === other || from === other && to === one);

/** Every broader kind, nearest first: what it inherits its links from. */
export function broaderOf({ concepts }: Definitions, id: string): string[] {
  const found: string[] = [], queue = [...(concepts.get(id)?.broader ?? [])];
  for (let next = queue.shift(); next; next = queue.shift()) {
    if (found.includes(next)) continue;
    found.push(next);
    queue.push(...(concepts.get(next)?.broader ?? []));
  }
  return found;
}

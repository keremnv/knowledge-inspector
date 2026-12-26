/**
 * The reading level of the Source workspace (roadmap item 15, step 3;
 * docs/READING_CONTRACT.md §9). A reading says what the tables mean; this level
 * shows its things and how they relate, and every thing leads back to the rows
 * that back it. Nothing here is inferred: each sentence is the reading's own
 * verbalisation, filled with recorded values.
 */
import { Data } from "../ui/Data";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  isThingRef, type ReadingBacking, type ReadingCatalogue, type ReadingCell, type ReadingClient, type ReadingConcept,
  type ReadingCount, type ReadingLink, type ReadingRelationship, type ReadingSummary, type ReadingValue, type Thing, type ThingRef,
} from "../api/reading";
import type { SourceRecord } from "../api/source";
import { TableAction, TableFooter, TableHeader } from "../panels/tableChrome";
import { ReaderDisclosure } from "../panels/ReaderDisclosure";
import { Loading, Problem } from "./SourceDetails";
import { useSourceRead } from "./useSourceRead";
import type { ThingSubject } from "./workspaceState";

const PAGE = 50;
const LINKS_PAGE = 20;
/** Characters of context shown on each side of a selection. */
const EXCERPT = 160;

const ORIGIN: Record<string, string> = {
  producer: "written by the store's producer", reader: "written by a reader", extraction: "extracted",
  agent: "written by an agent", converted: "converted", unstated: "origin not stated",
};

export function originText(reading: Pick<ReadingSummary, "origin">): string {
  const kind = ORIGIN[reading.origin.kind] ?? reading.origin.kind;
  return reading.origin.kind === "converted" && reading.origin.from_format ? `${kind} from ${reading.origin.from_format}` : kind;
}

export function cellText(cell: ReadingCell | null | undefined): string {
  if (!cell) return "";
  if (cell.storage_class === "null") return "null";
  if (cell.storage_class === "real") return cell.display ?? "";
  if (cell.storage_class === "blob") return `blob · ${cell.bytes} bytes`;
  if (cell.exact === null || cell.exact === undefined) return `text · ${cell.bytes} bytes, too long to show`;
  return cell.exact;
}

/** A thing's name: its declared label, or its concept and identifier values
 * (`bare`: without the concept, where the list already says it). */
export function thingName(thing: Thing | ThingRef, bare = false): string {
  if (thing.label && thing.label.storage_class !== "null") return cellText(thing.label);
  const values = (thing.identifier as { value: ReadingValue }[]).map((part) =>
    isThingRef(part.value) ? thingName(part.value, true) : cellText(part.value));
  return bare ? values.join(" · ") : `${thing.concept} ${values.join(" · ")}`;
}

export function countText(count: ReadingCount | null | undefined): string {
  if (!count) return "";
  if (count.status === "exact") return (count.value ?? 0).toLocaleString("en-US");
  return count.status === "not_checked" ? "not counted" : "count unavailable";
}

/** Whether a concept, or a supertype, selects text (`ki:text_selector`). */
export function selectsText(concepts: Map<string, ReadingConcept> | undefined, names: string[]): boolean {
  const seen = new Set<string>();
  const visit = (name: string): boolean => {
    if (seen.has(name)) return false;
    seen.add(name);
    const concept = concepts?.get(name);
    return !!concept && ("ki:text_selector" in concept.ki || concept.extends.some(visit));
  };
  return names.some(visit);
}

export function subjectOf(thing: Thing | ThingRef): ThingSubject | null {
  return thing.id ? { id: thing.id, concept: thing.concept, name: thingName(thing) } : null;
}

/** Every page of the catalogue: a reading's concepts and relationships. */
export function useReadingCatalogue(client: ReadingClient, reading: string | null) {
  const load = useCallback(async (signal: AbortSignal) => {
    const items: ReadingCatalogue["items"] = [];
    // A bounded number of pages: 50 of 100 items each.
    let page = await client.catalogue(reading!, 0, signal);
    items.push(...page.items);
    for (let guard = 0; page.has_more && page.next_offset !== null && guard < 50; guard++) {
      page = await client.catalogue(reading!, page.next_offset, signal);
      items.push(...page.items);
    }
    const concepts = new Map<string, ReadingConcept>();
    const relationships = new Map<string, ReadingRelationship>();
    for (const item of items) {
      if (item.kind === "concept") concepts.set(item.concept, item);
      else relationships.set(item.id, item);
    }
    return { concepts, relationships };
  }, [client, reading]);
  return useSourceRead(load, undefined, !!reading);
}

// ---- The dock: concepts, then a concept's things ---------------------------------

export function ReadingDock({ client, reading, catalogue, selected, onOpen, onClose }: {
  client: ReadingClient; reading: ReadingSummary;
  catalogue: ReturnType<typeof useReadingCatalogue>;
  selected: string | null; onOpen: (subject: ThingSubject) => void; onClose: () => void;
}) {
  const [concept, setConcept] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const load = useCallback((signal: AbortSignal) => client.things(reading.reading_id, concept!, PAGE, offset, signal),
    [client, reading.reading_id, concept, offset]);
  const things = useSourceRead(load, undefined, !!concept);
  const chosen = concept ? catalogue?.data?.concepts.get(concept) : undefined;
  const entities = [...(catalogue?.data?.concepts.values() ?? [])].filter((item) => item.type === "EntityType");
  const evaluated = entities.filter((item) => item.evaluation === "evaluated");
  const unmapped = entities.filter((item) => item.evaluation !== "evaluated");

  if (reading.state === "rejected") return <div className="source-table-view" data-reading-dock>
    <TableHeader className="source-catalogue-heading" title={reading.name} heading onClose={onClose} meta="not accepted" />
    <div className="table__scroll table__scroll--flow source-catalogue">
      <p className="source-note">This reading was not accepted, so nothing was read through it. Its checks:</p>
      <ul className="reading-diagnostics">{reading.diagnostics.map((item, i) => <li key={i}><code>{item.code}</code> {item.detail} <small>{item.at}</small></li>)}</ul>
    </div>
  </div>;

  if (!concept) return <div className="source-table-view" data-reading-dock>
    <TableHeader className="source-catalogue-heading" title={reading.name} heading onClose={onClose}
      meta={`${evaluated.length} kinds of thing · ${originText(reading)}`} />
    <div className="table__scroll table__scroll--flow source-catalogue">
      {reading.description && <p className="source-note reading-description">{reading.description}</p>}
      {catalogue?.error ? <Problem error={catalogue.error} onRetry={catalogue.retry} /> : catalogue?.data ? <>
        <div className="table__catalogue source-table-list" aria-label="kinds of thing">{evaluated.map((item) =>
          <button type="button" className="table__row" data-loaded data-concept={item.concept} key={item.concept} onClick={() => { setConcept(item.concept); setOffset(0); }}>
            <span title={item.description ?? item.concept}>{item.concept}</span>
            <span className="table__origin"><Data>{countText(item.count)}</Data>{item.extends.length ? ` · a kind of ${item.extends.join(", ")}` : ""}
              {item.identity.some((state) => state.status !== "verified") ? " · not every table verified" : ""}</span>
          </button>)}</div>
        {unmapped.length > 0 && <p className="source-note" data-unmapped>Named by the reading but read from no table: {unmapped.map((item) => item.concept).join(", ")}.</p>}
      </> : <Loading />}
    </div>
  </div>;

  const window = things?.data;
  return <div className="source-table-view" data-reading-dock>
    <TableHeader className="source-table-heading" title={concept} heading onClose={onClose}
      meta={window ? `${countText(window.count)} in this capture` : undefined}
      subjects={<nav className="table__subjects" aria-label="reading navigation"><TableAction data-concepts onClick={() => setConcept(null)}>kinds of thing</TableAction></nav>} />
    <div className="table__scroll table__scroll--flow source-catalogue">
      {chosen?.description && <p className="source-note reading-description">{chosen.description}</p>}
      {window?.incomplete && <p className="source-note" data-incomplete>Some of its tables' keys are not verified, so some of these things may be missing: {
        window.identity.filter((state) => state.status !== "verified").map((state) => `${state.table} (${state.reason ?? state.status})`).join(", ")}.</p>}
      {things?.error ? <Problem error={things.error} onRetry={things.retry} /> : window ? <>
        <div className="table__catalogue source-table-list" aria-label={`${concept} things`}>{window.things.map((thing, i) => {
          const subject = subjectOf(thing);
          return <button type="button" className="table__row" data-loaded data-thing key={thing.id ?? i} disabled={!subject}
            aria-pressed={!!thing.id && thing.id === selected} onClick={() => subject && onOpen(subject)}>
            <span title={thingName(thing)}>{thingName(thing, true)}</span>
            <span className="table__origin">{thing.concept !== concept ? thing.concept : ""}</span>
          </button>;
        })}</div>
        {window.things.length === 0 && <p className="table__empty">none in this capture</p>}
      </> : <Loading />}
    </div>
    {window && (window.offset > 0 || window.has_more) && <TableFooter className="table__foot table__pager">
      <button type="button" disabled={window.offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>previous</button>
      <span>{window.offset + 1}–{window.offset + window.returned}{window.count.status === "exact" ? ` of ${countText(window.count)}` : ""}</span>
      <button type="button" disabled={!window.has_more} onClick={() => setOffset(window.next_offset!)}>next</button>
    </TableFooter>}
  </div>;
}

// ---- Sentences: the reading's verbalisations, filled with recorded values --------

/** The verbalisation that starts from `role`, split into text and role slots. */
export function verbalization(relationship: ReadingRelationship, role: number): (string | number)[] {
  const parse = (text: string) => {
    const used = new Set<number>();
    const parts: (string | number)[] = [];
    let last = 0;
    for (const match of text.matchAll(/\{([A-Za-z_]\w*)(?::([A-Za-z_]\w*))?\}/g)) {
      const [whole, concept, name] = match;
      const index = relationship.roles.findIndex((item, i) => !used.has(i) && item.concept === concept && (name ? item.name === name : !item.name));
      const fallback = index >= 0 ? index : relationship.roles.findIndex((item, i) => !used.has(i) && item.concept === concept);
      if (fallback < 0) return null;
      used.add(fallback);
      parts.push(text.slice(last, match.index), fallback);
      last = match.index! + whole.length;
    }
    parts.push(text.slice(last));
    return used.size === relationship.roles.length ? parts : null;
  };
  const parsed = relationship.verbalizations.map(parse).filter((parts): parts is (string | number)[] => !!parts);
  const fromRole = parsed.find((parts) => parts.find((part) => typeof part === "number") === role);
  if (fromRole) return fromRole;
  if (parsed[0]) return parsed[0];
  // No usable verbalisation: the relationship's own name, never one made up.
  return [0, ` ${relationship.id.split(".").slice(1).join(".")} `, ...relationship.roles.slice(1).map((_, i) => i + 1)];
}

function Value({ value, onOpen }: { value: ReadingValue | undefined; onOpen: (subject: ThingSubject) => void }) {
  if (!value) return <span className="reading-missing">—</span>;
  if (!isThingRef(value)) return <span className="reading-value"><Data>{cellText(value)}</Data></span>;
  const subject = subjectOf(value);
  if (subject) return <button type="button" className="source-reach reading-thing-ref" data-thing-ref={value.concept} onClick={() => onOpen(subject)}>{thingName(value)}</button>;
  const recorded = value.identifier.map((part) => cellText(part.value)).join(" · ");
  return <span className="reading-unresolved" data-resolution={value.resolution}
    title={value.resolution === "unknown" ? "its table's key is not verified in this capture" : value.reason === "other_concept"
      ? `a thing with this identifier exists, but not as ${value.concept}` : `no ${value.concept} with this identifier in this capture`}>
    {value.concept} {recorded} <small>{value.resolution === "unknown" ? "not checked" : "not found"}</small></span>;
}

function Sentence({ parts, self, values, onOpen }: {
  parts: (string | number)[]; self: number; values: Map<number, ReadingValue | undefined>; onOpen: (subject: ThingSubject) => void;
}) {
  return <span className="reading-sentence">{parts.map((part, i) => typeof part === "string" ? <span key={i}>{part}</span>
    : part === self ? <b key={i} className="reading-self">this</b> : <Value key={i} value={values.get(part)} onOpen={onOpen} />)}</span>;
}

// ---- The Reader: one thing --------------------------------------------------------

export function ThingDetails({ client, reading, subject, concepts, relationships, onOpen, onOpenRow, readRecord, onLoaded }: {
  client: ReadingClient; reading: ReadingSummary; subject: ThingSubject;
  concepts: Map<string, ReadingConcept> | undefined; relationships: Map<string, ReadingRelationship> | undefined;
  onOpen: (subject: ThingSubject) => void; onOpenRow: (backing: ReadingBacking) => void;
  readRecord: (recordId: string, signal: AbortSignal) => Promise<SourceRecord>;
  /** The thing as read, or null while it is not: the Reader's actions place its rows. */
  onLoaded: (thing: Thing | null) => void;
}) {
  const load = useCallback((signal: AbortSignal) => client.thing(reading.reading_id, subject.id, signal), [client, reading.reading_id, subject.id]);
  const result = useSourceRead(load);
  const loaded = result?.data ?? null;
  useEffect(() => { onLoaded(loaded); return () => onLoaded(null); }, [loaded, onLoaded]);
  if (result?.error) return <Problem error={result.error} onRetry={result.retry} />;
  const thing = result?.data;
  if (!thing || !relationships) return <Loading />;
  // Facets and the identifier are already said above: "how it relates" is the rest.
  const said = new Set(thing.facets.map((facet) => facet.relationship));
  const identifying = new Set(thing.identifier.map((part) => part.relationship));
  const played = (thing.relationships ?? []).filter((item) => !(item.role === 0 && (said.has(item.relationship)
    || (item.facet && identifying.has(item.relationship.split(".").slice(1).join("."))))));
  const selector = selectsText(concepts, thing.concepts);
  return <div className="reading-thing" data-thing={thing.concept}>
    {thing.concepts.length > 1 && <p className="source-note">Read as {thing.concepts.join(" and ")}.</p>}
    {selector && <Selection client={client} reading={reading} thing={subject.id} readRecord={readRecord} onOpenRow={onOpenRow} />}
    <dl className="source-cells source-facts reading-facts">
      {thing.identifier.map((part) => <div key={part.relationship} data-identifier={part.relationship}>
        <dt>{part.relationship}<small>identifier</small></dt><dd><Value value={part.value} onOpen={onOpen} /></dd></div>)}
    </dl>
    {thing.facets.length > 0 && <ul className="reading-sentences" aria-label="what its row records">{thing.facets.map((facet, i) => {
      const relationship = relationships.get(facet.relationship);
      return <li key={i} data-facet={facet.relationship}>{relationship
        ? <Sentence parts={verbalization(relationship, 0)} self={0} values={new Map([[1, facet.value]])} onOpen={onOpen} />
        : <>{facet.relationship}: <Value value={facet.value} onOpen={onOpen} /></>}</li>;
    })}</ul>}
    {thing.list && <p className="source-note" data-list>Item {cellText(thing.list.position as ReadingCell)} in the list of <Value value={thing.list.owner} onOpen={onOpen} />.</p>}
    {played.length > 0 && <section className="reading-played" aria-label="how it relates">
      <h3 className="reading-heading">how it relates</h3>
      {played.map((item) => <RoleLinks key={`${item.relationship}:${item.role}`} client={client} reading={reading} thing={subject.id}
        relationship={relationships.get(item.relationship)} role={item.role} total={item.total} outgoing={item.outgoing} incoming={item.incoming} onOpen={onOpen} onOpenRow={onOpenRow} />)}
    </section>}
    <section className="reading-backings" aria-label="read from">
      <h3 className="reading-heading">read from</h3>
      <ul>{thing.backings.map((backing, i) => <li key={i}><BackingRow backing={backing} onOpenRow={onOpenRow} /></li>)}</ul>
    </section>
    <ReaderDisclosure className="source-details" label="reading details">
      <dl className="reader-metadata">
        <dt>reading</dt><dd>{reading.name} · {originText(reading)}</dd>
        <dt>reading SHA-256</dt><dd><code>{reading.reading_digest}</code></dd>
        <dt>thing</dt><dd><code>{thing.id}</code></dd>
        <dt>concepts</dt><dd>{thing.concepts.join(", ")}</dd>
      </dl>
    </ReaderDisclosure>
  </div>;
}

export function BackingRow({ backing, onOpenRow }: { backing: ReadingBacking; onOpenRow: (backing: ReadingBacking) => void }) {
  const key = backing.key.map((part) => `${part.column} ${cellText(part)}`).join(", ");
  return <span className="reading-backing">
    {backing.record_id ? <button type="button" className="source-reach" data-backing={backing.table} onClick={() => onOpenRow(backing)}><Data>{backing.table} · {key}</Data></button>
      : <span><Data>{backing.table} · {key}</Data> <small>{backing.reason}</small></span>}
    <small> · reads <Data>{backing.columns.join(", ")}</Data></small>
  </span>;
}

function RoleLinks({ client, reading, thing, relationship, role, total, outgoing, incoming, onOpen, onOpenRow }: {
  client: ReadingClient; reading: ReadingSummary; thing: string; relationship: ReadingRelationship | undefined; role: number;
  total: ReadingCount; outgoing: ReadingCount; incoming: ReadingCount;
  onOpen: (subject: ThingSubject) => void; onOpenRow: (backing: ReadingBacking) => void;
}) {
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const none = total.status === "exact" && total.value === 0;
  const load = useCallback((signal: AbortSignal) => client.links(reading.reading_id, thing, relationship!.id, role, LINKS_PAGE, offset, signal),
    [client, reading.reading_id, thing, relationship, role, offset]);
  const links = useSourceRead(load, undefined, open && !!relationship);
  if (!relationship) return null;
  const parts = verbalization(relationship, role);
  const label = parts.map((part) => typeof part === "string" ? part : part === role ? "this" : relationship.roles[part].name ?? relationship.roles[part].concept).join("");
  const split = outgoing.status === "exact" && incoming.status === "exact" && outgoing.value! > 0 && incoming.value! > 0
    ? ` (${countText(outgoing)} on its own row, ${countText(incoming)} elsewhere)` : "";
  return <div className="reading-role" data-relationship={relationship.id} data-role={role}>
    <button type="button" className="reading-role__toggle" aria-expanded={none ? undefined : open} disabled={none} onClick={() => setOpen(!open)}>
      <span>{label.trim()}</span> <span className="table__origin">{none ? "none in this capture" : <Data>{countText(total)}</Data>}{split}</span></button>
    {open && (links?.error ? <Problem error={links.error} onRetry={links.retry} /> : links?.data ? <>
      <ul className="reading-links">{links.data.links.map((link) => <li key={link.id}><LinkSentence link={link} relationship={relationship} role={role} onOpen={onOpen} onOpenRow={onOpenRow} /></li>)}</ul>
      {(links.data.offset > 0 || links.data.has_more) && <div className="reading-links__pager">
        <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LINKS_PAGE))}>previous</button>
        <span>{links.data.offset + 1}–{links.data.offset + links.data.returned} of {countText(links.data.count)}</span>
        <button type="button" disabled={!links.data.has_more} onClick={() => setOffset(links.data!.next_offset!)}>next</button></div>}
    </> : <Loading />)}
  </div>;
}

function LinkSentence({ link, relationship, role, onOpen, onOpenRow }: {
  link: ReadingLink; relationship: ReadingRelationship; role: number;
  onOpen: (subject: ThingSubject) => void; onOpenRow: (backing: ReadingBacking) => void;
}) {
  const values = new Map(link.roles.map((item) => [item.role, item.value] as [number, ReadingValue]));
  const backing = link.backings[0];
  return <span className="reading-link" data-direction={link.direction}>
    <Sentence parts={verbalization(relationship, role)} self={role} values={values} onOpen={onOpen} />
    {backing && <small className="reading-link__row"> · {backing.record_id
      ? <button type="button" className="source-reach" data-link-row onClick={() => onOpenRow(backing)}>row</button> : "row"}
      {link.recorded_times > 1 ? ` · recorded ${link.recorded_times} times` : ""}</small>}
  </span>;
}

// ---- Text selection ---------------------------------------------------------------

function Selection({ client, reading, thing, readRecord, onOpenRow }: {
  client: ReadingClient; reading: ReadingSummary; thing: string;
  readRecord: (recordId: string, signal: AbortSignal) => Promise<SourceRecord>; onOpenRow: (backing: ReadingBacking) => void;
}) {
  const load = useCallback(async (signal: AbortSignal) => {
    const selection = await client.selection(reading.reading_id, thing, signal);
    const recordId = selection.text?.backing?.record_id;
    const record = selection.status === "available" && recordId ? await readRecord(recordId, signal) : null;
    return { selection, record };
  }, [client, reading.reading_id, thing, readRecord]);
  const result = useSourceRead(load);
  if (result?.error) return <Problem error={result.error} onRetry={result.retry} />;
  if (!result?.data) return <Loading />;
  const { selection, record } = result.data;
  if (selection.status !== "available" || !selection.utf16 || !record || !selection.text) {
    return <p className="source-note" data-selection="unavailable">The text it selects cannot be shown: {({
      field_unresolved: "the field it points into is not in this capture", value_unavailable: "that field's text is not available",
      out_of_range: "its offsets fall outside the text", start_after_end: "it starts after it ends",
    } as Record<string, string>)[selection.reason ?? ""] ?? selection.reason} (recorded {cellText(selection.start)}–{cellText(selection.end)}).</p>;
  }
  const cell = record.cells.find((item) => item.column === selection.text!.column);
  const text = cell?.storage_class === "text" ? cell.exact : null;
  if (typeof text !== "string") return null;
  const { start, end } = selection.utf16;
  const before = text.slice(Math.max(0, start - EXCERPT), start), selected = text.slice(start, end), after = text.slice(end, end + EXCERPT);
  return <figure className="reading-selection" data-selection="available">
    <blockquote className="reading-excerpt">{start > EXCERPT && "…"}{before}<mark>{selected}</mark>{after}{end + EXCERPT < text.length && "…"}</blockquote>
    <figcaption className="source-note">characters {selection.code_points!.start}–{selection.code_points!.end} of {selection.code_points!.length} in {" "}
      {selection.text.backing ? <BackingRow backing={selection.text.backing} onOpenRow={onOpenRow} /> : selection.text.column}</figcaption>
  </figure>;
}

// ---- From a Source row: what it backs under the reading ------------------------------

export function BackedBy({ client, reading, record, onOpen }: {
  client: ReadingClient; reading: ReadingSummary; record: string; onOpen: (subject: ThingSubject) => void;
}) {
  const load = useCallback((signal: AbortSignal) => client.backed(reading.reading_id, record, signal), [client, reading.reading_id, record]);
  const result = useSourceRead(load, undefined, reading.state === "accepted");
  const things = useMemo(() => result?.data?.things.filter((item) => item.thing.id) ?? [], [result?.data]);
  if (reading.state !== "accepted" || !result) return null;
  if (result.error) return <Problem error={result.error} onRetry={result.retry} />;
  if (!result.data || !things.length) return null;
  return <section className="reading-backed" data-backed aria-label={`in ${reading.name}`}>
    <h3 className="reading-heading">in {reading.name}</h3>
    <p className="source-note">This row is {things.map((item, i): ReactNode => <span key={item.thing.id}>{i > 0 && " and "}
      <button type="button" className="source-reach" data-backed-thing onClick={() => onOpen(subjectOf(item.thing)!)}>{thingName(item.thing)}</button>
      {!thingName(item.thing).startsWith(`${item.thing.concept} `) && <small> ({item.thing.concept})</small>}</span>)}.</p>
  </section>;
}

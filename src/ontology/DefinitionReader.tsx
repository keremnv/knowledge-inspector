/**
 * One definition, read: a concept, a link between two, or a table. In a fixed
 * order: what it is, its properties, what it links to, some of its things, and
 * always, last, where it is read from.
 */
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { ReadingClient, ReadingRelationship, ReadingSummary } from "../api/reading";
import type { SourceReadError } from "../api/sourceClient";
import { markLook } from "../design/language";
import { ReaderAction, ReaderActions, ReaderContent, ReaderHeader } from "../panels/ReaderChrome";
import { Problem } from "../source/SourceDetails";
import { useSourceScroll, type SourceScrollPosition } from "../source/SourcePanel";
import { originText, thingName, verbalization } from "../source/SourceReading";
import { useSourceRead } from "../source/useSourceRead";
import { Sign } from "../ui/Sign";
import { amountOf, kindsText, signOf } from "./Catalogue";
import { broaderOf, linksBetween, narrowerOf, propertiesOf, type Concept, type Definitions, type Link } from "./definitions";
import { isShown, tableMark, tableOf, type WorkingSet } from "./workingSet";

/** How many of its things are shown: enough to see what they are like. */
const SOME = 5;

/** The panel this is read in: how to leave it, and where in it a person had got to. */
export type ReaderPlace = { onClose: () => void; onBack?: () => void; scroll: SourceScrollPosition };
const Place = createContext<ReaderPlace | null>(null);
export const ReaderPlaceProvider = Place.Provider;

function Panel({ title, kind, meta, children }: { title: string; kind?: string; meta?: string; children: ReactNode }) {
  const { onClose, onBack, scroll } = useContext(Place)!;
  const viewport = useSourceScroll(scroll);
  return <><ReaderHeader title={title} kind={kind} meta={meta} onBack={onBack} onClose={onClose} />
    <ReaderContent className="source-reader-body definition-reader" {...viewport}>{children}</ReaderContent></>;
}

export function DefinitionReader({ definitions, set, id, client, reading, onChoose, onPlace, onRemove, onTables, onLine, onFailure }: {
  definitions: Definitions; set: WorkingSet; id: string;
  client: ReadingClient; reading: string;
  /** Read another definition; it is placed if it is not there. */
  onChoose: (id: string) => void;
  onPlace: (id: string) => void;
  onRemove: (id: string) => void;
  onTables: (concept: string) => void;
  /** Hide a link's line, or show it again. */
  onLine: (link: string) => void;
  onFailure: (error: SourceReadError) => void;
}) {
  const concept = definitions.concepts.get(id), table = tableOf(id), link = definitions.links.find((item) => item.id === id);
  const go = (target: string, label = target) => <button type="button" className="source-reach definition-reach" onClick={() => onChoose(target)}>{label}</button>;
  /** The ontology's own sentence, with the other concepts in it as ways to them. */
  const sentence = ({ relationship, from, to }: Link, self: number) => verbalization(relationship, self).map((part, i) => {
    if (typeof part === "string") return <span key={i}>{part}</span>;
    // The ontology's words, with the concepts this link joins in them.
    const role = { ...relationship.roles[part], concept: part ? to : from }, known = definitions.concepts.has(role.concept);
    // A role named after the link itself says nothing more.
    const words = role.name && role.name !== relationship.id.split(".").slice(1).join(".") ? `${role.concept} (${role.name})` : role.concept;
    return <span key={i}>{role.concept === ANYTHING ? "anything" : part === self || !known ? words : go(role.concept, words)}</span>;
  });
  if (concept) {
    const placed = set.at.has(id), folded = !placed && isShown(definitions, set, id);
    const tablesShown = concept.tables.length > 0 && concept.tables.every((name) => set.at.has(tableMark(name)));
    return <>
      <Panel title={id} meta={(definitions.connected ? amountOf(concept) : kindsText(narrowerOf(definitions, id).size)) || undefined}>
        {concept.description && <p>{concept.description}</p>}
        {concept.broader.length > 0 && <p>a kind of {broaderOf(definitions, id).map((kind, i) => <span key={kind}>{i ? " · " : ""}{go(kind)}</span>)}</p>}
        <ConceptGrounding concept={concept} />
        {concept.narrower.length > 0 && <Section title="its kinds"><Few of={concept.narrower}>{(kinds) => <ul className="definition-list">{kinds.map((kind) => {
          const narrower = definitions.concepts.get(kind)!;
          return <li key={kind}><Sign look={signOf(narrower)} />{go(kind)}<small>{definitions.connected ? amountOf(narrower) : kindsText(narrowerOf(definitions, kind).size)}</small></li>;
        })}</ul>}</Few></Section>}
        <Properties definitions={definitions} concept={concept} />
        <Links definitions={definitions} id={id} sentence={sentence} />
        {concept.grounding === "read" && <Some key={id} onFailure={onFailure} client={client} reading={reading} concept={concept} />}
        {definitions.connected && <Section title="read from">{concept.tables.length ? <ul className="definition-list">{concept.tables.map((name) =>
          <li key={name}><Sign look={markLook("table", { face: "listed" })} />{go(tableMark(name), name)}<small>{definitions.tables.get(name)!.columns.length} columns</small></li>)}</ul>
          : <p className="definition-quiet">{concept.grounding === "not connected" ? "No table. The ontology names it, and its mapping does not say where it is recorded."
            : concept.narrower.length ? `No table of its own. Its things are those of ${concept.narrower.join(" and ")}.` : "No table."}</p>}</Section>}
      </Panel>
      <ReaderActions>
        {concept.tables.length > 0 && <ReaderAction onClick={() => onTables(id)}>{tablesShown ? "hide its tables" : "show its tables"}</ReaderAction>}
        {folded ? <ReaderAction onClick={() => onPlace(id)}>open on the canvas</ReaderAction>
          : placed ? <ReaderAction onClick={() => onRemove(id)}>{definitions.foldable.has(id) ? "fold" : "remove"}</ReaderAction>
            : <ReaderAction onClick={() => onPlace(id)}>place on the canvas</ReaderAction>}
      </ReaderActions>
    </>;
  }
  if (table !== null) {
    const read = definitions.tables.get(table);
    const users = new Map<string, string[]>();
    for (const property of [...[...definitions.concepts.values()].flatMap((item) => item.properties), ...definitions.unplaced]) {
      note(users, table, property, ([of]) => property.multiplicity === "OneToOne" ? `identifies ${of}` : `${of} ${property.id.split(".")[1]}`);
    }
    for (const item of definitions.links) if (!item.narrower) note(users, table, item.relationship, ([from, to]) => `${from} ${item.words} ${to}`);
    return <>
      <Panel title={table} kind="table">
        <Section title="gives things to">{read?.concepts.length ? <ul className="definition-list">{read.concepts.map((name) =>
          <li key={name}><Sign look={signOf(definitions.concepts.get(name)!)} />{go(name)}</li>)}</ul> : <p className="definition-quiet">No concept: it records links between things that other tables give.</p>}</Section>
        <Section title="columns the ontology reads"><dl className="source-facts">{read?.columns.map((column) =>
          <div key={column}><dt><code>{column}</code></dt><dd>{(users.get(column) ?? []).join("; ") || "finds the row"}</dd></div>)}</dl></Section>
      </Panel>
      <ReaderActions><ReaderAction onClick={() => set.at.has(id) ? onRemove(id) : onPlace(id)}>{set.at.has(id) ? "remove" : "place on the canvas"}</ReaderAction></ReaderActions>
    </>;
  }
  if (link) return <LinkReader definitions={definitions} set={set} link={link} sentence={sentence} go={go} onLine={onLine} />;
  return <Panel title="reader">{null}</Panel>;
}

function note(users: Map<string, string[]>, table: string, { sources }: ReadingRelationship, say: (concepts: string[]) => string) {
  // The first role finds the row; what the relationship says is in the others.
  for (const source of sources) if (source.table === table) for (const column of source.roles.slice(1).flatMap((role) => role.columns)) {
    const so = users.get(column) ?? [], words = say(source.roles.map((role) => role.concept));
    if (!so.includes(words)) users.set(column, [...so, words]);
  }
}

/** Ossie's own most general concept. A role of it says only that something stands there. */
const ANYTHING = "Any";

/** What stands beside a link: how many there are, or why that is not known. */
const linkAmount = ({ grounding, count }: Link) =>
  grounding === "no data given" ? "" : grounding !== "read" ? "not connected" : count?.toLocaleString("en-US") ?? "";

/** The first of a long list, and the rest when asked: what comes after it should not be pushed out of reach. */
const SHORT = 8;
function Few<T>({ of, children }: { of: readonly T[]; children: (some: readonly T[]) => ReactNode }) {
  const [all, setAll] = useState(false), rest = of.length - SHORT;
  // One or two more are not worth a press.
  if (all || rest < 3) return children(of);
  return <>{children(of.slice(0, SHORT))}<button type="button" className="definition-more" onClick={() => setAll(true)}>{rest} more</button></>;
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="world-reader__section" aria-label={title}><h3>{title}</h3>{children}</section>;

/** Said once, in words, only when the count beside the name cannot say it. */
function ConceptGrounding({ concept }: { concept: Concept }) {
  if (concept.grounding === "read" || !concept.tables.length) return null;
  return <p className="definition-quiet">Its table could not be read, so how many there are is not known.</p>;
}

function Properties({ definitions, concept }: { definitions: Definitions; concept: Concept }) {
  const properties = propertiesOf(definitions, concept.id);
  if (!properties.length) return null;
  return <PropertyList title="properties" of={concept.id} properties={properties} quiet={concept.grounding === "no data given"} />;
}

function PropertyList({ title, of, properties, quiet, children }: { title: string; of: string; properties: readonly { property: ReadingRelationship; from: string | null }[]; quiet: boolean; children?: ReactNode }) {
  return <Section title={title}>{children}<Few key={of} of={properties}>{(some) => <dl className="source-facts">{some.map(({ property, from: whose }) => {
    // Where this one's is read, not where every kind's is.
    const mine = property.sources.filter((source) => source.roles[0].concept === of);
    const from = (mine.length ? mine : property.sources).map(({ table, roles }) => roles.slice(1).flatMap((role) => role.columns.map((column) => `${table}.${column}`)).join(", ")).join(", ");
    return <div key={property.id}><dt>{property.id.split(".").slice(1).join(".")}{whose && <small> as {whose}</small>}</dt>
      <dd>{property.roles.slice(1).map((role) => role.concept === ANYTHING ? "anything" : role.concept).join(", ")}{from ? <small><code>{from}</code></small> : !quiet && <small>not connected</small>}</dd></div>;
  })}</dl>}</Few></Section>;
}

function Links({ definitions, id, sentence }: { definitions: Definitions; id: string; sentence: (link: Link, self: number) => ReactNode }) {
  const touching = (name: string) => definitions.links.flatMap((link) => [
    ...(link.from === name ? [{ link, self: 0 }] : []), ...(link.to === name && link.from !== name ? [{ link, self: 1 }] : [])]);
  const all = touching(id), exact = new Set(all.flatMap(({ link, self }) => link.narrower ? [`${link.relationship.id}:${self}`] : []));
  // Where the data says which kinds it links to, what was declared of the broad kind is only their sum.
  const own = all.filter(({ link, self }) => link.narrower || !exact.has(`${link.relationship.id}:${self}`)), here = new Set(own.map(({ link }) => link.relationship.id));
  // What its broader kinds link to is its own too, unless the data already says how it is for this one.
  const inherited = broaderOf(definitions, id).flatMap((broader) => touching(broader).filter(({ link }) => !link.narrower && !here.has(link.relationship.id)).map((item) => ({ ...item, from: broader })));
  if (!own.length && !inherited.length) return null;
  // What leads to data comes first: the rest is what the ontology says and nothing here records.
  const inOrder = [...own, ...inherited].sort((a, b) => Number(b.link.grounding === "read") - Number(a.link.grounding === "read"));
  const line = ({ link, self, from }: { link: Link; self: number; from?: string }) => <li key={`${link.id}:${self}:${from ?? ""}`}><span className="definition-sentence">{sentence(link, self)}</span>
      <small>{[linkAmount(link), from && `as ${from}`].filter(Boolean).join(" · ")}</small></li>;
  return <Section title="links"><Few key={id} of={inOrder}>{(some) => <ul className="definition-list definition-list--sentences">{some.map(line)}</ul>}</Few></Section>;
}

/** A few of its things, by name: what a definition is about is easiest to see from them. */
function Some({ client, reading, concept, onFailure }: { client: ReadingClient; reading: string; concept: Concept; onFailure: (error: SourceReadError) => void }) {
  const load = useCallback((signal: AbortSignal) => client.things(reading, concept.id, SOME, 0, signal), [client, reading, concept.id]);
  const things = useSourceRead(load, onFailure);
  if (things?.error) return <Section title="some of them"><Problem error={things.error} onRetry={things.retry} /></Section>;
  if (!things?.data?.things.length) return null;
  return <Section title={concept.count !== null && concept.count <= SOME ? "all of them" : "some of them"}><ul className="definition-list">{things.data.things.map((thing, i) =>
    <li key={thing.id ?? i}><Sign look={markLook("thing")} /><span>{thingName(thing)}</span><small>{thing.concept !== concept.id ? thing.concept : ""}</small></li>)}</ul></Section>;
}

function LinkReader({ definitions, set, link, sentence, go, onLine }: { definitions: Definitions; set: WorkingSet; link: Link; sentence: (link: Link, self: number) => ReactNode; go: (id: string, label?: string) => ReactNode; onLine: (link: string) => void }) {
  const { relationship } = link, sources = relationship.sources.filter((source) => !link.narrower || source.roles[0].concept === link.from && source.roles[1].concept === link.to);
  // They share its line, where only their names tell them apart.
  const beside = linksBetween(definitions, link.from, link.to).filter((other) => other.id !== link.id && (link.narrower || !other.narrower));
  const drawn = set.at.has(link.from) && set.at.has(link.to), hidden = set.hidden.has(link.id);
  const one = relationship.multiplicity === "ManyToOne" || relationship.multiplicity === "OneToOne";
  return <>
    <Panel title={link.words} kind="link" meta={linkAmount(link) || undefined}>
      <ul className="definition-list definition-list--sentences">
        <li><span className="definition-sentence">{sentence(link, 0)}</span></li>
        {relationship.verbalizations.length > 1 && <li><span className="definition-sentence">{sentence(link, 1)}</span></li>}</ul>
      {relationship.description && <p>{relationship.description}</p>}
      {link.narrower && <p>declared as {go(relationship.roles[0].concept)} {link.words} {go(relationship.roles[1].concept)}</p>}
      <p className="definition-quiet">{!relationship.multiplicity ? "The ontology does not say how many there can be." : one ? `Each ${link.from} has at most one.` : `A ${link.from} can have several, and so can a ${link.to}.`}</p>
      {link.grounding !== "no data given" && <Section title="read from">{sources.length ? <ul className="definition-list">{sources.map(({ table, columns }, i) =>
        <li key={i}><Sign look={markLook("table", { face: "listed" })} />{go(tableMark(table), table)}<small><code>{columns.join(", ")}</code></small></li>)}</ul>
        : <p className="definition-quiet">No table. The ontology names this link, and its mapping does not say where it is recorded.</p>}</Section>}
      {beside.length > 0 && <Section title={link.from === link.to ? `other links of ${link.from} to itself` : `other links between ${link.from} and ${link.to}`}><Few key={link.id} of={beside}>{(some) =>
        <ul className="definition-list">{some.map((other) => <li key={other.id}>{go(other.id, `${other.from} ${other.words} ${other.to}`)}<small>{linkAmount(other)}</small></li>)}</ul>}</Few></Section>}
    </Panel>
    {drawn && <ReaderActions><ReaderAction onClick={() => onLine(link.id)}>{hidden ? "show its line" : "hide its line"}</ReaderAction></ReaderActions>}
  </>;
}

/** What is open, while nothing on it is selected: whose account of the data this is, and how much of it reaches the data. */
export function OntologyReader({ reading, definitions }: { reading: ReadingSummary; definitions: Definitions }) {
  // Recorded for something, one has found its place: it is read with that.
  const unplaced = definitions.unplaced.filter((property) => !property.sources.length).map((property) => ({ property, from: null }));
  const concepts = [...definitions.concepts.values()], amount = (grounding: Concept["grounding"]) => concepts.filter((concept) => concept.grounding === grounding).length;
  const rows: [string, number][] = [["concepts", concepts.length], ["links between them", definitions.links.filter((link) => !link.narrower).length], ["properties", concepts.reduce((sum, concept) => sum + concept.properties.length, 0)],
    ["tables they are read from", definitions.tables.size], ["not connected to data", amount("not connected")], ["can't be read", amount("cannot be read")]];
  return <>
    <Panel title={reading.name} meta={originText(reading)}>
      {reading.description && <p>{reading.description}</p>}
      <Section title="what it holds"><dl className="source-facts">{rows.filter(([, count], i) => count || i < 2).map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl></Section>
      {unplaced.length > 0 && <PropertyList title="properties of nothing in particular" of="unplaced" properties={unplaced} quiet={!definitions.connected}>
        <p className="definition-quiet">The ontology does not say which concepts have these.</p></PropertyList>}
      {!definitions.connected && <Section title="its data"><p className="definition-quiet">None was given. This is an ontology on its own: nothing says where its things are recorded.</p></Section>}
      <Section title="whose account this is"><p className="definition-quiet">{reading.origin.note ?? originText(reading)}</p></Section>
    </Panel>
  </>;
}

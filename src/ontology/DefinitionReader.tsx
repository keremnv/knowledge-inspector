/**
 * One definition, read: a concept, a link between two, a table, a join or a
 * metric. In a fixed order: what it is, what tells one from another, its
 * properties, what it links to, some of its things, where it comes from, and
 * what was written about it. "Read from" is said where a database was read, and
 * "comes from" where the files say so and nothing was checked.
 */
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { OssieField, OssieNotes, OssieProblem, OssieSet } from "../api/ossie";
import type { ReadingClient, ReadingDiagnostic, ReadingRelationship } from "../api/reading";
import type { SourceReadError } from "../api/sourceClient";
import { markLook } from "../design/language";
import { ReaderAction, ReaderActions, ReaderContent, ReaderHeader } from "../panels/ReaderChrome";
import { Problem } from "../source/SourceDetails";
import { useSourceScroll, type SourceScrollPosition } from "../source/SourcePanel";
import { originText, thingName, verbalization } from "../source/SourceReading";
import { useSourceRead } from "../source/useSourceRead";
import { Data } from "../ui/Data";
import { Sign } from "../ui/Sign";
import { amountOf, kindsText, signOf } from "./Catalogue";
import { broaderOf, linksBetween, narrowerOf, propertiesOf, type Concept, type Definitions, type Link, type Metric, type TableJoin } from "./definitions";
import { isDrawn, isShown, joinWords, PLAIN_WORDS, plainLine, tableMark, tableOf, type PlainLine, type WorkingSet } from "./workingSet";

/** How many of its things are shown: enough to see what they are like. */
const SOME = 5;

/** The panel this is read in: how to leave it, and where in it a person had got to. */
export type ReaderPlace = { onClose: () => void; onBack?: () => void; scroll: SourceScrollPosition };
const Place = createContext<ReaderPlace | null>(null);
export const ReaderPlaceProvider = Place.Provider;

function Panel({ title, titleIsData, kind, meta, metaIsData, children }: { title: string; titleIsData?: boolean; kind?: string; meta?: string; metaIsData?: boolean; children: ReactNode }) {
  const { onClose, onBack, scroll } = useContext(Place)!;
  const viewport = useSourceScroll(scroll);
  return <><ReaderHeader title={title} titleIsData={titleIsData} kind={kind} meta={meta} metaIsData={metaIsData} onBack={onBack} onClose={onClose} />
    <ReaderContent className="source-reader-body definition-reader" {...viewport}>{children}</ReaderContent></>;
}

export function DefinitionReader({ definitions, set, id, client, reading, onChoose, onPlace, onRemove, onTables, onLine, onFailure }: {
  definitions: Definitions; set: WorkingSet; id: string;
  /** The data they are of, to show some of it. Null where there are only files. */
  client: ReadingClient; reading: string | null;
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
  const go = (target: string, label = target) => <button type="button" className="source-reach definition-reach" onClick={() => onChoose(target)}>{tableOf(target) !== null || definitions.joins.some((join) => join.id === target) ? <Data>{label}</Data> : label}</button>;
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
      <Panel title={id} meta={(definitions.counted ? amountOf(concept) : kindsText(narrowerOf(definitions, id).size)) || undefined} metaIsData={definitions.counted}>
        {concept.description && <p>{concept.description}</p>}
        {concept.broader.length > 0 && <p>a kind of {broaderOf(definitions, id).map((kind, i) => <span key={kind}>{i ? " · " : ""}{go(kind)}</span>)}</p>}
        <ConceptGrounding concept={concept} />
        <Identity definitions={definitions} concept={concept} />
        {concept.narrower.length > 0 && <Section title="its kinds"><Few of={concept.narrower}>{(kinds) => <ul className="definition-list">{kinds.map((kind) => {
          const narrower = definitions.concepts.get(kind)!;
          return <li key={kind}><Sign look={signOf(narrower)} />{go(kind)}<small>{definitions.counted ? <Data>{amountOf(narrower)}</Data> : kindsText(narrowerOf(definitions, kind).size)}</small></li>;
        })}</ul>}</Few></Section>}
        <Properties definitions={definitions} concept={concept} />
        <Links definitions={definitions} id={id} sentence={sentence} />
        {concept.grounding === "read" && reading && <Some key={id} onFailure={onFailure} client={client} reading={reading} concept={concept} />}
        {concept.derivedBy.length > 0 && <Section title="worked out by a rule"><Written lines={concept.derivedBy} /></Section>}
        {definitions.connected && (concept.tables.length > 0 || !concept.derivedBy.length) && <Section title={comesFrom(definitions)}>{concept.tables.length ? <ul className="definition-list">{concept.tables.map((name) =>
          <li key={name}><Sign look={markLook("table", { face: "listed" })} />{go(tableMark(name), name)}<small>{definitions.tables.get(name)!.columns.length} columns</small></li>)}</ul>
          : <p className="definition-quiet">{concept.grounding === "not connected" ? "No table. The mapping does not say where it is recorded."
            : concept.narrower.length ? `No table of its own. Its things are those of its kinds.` : "No table."}</p>}</Section>}
        {concept.requires.length > 0 && <Section title="what must hold"><Written lines={concept.requires} /></Section>}
        {concept.iri && <Section title="its address"><p className="definition-quiet definition-address"><Data>{concept.iri}</Data></p></Section>}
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
    const read = definitions.tables.get(table), dataset = read?.dataset ?? null;
    const touching = definitions.joins.filter((join) => join.from === table || join.to === table);
    const measured = [...definitions.metrics.values()].filter((metric) => metric.datasets.includes(table));
    const key = new Set(dataset?.primary_key), unique = (dataset?.unique_keys ?? []).filter((one) => one.length !== key.size || one.some((name) => !key.has(name))).map((one) => one.join(", "));
    const users = new Map<string, string[]>();
    for (const property of [...[...definitions.concepts.values()].flatMap((item) => item.properties), ...definitions.unplaced]) {
      note(users, table, property, ([of]) => property.multiplicity === "OneToOne" ? `identifies ${of}` : `${of} ${property.id.split(".")[1]}`);
    }
    for (const item of definitions.links) if (!item.narrower) note(users, table, item.relationship, ([from, to]) => `${from} ${item.words} ${to}`);
    return <>
      <Panel title={table} titleIsData kind="table">
        {dataset?.description && <p>{dataset.description}</p>}
        {dataset?.source && dataset.source !== table && (dataset.query ? <Section title="a query"><Written lines={[dataset.source]} /></Section>
          : <p className="definition-quiet definition-address"><Data>{dataset.source}</Data></p>)}
        {definitions.concepts.size > 0 && <Section title="gives things to">{read?.concepts.length ? <ul className="definition-list">{read.concepts.map((name) =>
          <li key={name}><Sign look={signOf(definitions.concepts.get(name)!)} />{go(name)}</li>)}</ul> : <p className="definition-quiet">{users.size ? "No concept: it records links between things that other tables give." : "No concept. The mapping does not use this table."}</p>}</Section>}
        <Section title={dataset ? "columns" : "columns the ontology reads"}><dl className="source-facts">{read?.columns.map((column) => {
          const field = dataset?.fields.find((item) => item.name === column);
          return <div key={column}><dt><code>{field?.column ?? column}</code></dt>
            <dd>{field ? <Field field={field} keyed={key.has(column)} used={users.get(column) ?? []} /> : (users.get(column) ?? []).join("; ") || "finds the row"}</dd></div>;
        })}</dl></Section>
        {unique.length > 0 && <Section title="also unique"><Written lines={unique} /></Section>}
        {touching.length > 0 && <Section title="joins"><ul className="definition-list">{touching.map((join) => {
          const other = join.from === table ? join.to : join.from;
          return <li key={join.id}><Sign look={markLook("table", { face: "listed" })} />{go(tableMark(other), other)}<small>{go(join.id, joinWords(join))}</small></li>;
        })}</ul></Section>}
        {measured.length > 0 && <Section title="metrics"><ul className="definition-list">{measured.map((metric) => <li key={metric.id}>{go(metric.id, metric.display_name ?? metric.name)}</li>)}</ul></Section>}
        <Notes notes={dataset?.notes ?? null} />
      </Panel>
      <ReaderActions><ReaderAction onClick={() => set.at.has(id) ? onRemove(id) : onPlace(id)}>{set.at.has(id) ? "remove" : "place on the canvas"}</ReaderAction></ReaderActions>
    </>;
  }
  if (link) return <LinkReader definitions={definitions} set={set} link={link} sentence={sentence} go={go} onLine={onLine} />;
  const join = definitions.joins.find((item) => item.id === id), metric = definitions.metrics.get(id);
  if (join) return <JoinReader definitions={definitions} set={set} join={join} go={go} onLine={onLine} />;
  if (metric) return <MetricReader set={set} metric={metric} go={go} onTables={() => onTables(id)} />;
  const plain = plainLine(definitions, id);
  if (plain) return <PlainReader definitions={definitions} set={set} line={plain} go={go} onLine={onLine} />;
  return <Panel title="reader">{null}</Panel>;
}

/** A line that says the one thing all of its type say: that this is a kind of that, or comes from it. */
function PlainReader({ definitions, set, line, go, onLine }: { definitions: Definitions; set: WorkingSet; line: PlainLine; go: (id: string, label?: string) => ReactNode; onLine: (line: string) => void }) {
  const drawn = set.at.has(line.from) && set.at.has(line.to);
  return <>
    <Panel title={PLAIN_WORDS[line.is]} kind="line">
      <p>{go(line.from)} {line.is === "mapping" ? definitions.counted ? "is read from" : "comes from" : "is a kind of"} {go(line.to, tableOf(line.to) ?? line.to)}</p>
    </Panel>
    {drawn && <ReaderActions><ReaderAction onClick={() => onLine(line.id)}>{isDrawn(definitions, set, line.id) ? "hide its line" : "show its line"}</ReaderAction></ReaderActions>}
  </>;
}

/** Whether a database was read, in the two words it takes. */
const comesFrom = ({ counted }: Definitions) => counted ? "read from" : "comes from";

/** Something as the file has it: a rule, a query, a key. */
const Written = ({ lines }: { lines: readonly string[] }) => <>{lines.map((line, i) => <pre key={i} className="definition-written">{line}</pre>)}</>;

/** What tells one of them from another: its own properties, or things it links to. */
function Identity({ definitions, concept }: { definitions: Definitions; concept: Concept }) {
  // A kind with nothing said of it is told apart as its broader kind is.
  const whose = concept.identifiedBy.length ? concept : broaderOf(definitions, concept.id).map((name) => definitions.concepts.get(name)!).find((broader) => broader.identifiedBy.length);
  if (!whose) return null;
  const names = whose.identifiedBy.map((name) => name.split(".").at(-1)!);
  return <p>told apart by <span className="definition-names">{names.join(" and ")}</span>{whose !== concept && `, as every ${whose.id} is`}</p>;
}

/** One column of a table a semantic model describes: its type, what it is for, and how it is worked out when it is more than a column. */
function Field({ field, keyed, used }: { field: OssieField; keyed: boolean; used: readonly string[] }) {
  const name = field.display_name ?? field.label;
  const said = (field.datatype || keyed) && <>{field.datatype && <Data>{field.datatype}</Data>}{keyed && (field.datatype ? " · key" : "key")}</>;
  const [first, ...rest] = [said, name && name !== field.name ? name : null, field.description, ...used].filter(Boolean);
  return <>{first}{field.column === null && field.expression && field.expression !== field.name && <small><code>{field.expression}</code></small>}{rest.map((line, i) => <small key={i}>{line}</small>)}</>;
}

/** What a model tells an agent about something is worth a person's reading too. */
function Notes({ notes }: { notes: OssieNotes | null }) {
  if (!notes) return null;
  return <Section title="notes">{notes.instructions && <p className="definition-quiet">{notes.instructions}</p>}
    {notes.synonyms.length > 0 && <p className="definition-quiet">also called {notes.synonyms.join(", ")}</p>}
    {notes.examples.map((example, i) => <p key={i} className="definition-quiet">{example}</p>)}</Section>;
}

const HOW_MANY: Record<string, (join: { from: ReactNode; to: ReactNode }) => ReactNode> = {
  ManyToOne: ({ from, to }) => <>Each row of {from} has at most one row of {to}.</>,
  OneToMany: ({ from, to }) => <>Each row of {to} has at most one row of {from}.</>,
  OneToOne: ({ from, to }) => <>Each row of {from} has at most one row of {to}, and each row of {to} at most one of {from}.</>,
  ManyToMany: ({ from, to }) => <>A row of {from} can have several rows of {to}, and the other way round.</>,
};

function JoinReader({ definitions, set, join, go, onLine }: { definitions: Definitions; set: WorkingSet; join: TableJoin; go: (id: string, label?: string) => ReactNode; onLine: (join: string) => void }) {
  const drawn = set.at.has(tableMark(join.from)) && set.at.has(tableMark(join.to));
  return <>
    <Panel title={joinWords(join)} titleIsData kind="join">
      <p>{go(tableMark(join.from), join.from)} to {go(tableMark(join.to), join.to)}</p>
      <Section title="where these are the same"><dl className="source-facts">{join.from_columns.map((column, i) =>
        <div key={i}><dt><code>{column}</code></dt><dd><code>{join.to_columns[i]}</code></dd></div>)}</dl></Section>
      {/* Left out, the format reads it as many to one: that is its rule and not something the file says. */}
      <p className="definition-quiet">{HOW_MANY[join.cardinality]?.({ from: <Data>{join.from}</Data>, to: <Data>{join.to}</Data> })}{!join.stated && " (Not stated: this is what the format takes it to mean.)"}</p>
      <Notes notes={join.notes} />
    </Panel>
    {drawn && <ReaderActions><ReaderAction onClick={() => onLine(join.id)}>{isDrawn(definitions, set, join.id) ? "hide its line" : "show its line"}</ReaderAction></ReaderActions>}
  </>;
}

function MetricReader({ set, metric, go, onTables }: { set: WorkingSet; metric: Metric; go: (id: string, label?: string) => ReactNode; onTables: () => void }) {
  const placed = metric.datasets.every((table) => set.at.has(tableMark(table)));
  return <>
    <Panel title={metric.display_name ?? metric.name} kind="metric" meta={metric.datatype ?? undefined} metaIsData>
      {metric.description && <p>{metric.description}</p>}
      {metric.expression && <Section title={metric.dialect ? `worked out in ${metric.dialect}` : "worked out as"}><Written lines={[metric.expression]} /></Section>}
      {metric.datasets.length > 0 && <Section title="from"><ul className="definition-list">{metric.datasets.map((table) =>
        <li key={table}><Sign look={markLook("table", { face: "listed" })} />{go(tableMark(table), table)}</li>)}</ul></Section>}
      <Notes notes={metric.notes} />
    </Panel>
    {metric.datasets.length > 0 && <ReaderActions><ReaderAction onClick={onTables}>{placed ? "hide its tables" : "show its tables"}</ReaderAction></ReaderActions>}
  </>;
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
  grounding === "no data given" || grounding === "written" ? "" : grounding !== "read" ? "not connected" : count?.toLocaleString("en-US") ?? "";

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
  if (concept.namedOnly) return <p className="definition-quiet">Only the mapping names it. The ontology that says what it is was not among the files.</p>;
  if (concept.grounding !== "cannot be read" || !concept.tables.length) return null;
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
    const from = [...new Set((mine.length ? mine : property.sources).flatMap(({ table, roles }) => roles.slice(1).flatMap((role) => role.columns.map((column) => `${table}.${column}`))))].join(", ");
    const rule = property.derived_by?.length ? property.derived_by.join(" or ") : null;
    return <div key={property.id}><dt>{property.id.split(".").slice(1).join(".")}{whose && <small> as {whose}</small>}</dt>
      <dd>{property.roles.slice(1).map((role) => role.concept === ANYTHING ? "anything" : role.concept).join(", ")}{from ? <small><code>{from}</code></small> : rule ? <small>by a rule: <code>{rule}</code></small> : !quiet && <small><Data>not connected</Data></small>}</dd></div>;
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
  const leads = ({ link }: { link: Link }) => Number(link.grounding === "read" || link.grounding === "written");
  const inOrder = [...own, ...inherited].sort((a, b) => leads(b) - leads(a));
  const line = ({ link, self, from }: { link: Link; self: number; from?: string }) => <li key={`${link.id}:${self}:${from ?? ""}`}><span className="definition-sentence">{sentence(link, self)}</span>
      <small>{linkAmount(link) && <Data>{linkAmount(link)}</Data>}{linkAmount(link) && from && " · "}{from && `as ${from}`}</small></li>;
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
  const drawn = set.at.has(link.from) && set.at.has(link.to), hidden = !isDrawn(definitions, set, link.id);
  const one = relationship.multiplicity === "ManyToOne" || relationship.multiplicity === "OneToOne";
  return <>
    <Panel title={link.words} kind="link" meta={linkAmount(link) || undefined} metaIsData>
      <ul className="definition-list definition-list--sentences">
        <li><span className="definition-sentence">{sentence(link, 0)}</span></li>
        {relationship.verbalizations.length > 1 && <li><span className="definition-sentence">{sentence(link, 1)}</span></li>}</ul>
      {relationship.description && <p>{relationship.description}</p>}
      {link.narrower && <p>declared as {go(relationship.roles[0].concept)} {link.words} {go(relationship.roles[1].concept)}</p>}
      <p className="definition-quiet">{!relationship.multiplicity ? "The ontology does not say how many there can be." : one ? `Each ${link.from} has at most one.` : `A ${link.from} can have several, and so can a ${link.to}.`}</p>
      {relationship.derived_by && relationship.derived_by.length > 0 && <Section title="worked out by a rule"><Written lines={relationship.derived_by} /></Section>}
      {link.grounding !== "no data given" && (sources.length > 0 || !relationship.derived_by?.length) && <Section title={comesFrom(definitions)}>{sources.length ? <ul className="definition-list">{sources.map(({ table, columns }, i) =>
        <li key={i}><Sign look={markLook("table", { face: "listed" })} />{go(tableMark(table), table)}<small><code>{columns.join(", ")}</code></small></li>)}</ul>
        : <p className="definition-quiet">No table. The mapping does not say where it is recorded.</p>}</Section>}
      {relationship.requires && relationship.requires.length > 0 && <Section title="what must hold"><Written lines={relationship.requires} /></Section>}
      {beside.length > 0 && <Section title={link.from === link.to ? `other links of ${link.from} to itself` : `other links between ${link.from} and ${link.to}`}><Few key={link.id} of={beside}>{(some) =>
        <ul className="definition-list">{some.map((other) => <li key={other.id}>{go(other.id, `${other.from} ${other.words} ${other.to}`)}<small><Data>{linkAmount(other)}</Data></small></li>)}</ul>}</Few></Section>}
    </Panel>
    {drawn && <ReaderActions><ReaderAction onClick={() => onLine(link.id)}>{hidden ? "show its line" : "hide its line"}</ReaderAction></ReaderActions>}
  </>;
}

/** A code from the service as words, with what it is about. */
const problemText = ({ code, detail }: OssieProblem) => `${code.replaceAll("_", " ")}${detail ? `: ${detail}` : ""}`;

/** What is open, while nothing on it is selected: whose account this is, which files it is in, and what is not there. */
export function OntologyReader({ files, definitions, database, refused, elsewhere }: {
  files: OssieSet; definitions: Definitions;
  /** Whether a database is open beside them. */
  database: boolean;
  /** Why an open database could not be read with it, when it could not. */
  refused: readonly ReadingDiagnostic[];
  /** Files given with it that say nothing KI can read. */
  elsewhere: readonly OssieProblem[];
}) {
  // Recorded for something, one has found its place: it is read with that.
  const unplaced = definitions.unplaced.filter((property) => !property.sources.length).map((property) => ({ property, from: null }));
  const concepts = [...definitions.concepts.values()], amount = (grounding: Concept["grounding"]) => concepts.filter((concept) => concept.grounding === grounding).length;
  const rows: [string, number, boolean?][] = [["concepts", concepts.length, true], ["links between them", definitions.links.filter((link) => !link.narrower).length, concepts.length > 0], ["properties", concepts.reduce((sum, concept) => sum + concept.properties.length, 0)],
    [definitions.counted && !files.datasets.length ? "tables they are read from" : "tables", definitions.tables.size], ["joins between tables", definitions.joins.length], ["metrics", definitions.metrics.size],
    [definitions.counted ? "not connected to data" : "not connected to a table", amount("not connected")], ["can't be read", amount("cannot be read")]];
  const troubles = [...files.problems, ...elsewhere], rules = [...definitions.rules];
  return <>
    <Panel title={files.name} meta={originText(files)}>
      {files.description && <p>{files.description}</p>}
      <Section title="what it holds"><dl className="source-facts">{rows.filter(([, count, always]) => count || always && files.concepts.length).map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl></Section>
      <Section title="files"><dl className="source-facts">{files.files.map((file, i) => <div key={i}><dt>{file.kind}</dt><dd className="definition-address"><Data>{file.file}</Data></dd></div>)}
        {files.missing.map((file, i) => <div key={`missing ${i}`}><dt>{file.kind}</dt><dd>not here<small>the mapping names it: <Data>{file.name}</Data></small></dd></div>)}</dl></Section>
      {!definitions.counted && <Section title="its data"><p className="definition-quiet">{refused.length ? "The database could not be read with these files. What they say is shown as they say it."
        : !definitions.tables.size ? "This is an ontology on its own: nothing says where its things are recorded."
          : `Tables and columns are as these files name them. ${database ? "They do not say enough to read the database with" : "No database is open here"}, so none of it was checked against one.`}</p>
        {refused.length > 0 && <ul className="reading-diagnostics">{refused.map((check, i) => <li key={i}>{problemText(check)} <small>{check.at}</small></li>)}</ul>}</Section>}
      {troubles.length > 0 && <Section title="what KI could not follow"><Few of={troubles}>{(some) => <ul className="reading-diagnostics">{some.map((problem, i) => <li key={i}>{problemText(problem)} <small>{problem.at}</small></li>)}</ul>}</Few></Section>}
      {unplaced.length > 0 && <PropertyList title="properties of nothing in particular" of="unplaced" properties={unplaced} quiet={!definitions.connected}>
        <p className="definition-quiet">The ontology does not say which concepts have these.</p></PropertyList>}
      {(rules.length > 0 || files.requires.length > 0) && <Section title="what must hold">{files.requires.length > 0 && <Written lines={files.requires} />}
        {rules.length > 0 && <dl className="source-facts">{rules.map(([name, lines]) => <div key={name}><dt>{name}</dt><dd><code>{lines.join(" and ")}</code></dd></div>)}</dl>}</Section>}
      <Notes notes={files.notes} />
      {files.origin.note && <Section title="whose account this is"><p className="definition-quiet">{files.origin.note}</p></Section>}
    </Panel>
  </>;
}

/**
 * The definition canvas, a prototype at `/definitions`: what an Ossie ontology
 * defines, explored as KI explores records. A catalogue to find a definition,
 * a canvas to hold several together, a Reader for one. Everything on it comes
 * from the documents given with `--reading`, over this capture.
 *
 * It behaves as the Source workspace does because it is made of the same
 * parts: the canvas, the panels, find and `show` in the bar, Back, Escape and
 * the hide key, and what a refresh brings back.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readingClient, type ReadingClient, type ReadingSummary } from "../api/reading";
import type { SourceContext } from "../api/source";
import { sourceSession, type SourceReadError } from "../api/sourceClient";
import { designVariables } from "../design/css";
import { CanvasFind, type CanvasFindGroup } from "../panels/CanvasFind";
import { chromeDockVars } from "../panels/chrome";
import { Instrument } from "../panels/Instrument";
import { OverlayPanel } from "../panels/Overlay";
import { chromeClass, OVERLAY_RANK, OverlayChromeProvider, useDismissableLayer, useOverlayChrome } from "../panels/overlayChrome";
import { GlowKey, ShowKey, ShowMenu } from "../panels/ShowMenu";
import { TableAction } from "../panels/tableChrome";
import { PageLink } from "../panels/PageLink";
import { useNavigationFocus } from "../panels/useNavigationFocus";
import { useNeighbourGlow } from "../panels/useNeighbourGlow";
import { Loading, Problem } from "../source/SourceDetails";
import type { SourceScrollPosition } from "../source/SourcePanel";
import { originText, useReadingCatalogue } from "../source/SourceReading";
import { stoppedRecovery } from "../source/sourceExplain";
import { SOURCE_DOCK_MIN } from "../source/sourceLayout";
import { useDockLayout } from "../source/useDockLayout";
import { useSourceRead } from "../source/useSourceRead";
import { featureShown, keep, recall } from "../storage";
import { Swap } from "../styles/Swap";
import { usePresence } from "../styles/usePresence";
import { Catalogue } from "./Catalogue";
import { DefinitionReader, OntologyReader, ReaderPlaceProvider } from "./DefinitionReader";
import { readDefinitions, type Definitions } from "./definitions";
import { DrawingCanvas } from "./DrawingCanvas";
import * as canvas from "./workingSet";

export function DefinitionsPage() {
  const session = useSourceRead(sourceSession);
  return <OverlayChromeProvider>{session?.data ? <Ontologies context={session.data} />
    : <Page>{session?.error ? <Problem error={session.error} onRetry={session.retry} /> : <Loading />}</Page>}</OverlayChromeProvider>;
}

const Page = ({ children }: { children: React.ReactNode }) => <main className="source-start" style={designVariables("definitions")}><h1>definitions</h1>{children}</main>;

/** Kept in this tab, for this capture and one ontology of it (`storage.ts`). */
const keyOf = (what: string, context: SourceContext, reading = "") => `ki.definitions.${what}:${context.source_namespace}:${context.capture_digest}${reading && `:${reading}`}`;

type Docks = { tablesOpen: boolean; readerOpen: boolean; primary: "tables" | "reader" };

function Ontologies({ context }: { context: SourceContext }) {
  const client = useMemo(() => readingClient(context), [context]);
  // The database closed, or is not the one that was open: nothing here is known to be so any more.
  const [stopped, setStopped] = useState<SourceReadError | null>(null);
  const onFailure = useCallback((error: SourceReadError) => { if (error.stopsContext) setStopped(error); }, []);
  const readings = useSourceRead(useCallback((signal: AbortSignal) => client.readings(signal), [client]), onFailure);
  const [chosen, setChosen] = useState(() => { const kept = recall("tab", keyOf("ontology", context)); return typeof kept === "string" ? kept : null; });
  useEffect(() => { if (chosen) keep("tab", keyOf("ontology", context), chosen); }, [context, chosen]);
  // Both panels from the start: the Reader introduces the ontology, and what
  // is drawn first is fitted to the canvas they leave.
  const docks = useState<Docks>({ tablesOpen: true, readerOpen: true, primary: "tables" });
  const accepted = readings?.data?.filter((item) => item.state === "accepted") ?? [];
  const reading = accepted.find((item) => item.reading_id === chosen) ?? accepted[0] ?? null;
  const catalogue = useReadingCatalogue(client, reading?.reading_id ?? null);
  const definitions = useMemo(() => catalogue?.data ? readDefinitions(catalogue.data.concepts, catalogue.data.relationships, featureShown("folding")) : null, [catalogue?.data]);
  const error = readings?.error ?? catalogue?.error;
  if (stopped) return <Page><h2>reads stopped</h2><Problem error={stopped} /><p data-stopped-recovery>{stoppedRecovery(stopped)}</p></Page>;
  if (error) return <Page><Problem error={error} onRetry={readings?.error ? readings.retry : catalogue?.retry} /></Page>;
  if (readings?.data && !reading) return <Page>{readings.data.length ? readings.data.map((item) => <div key={item.reading_id}>
    <p>{item.name} was not accepted. Its checks:</p><ul className="reading-diagnostics">{item.diagnostics.map((check, i) => <li key={i}><code>{check.code}</code> {check.detail} <small>{check.at}</small></li>)}</ul></div>)
    : <p>No ontology was given. Open the database with one: <code>ki open DATABASE --reading ONTOLOGY</code></p>}</Page>;
  if (!reading || !definitions) return <Page><Loading /></Page>;
  // One ontology at a time, each with an arrangement of its own.
  return <Workspace key={reading.reading_id} context={context} client={client} reading={reading} definitions={definitions} docks={docks} onFailure={onFailure}
    others={accepted.length > 1 ? accepted : []} onReading={setChosen} />;
}

const FOCUS_TARGETS = {
  readerPanel: "source-reader", tablePanel: "source-tables",
  reader: "#source-reader .motion-swap__is [data-focus-subject]", table: "#source-tables [data-focus-subject]",
  readerReturn: '.source-canvas-find .nodefind__input, #source-tables button[aria-pressed="true"][data-definition], [data-overlay="source-tables"] > .ov__handle',
  tableReturn: '[data-overlay="source-tables"] > .ov__handle',
  fallback: '#source-tables [data-focus-subject], [data-overlay="source-tables"] > .ov__handle',
};

/** How long a passing remark on what is drawn stays. */
const REMARK_MS = 6000;

function Workspace({ context, client, reading, definitions, docks: [docks, setDocks], others, onReading, onFailure }: {
  context: SourceContext; client: ReadingClient; reading: ReadingSummary; definitions: Definitions; docks: [Docks, React.Dispatch<React.SetStateAction<Docks>>];
  others: ReadingSummary[]; onReading: (id: string) => void; onFailure: (error: SourceReadError) => void;
}) {
  const { hidden: chromeHidden } = useOverlayChrome();
  const { stageRef, motionReady, layout, resizeDock } = useDockLayout(docks, (primary) => setDocks((now) => ({ ...now, primary })));
  const aspect = Math.max(0.6, Math.min(2.2, layout.canvas / Math.max(1, window.innerHeight - 120)));
  const setKey = keyOf("canvas", context, reading.reading_id), namesKey = keyOf("names", context);
  const [opening] = useState(() => canvas.takeOut(definitions, recall("tab", setKey)));
  const [set, change] = useState(() => opening ?? canvas.start(definitions, aspect));
  const [names, setNames] = useState(() => recall("tab", namesKey) !== false);
  useEffect(() => keep("tab", setKey, canvas.putAway(set)), [setKey, set]);
  useEffect(() => keep("tab", namesKey, names), [namesKey, names]);
  const [glow, toggleGlow] = useNeighbourGlow();
  /** What was read before, to go back to: the Reader's subjects, not the canvas's states. */
  const [history, setHistory] = useState<readonly (string | null)[]>([]);
  const [reveal, setReveal] = useState<{ id: string; token: number } | null>(null);
  const [arrangeToken, setArrangeToken] = useState(0);
  const bring = (id: string) => setReveal((now) => ({ id, token: (now?.token ?? 0) + 1 }));
  const openReader = () => setDocks((now) => ({ ...now, readerOpen: true, primary: "reader" }));
  /** Read this one from here on. What was being read is remembered. */
  const read = (id: string | null) => { if (id !== set.selected) setHistory((now) => [...now.slice(-63), set.selected]); if (id) openReader(); };
  const look = (id: string | null) => { read(id); change((now) => canvas.select(now, id)); };
  const place = (id: string) => { read(id); change((now) => canvas.place(definitions, now, id)); bring(id); };
  const isLink = (id: string) => definitions.links.some((link) => link.id === id);
  const choose = (id: string) => {
    // A line that was hidden is shown again, or nothing would answer.
    if (isLink(id)) { read(id); change((now) => canvas.select(canvas.unhide(now, id), id)); }
    // One already here is only looked at: a folded item stays on its line.
    else if (canvas.isShown(definitions, set, id)) { look(id); if (set.at.has(id)) bring(id); }
    else place(id);
  };
  const back = () => { change((now) => canvas.select(now, history.at(-1) ?? null)); setHistory((now) => now.slice(0, -1)); };
  const takeOff = (id: string) => set.at.has(id)
    ? change((now) => ({ ...canvas.remove(now, id), selected: definitions.foldable.has(id) ? now.selected : canvas.remove(now, id).selected }))
    : change((now) => canvas.hide(definitions, now, id));
  const toggleLine = (link: string) => change((now) => now.hidden.has(link) ? canvas.unhide(now, link) : { ...canvas.hide(definitions, now, link), selected: now.selected });
  const closeReader = () => setDocks((now) => ({ ...now, readerOpen: false })), closeCatalogue = () => setDocks((now) => ({ ...now, tablesOpen: false }));
  useDismissableLayer(layout.reader.open, OVERLAY_RANK.reader, closeReader);
  useDismissableLayer(layout.tables.open, OVERLAY_RANK.drawer, closeCatalogue);
  const navigation = useNavigationFocus({ reader: set.selected ?? "", table: reading.reading_id, readerOpen: layout.reader.open, tablesOpen: layout.tables.open }, FOCUS_TARGETS);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace" || (event.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (set.selected && (set.at.has(set.selected) || isLink(set.selected))) { event.preventDefault(); takeOff(set.selected); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const drawing = useMemo(() => canvas.drawingOf(definitions, set), [definitions, set.at, set.hidden]);
  const concepts = [...set.at.keys()].filter((id) => canvas.tableOf(id) === null).length;
  const find = useCallback((query: string) => onCanvas(definitions, set, query), [definitions, set.at, set.hidden]);
  // Where the Reader's text was scrolled to, for each thing read.
  const scrolls = useRef(new Map<string, SourceScrollPosition>());
  const scrollOf = (id: string) => scrolls.current.get(id) ?? scrolls.current.set(id, { top: 0, left: 0 }).get(id)!;
  const [remarked, setRemarked] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => setRemarked(true), REMARK_MS); return () => window.clearTimeout(timer); }, []);
  const remark = usePresence(set.began === "most linked" && !remarked), empty = usePresence(!set.at.size);
  const layer = ({ shown }: { shown: boolean }) => ({ className: `motion-layer motion-layer--fade${shown ? " is-in" : ""}`, "aria-hidden": !shown, inert: !shown || undefined });
  const subject = set.selected ?? "";
  return <main {...navigation} className={`product-shell source-workspace definitions-page${chromeHidden ? " is-chrome-hidden" : ""}${motionReady ? " is-motion-ready" : ""}${layout.compact ? " is-compact" : ""}`}
    style={{ ...designVariables("definitions"), ...chromeDockVars({ tablesWidth: layout.tables.width, readerWidth: layout.reader.width }) }}>
    <header className={chromeClass("product-shell__top")}><div className="product-shell__bar">
      <span className="product-shell__workspace">Knowledge Inspector</span><span>definitions</span>
      <div className="product-shell__utils">
        {others.map((item) => <button type="button" key={item.reading_id} aria-pressed={item.reading_id === reading.reading_id} onClick={() => onReading(item.reading_id)}>{item.name}</button>)}
        <PageLink to="/source">source</PageLink></div>
    </div></header>
    <div className="source-stage" ref={stageRef}>
      <section className="source-canvas" tabIndex={-1} aria-label="Definition canvas" data-marks={set.at.size} data-hidden-lines={set.hidden.size}>
        <DrawingCanvas drawing={drawing} depth={set.depth} names={names} glow={glow} standing cameraRoom={`definitions:${context.source_namespace}:${context.capture_digest}:${reading.reading_id}`}
          room="definitions" handleName="__definitionsGraph" selected={set.selected} reveal={reveal} arrangeToken={arrangeToken} insets={layout.camera}
          onSelect={look} onOpen={place} onRemove={takeOff} onMoved={(moved, dropped) => change((now) => canvas.move(now, moved, dropped))} />
        {remark.mounted && <div {...layer(remark)}><p className="source-restore" role="status">the {concepts} linked to the most others, of {definitions.concepts.size}</p></div>}
        {empty.mounted && <div {...layer(empty)} className={`source-quiet ${layer(empty).className}`} style={{ left: layout.left, right: layout.right }}><div className="source-quiet__hidden">
          <h1>choose a definition to place</h1><TableAction onClick={() => change(canvas.start(definitions, aspect))}>start again</TableAction></div></div>}
        <Instrument>
          {set.at.size > 0 && <><div className="instrument__group" role="group" aria-label="find"><CanvasFind find={find} selected={set.selected} onPick={choose} /></div>
            <div className="instrument__group" role="group" aria-label="Arrange"><button type="button" disabled={concepts < 2} title="lay out what is here again"
              onClick={() => { change((now) => canvas.arrangeAgain(definitions, now, aspect)); setArrangeToken((now) => now + 1); }}>arrange</button></div>
            <ShowMenu>
              <ShowKey name="names" on={names} title={names ? "show names on focus only" : "keep names visible"} onToggle={() => setNames(!names)} layer="names" />
              <GlowKey on={glow} onToggle={toggleGlow} />
              {set.hidden.size > 0 && <ShowKey name={`${set.hidden.size} hidden ${set.hidden.size === 1 ? "line" : "lines"}`} on={false} title="show them again" onToggle={() => change((now) => canvas.unhide(now))} layer="hidden-lines" />}
            </ShowMenu></>}
        </Instrument>
      </section>
      <OverlayPanel id="source-tables" title="definitions" open={layout.tables.open} onToggle={(open) => setDocks((now) => ({ ...now, tablesOpen: open, primary: "tables" }))} handleWhen="closed"
        width={layout.tables.width} onWidthChange={(size) => resizeDock("tables", size)} minWidth={SOURCE_DOCK_MIN} maxWidth={layout.tables.maxWidth} reserve={layout.right} flush surface="panel">
        <div className="table source-dock">
          <Catalogue name={reading.name} meta={`${definitions.concepts.size} concepts · ${originText(reading)}`} definitions={definitions}
            shown={(id) => canvas.isShown(definitions, set, id)} selected={set.selected} onChoose={choose} onTakeOff={takeOff}
            onClear={set.at.size ? () => change(canvas.clear()) : null} onClose={closeCatalogue} />
        </div>
      </OverlayPanel>
      <OverlayPanel id="source-reader" side="right" title="reader" open={layout.reader.open} onToggle={(open) => setDocks((now) => ({ ...now, readerOpen: open, primary: "reader" }))} handleWhen="closed"
        width={layout.reader.width} onWidthChange={(size) => resizeDock("reader", size)} minWidth={SOURCE_DOCK_MIN} maxWidth={layout.reader.maxWidth} reserve={layout.left} flush surface="canvas">
        <Swap id={subject} className="motion-swap--fill"><div className="node-reader"><ReaderPlaceProvider value={{ onClose: closeReader, onBack: history.length ? back : undefined, scroll: scrollOf(subject) }}>
          {set.selected ? <DefinitionReader definitions={definitions} set={set} id={set.selected} client={client} reading={reading.reading_id}
            onChoose={choose} onPlace={place} onRemove={takeOff} onTables={(id) => change((now) => canvas.toggleTables(definitions, now, id))} onLine={toggleLine} onFailure={onFailure} />
            : <OntologyReader reading={reading} definitions={definitions} />}
        </ReaderPlaceProvider></div></Swap>
      </OverlayPanel>
    </div>
  </main>;
}

/** What is on the canvas, for find: its marks, what is folded onto its lines, and its links, those hidden too. */
function onCanvas(definitions: Definitions, set: canvas.WorkingSet, query: string): CanvasFindGroup[] {
  const wanted = query.trim().toLowerCase(), matches = (...words: string[]) => !wanted || words.some((word) => word.toLowerCase().includes(wanted));
  const byLabel = (a: { label: string }, b: { label: string }) =>
    Number(b.label.toLowerCase().startsWith(wanted)) - Number(a.label.toLowerCase().startsWith(wanted)) || a.label.localeCompare(b.label);
  const { items, joins } = canvas.drawingOf(definitions, { ...set, hidden: new Map() });
  const marks = [...items.map(({ id, name, is }) => ({ elementId: id, label: name, anchor: is === "table" ? "table" : "" })),
    ...joins.flatMap((join) => join.folded ? [{ elementId: join.id, label: join.folded.name, anchor: "on a line" }] : [])].filter((item) => matches(item.label));
  const lines = joins.filter((join) => join.is === "link" || join.is === "unverified link").filter((join) => matches(join.name ?? "", join.from, join.to)).map((join) => {
    const hidden = set.hidden.has(join.id);
    return { elementId: join.id, label: join.name ?? "", anchor: `${join.from} to ${join.to}${hidden ? " · hidden" : ""}`, hidden };
  });
  return [{ title: "definitions", lines: false, items: marks.sort(byLabel) }, { title: "links", lines: true, items: lines.sort(byLabel) }];
}

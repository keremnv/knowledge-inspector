/**
 * The definition canvas, a prototype at `/definitions`: what an Ossie ontology
 * defines, explored as KI explores records. A catalogue to find a definition,
 * a canvas to hold several together, a Reader for one. Everything on it comes
 * from the documents given with `--reading`, over this capture.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { readingClient, type ReadingClient, type ReadingSummary } from "../api/reading";
import type { SourceContext } from "../api/source";
import { sourceSession } from "../api/sourceClient";
import { designVariables } from "../design/css";
import { chromeDockVars } from "../panels/chrome";
import { Instrument } from "../panels/Instrument";
import { OverlayPanel } from "../panels/Overlay";
import { chromeClass, OverlayChromeProvider } from "../panels/overlayChrome";
import { Loading, Problem } from "../source/SourceDetails";
import { originText, useReadingCatalogue } from "../source/SourceReading";
import { SOURCE_DOCK_MIN } from "../source/sourceLayout";
import { useDockLayout } from "../source/useDockLayout";
import { useSourceRead } from "../source/useSourceRead";
import { Catalogue } from "./Catalogue";
import { DefinitionReader, OntologyReader } from "./DefinitionReader";
import { readDefinitions, type Definitions } from "./definitions";
import { DrawingCanvas } from "./DrawingCanvas";
import * as canvas from "./workingSet";

export function DefinitionsPage() {
  const session = useSourceRead(sourceSession);
  return <OverlayChromeProvider>{session?.data ? <Ontologies context={session.data} />
    : <Page>{session?.error ? <Problem error={session.error} onRetry={session.retry} /> : <Loading />}</Page>}</OverlayChromeProvider>;
}

const Page = ({ children }: { children: React.ReactNode }) => <main className="source-start" style={designVariables("definitions")}><h1>definitions</h1>{children}</main>;

function Ontologies({ context }: { context: SourceContext }) {
  const client = useMemo(() => readingClient(context), [context]);
  const readings = useSourceRead(useCallback((signal: AbortSignal) => client.readings(signal), [client]));
  const [chosen, setChosen] = useState<string | null>(null);
  const accepted = readings?.data?.filter((item) => item.state === "accepted") ?? [];
  const reading = accepted.find((item) => item.reading_id === chosen) ?? accepted[0] ?? null;
  const catalogue = useReadingCatalogue(client, reading?.reading_id ?? null);
  const definitions = useMemo(() => catalogue?.data ? readDefinitions(catalogue.data.concepts, catalogue.data.relationships) : null, [catalogue?.data]);
  const error = readings?.error ?? catalogue?.error;
  if (error) return <Page><Problem error={error} onRetry={readings?.error ? readings.retry : catalogue?.retry} /></Page>;
  if (readings?.data && !reading) return <Page>{readings.data.length ? readings.data.map((item) => <div key={item.reading_id}>
    <p>{item.name} was not accepted. Its checks:</p><ul className="reading-diagnostics">{item.diagnostics.map((check, i) => <li key={i}><code>{check.code}</code> {check.detail} <small>{check.at}</small></li>)}</ul></div>)
    : <p>No ontology was given. Open the database with one: <code>ki open DATABASE --reading ONTOLOGY</code></p>}</Page>;
  if (!reading || !definitions) return <Page><Loading /></Page>;
  // One ontology at a time, each with an arrangement of its own.
  return <Workspace key={reading.reading_id} client={client} reading={reading} definitions={definitions}
    others={accepted.length > 1 ? accepted : []} onReading={setChosen} />;
}

function Workspace({ client, reading, definitions, others, onReading }: {
  client: ReadingClient; reading: ReadingSummary; definitions: Definitions; others: ReadingSummary[]; onReading: (id: string) => void;
}) {
  // Both panels from the start: the Reader introduces the ontology, and what
  // is drawn first is fitted to the canvas they leave.
  const [docks, setDocks] = useState({ tablesOpen: true, readerOpen: true, primary: "tables" as "tables" | "reader" });
  const { stageRef, motionReady, layout, resizeDock } = useDockLayout(docks, (primary) => setDocks((now) => ({ ...now, primary })));
  const aspect = Math.max(0.6, Math.min(2.2, layout.canvas / Math.max(1, window.innerHeight - 120)));
  const [set, change] = useState(() => canvas.start(definitions, aspect));
  const [reveal, setReveal] = useState<{ id: string; token: number } | null>(null);
  const [arrangeToken, setArrangeToken] = useState(0);
  const openReader = () => setDocks((now) => ({ ...now, readerOpen: true, primary: "reader" }));
  const look = (id: string | null) => { change((now) => canvas.select(now, id)); if (id) openReader(); };
  const place = (id: string) => { change((now) => canvas.place(definitions, now, id)); setReveal((now) => ({ id, token: (now?.token ?? 0) + 1 })); openReader(); };
  const choose = (id: string) => {
    // One already here is only looked at: a folded item stays on its line.
    if (canvas.isShown(definitions, set, id)) { look(id); if (set.at.has(id)) setReveal((now) => ({ id, token: (now?.token ?? 0) + 1 })); }
    else place(id);
  };
  const takeOff = (id: string) => change((now) => ({ ...canvas.remove(now, id), selected: definitions.foldable.has(id) ? now.selected : canvas.remove(now, id).selected }));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace" || (event.target as HTMLElement | null)?.closest("input, textarea")) return;
      if (set.selected && set.at.has(set.selected)) { event.preventDefault(); takeOff(set.selected); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const drawing = useMemo(() => canvas.drawingOf(definitions, set), [definitions, set.at]);
  const concepts = [...set.at.keys()].filter((id) => canvas.tableOf(id) === null).length;
  return <main className={`product-shell source-workspace definitions-page${motionReady ? " is-motion-ready" : ""}${layout.compact ? " is-compact" : ""}`}
    style={{ ...designVariables("definitions"), ...chromeDockVars({ tablesWidth: layout.tables.width, readerWidth: layout.reader.width }) }}>
    <header className={chromeClass("product-shell__top")}><div className="product-shell__bar">
      <span className="product-shell__workspace">Knowledge Inspector</span><span>definitions</span>
      <div className="product-shell__utils">
        {others.map((item) => <button type="button" key={item.reading_id} aria-pressed={item.reading_id === reading.reading_id} onClick={() => onReading(item.reading_id)}>{item.name}</button>)}
        <a href="/source">source</a></div>
    </div></header>
    <div className="source-stage" ref={stageRef}>
      <section className="source-canvas" tabIndex={-1} aria-label="Definition canvas" data-marks={set.at.size}>
        <DrawingCanvas drawing={drawing} room="definitions" handleName="__definitionsGraph" selected={set.selected} reveal={reveal} arrangeToken={arrangeToken} insets={layout.camera}
          onSelect={look} onOpen={place} onRemove={takeOff} onMoved={(moved) => change((now) => canvas.move(now, moved))} />
        {set.began === "most linked" && <p className="source-restore" role="status">the {concepts} linked to the most others, of {definitions.concepts.size}</p>}
        {!set.at.size && <div className="source-quiet" style={{ left: layout.left, right: layout.right }}><h1>choose a definition to place</h1></div>}
        <Instrument>
          <div className="instrument__group" role="group" aria-label="Arrange"><button type="button" disabled={concepts < 2} onClick={() => { change((now) => canvas.arrangeAgain(definitions, now, aspect)); setArrangeToken((now) => now + 1); }}>arrange</button></div>
          <div className="instrument__group" role="group" aria-label="Clear">{set.at.size ? <button type="button" onClick={() => change(canvas.clear())}>clear</button>
            : <button type="button" onClick={() => change(canvas.start(definitions, aspect))}>start again</button>}</div>
        </Instrument>
      </section>
      <OverlayPanel id="source-tables" title="definitions" open={layout.tables.open} onToggle={(open) => setDocks((now) => ({ ...now, tablesOpen: open, primary: "tables" }))} handleWhen="closed"
        width={layout.tables.width} onWidthChange={(size) => resizeDock("tables", size)} minWidth={SOURCE_DOCK_MIN} maxWidth={layout.tables.maxWidth} reserve={layout.right} flush surface="panel">
        <div className="table source-dock">
          <Catalogue name={reading.name} meta={`${definitions.concepts.size} concepts · ${originText(reading)}`} definitions={definitions}
            shown={(id) => canvas.isShown(definitions, set, id)} selected={set.selected} onChoose={choose} onTakeOff={takeOff} onClose={() => setDocks((now) => ({ ...now, tablesOpen: false }))} />
        </div>
      </OverlayPanel>
      <OverlayPanel id="source-reader" side="right" title="reader" open={layout.reader.open} onToggle={(open) => setDocks((now) => ({ ...now, readerOpen: open, primary: "reader" }))} handleWhen="closed"
        width={layout.reader.width} onWidthChange={(size) => resizeDock("reader", size)} minWidth={SOURCE_DOCK_MIN} maxWidth={layout.reader.maxWidth} reserve={layout.left} flush surface="canvas">
        <div className="node-reader">
          {set.selected ? <DefinitionReader key={set.selected} definitions={definitions} set={set} id={set.selected} client={client} reading={reading.reading_id}
            onChoose={choose} onPlace={place} onRemove={takeOff} onTables={(id) => change((now) => canvas.toggleTables(definitions, now, id))}
            onClose={() => setDocks((now) => ({ ...now, readerOpen: false }))} />
            : <OntologyReader reading={reading} definitions={definitions} onClose={() => setDocks((now) => ({ ...now, readerOpen: false }))} />}
        </div>
      </OverlayPanel>
    </div>
  </main>;
}

import { Data } from "../ui/Data";
import type { ReactNode } from "react";
import type { SourceCatalogue, SourceCell, SourceColumn, SourceContext, SourceFKDeclaration, SourceFKObservation, SourceIdentity, SourceRecord, SourceRow } from "../api/source";
import { sourceKeyLabel } from "./sourceField";
import { SourceValue } from "./SourceValue";
import { SourceJson } from "./SourceJson";
import { sourceJson } from "./sourceJsonReading";
import { ReaderDisclosure } from "../panels/ReaderDisclosure";
import { TableAction } from "../panels/tableChrome";
import { declarationCause, readFailure, tableCause } from "./sourceExplain";

type Relation = SourceCatalogue["relations"][number];

/**
 * A failed read, said plainly, with its code in the details. Fetch-free:
 * retained Swap snapshots never initiate reads. `onRetry` asks the owning read
 * to repeat once, and is offered only where repeating can help (busy,
 * unreachable, a server fault); a read over its budget gets `narrow`, the way
 * to ask a smaller question, and a stopped context gets nothing here.
 */
export function Problem({ error, onRetry, narrow }: { error: Error; onRetry?: () => void; narrow?: string }) {
  const failure = readFailure(error);
  // The label where the read failed; what follows from it and the code under its disclosure (copy table E1–E13).
  return <div className="source-problem" role="alert">
    <p className="source-problem__label">{failure.label}{failure.recovery === "narrow" && narrow ? ` · ${narrow}` : ""}</p>
    {(failure.sentence || failure.code) && <ReaderDisclosure className="source-details source-problem__details" label="details">
      {failure.sentence && <p>{failure.sentence}</p>}
      {failure.code && <small className="source-problem__code"><code>{failure.code}</code>{failure.detail && ` · ${failure.detail}`}</small>}
    </ReaderDisclosure>}
    {onRetry && failure.recovery === "retry" && <TableAction className="source-retry" data-retry onClick={onRetry}>try again</TableAction>}
  </div>;
}
export function Loading() { return <p role="status">loading…</p>; }

export function Identity({ identity }: { identity: SourceIdentity }) {
  return <dl className="reader-metadata">
    <dt>identity</dt><dd>{identity.status}</dd>
    {identity.reason && <><dt>reason</dt><dd><code>{identity.reason}</code></dd></>}
    <dt>verified rows</dt><dd>{identity.verified_rows ?? "not checked"}</dd>
  </dl>;
}

/** The capture, said once, in the table list (copy table A7, A8). */
export function CaptureDetails({ context }: { context: SourceContext }) {
  return <ReaderDisclosure className="source-details" label="source details">
    <dl className="reader-metadata"><dt>captured</dt><dd>{context.captured_at} <small>(when the file was read, not when it was written)</small></dd>
      <dt>source namespace</dt><dd><code>{context.source_namespace}</code></dd>
      <dt>generation</dt><dd><code>{context.generation}</code></dd>
      <dt>capture SHA-256</dt><dd><code>{context.capture_digest}</code></dd>
      <dt>session</dt><dd><code>{context.session}</code></dd>
      <dt>idle expiry</dt><dd>{context.idle_ttl_seconds === null ? "none" : `${context.idle_ttl_seconds} seconds`}</dd>
      <dt>formats</dt><dd>{context.capture_version} · {context.projection_version} · SQLite {context.sqlite_version}</dd></dl>
    <p className="source-note">This is a fixed capture of the file. To see later changes, open the file again.</p>
  </ReaderDisclosure>;
}

export function DeclarationDetails({ fk }: { fk: SourceFKDeclaration }) {
  return <><dl className="reader-metadata">
    <dt>recorded FK</dt><dd>{fk.recorded_id}</dd>
    <dt>recorded constraint</dt><dd><Data>{fk.recorded_pairs.map((pair) => `${pair.seq + 1}. ${pair.from} → ${pair.table}${pair.to ? `.${pair.to}` : " · its primary key"}`).join("; ")}</Data></dd>
    <dt>resolved pairs</dt><dd><Data>{fk.pairs.map((pair) => `${pair.seq + 1}. ${pair.child_column ?? "unknown"} → ${pair.parent_column ?? "unknown"} (${pair.target_basis})`).join("; ") || "unavailable"}</Data></dd>
    <dt>ON UPDATE</dt><dd><Data>{fk.on_update}</Data></dd><dt>ON DELETE</dt><dd><Data>{fk.on_delete}</Data></dd><dt>MATCH</dt><dd><Data>{fk.match}</Data></dd>
    <dt>declaration check</dt><dd><code>{fk.validation.status}</code>{fk.validation.reason && ` · ${fk.validation.reason}`}</dd>
    <dt>declaration</dt><dd><code>{fk.declaration_id}</code></dd>
  </dl></>;
}

/** A cause as its label, and its one sentence under the label's own disclosure (copy table I, F rows). */
export function Cause({ label, sentence, code, className = "", ...props }: { label: string; sentence: string; code?: ReactNode; className?: string } & Record<`data-${string}`, string | boolean | undefined>) {
  return <ReaderDisclosure className={`source-cause ${className}`} label={label} {...props}><p className="source-note">{sentence}</p>
    {code && <small className="source-problem__code">{code}</small>}</ReaderDisclosure>;
}

export function TableDetails({ relation, identity }: { relation: Relation; identity?: SourceIdentity }) {
  const state = identity ?? relation.identity;
  const cause = tableCause(relation.kind, state);
  return <>
    {relation.read_status === "unsupported" && <p role="alert">cannot be read <small>· <code>{relation.reason}</code></small></p>}
    {(relation.primary_key === undefined || (relation.primary_key.length > 1 || !relation.columns) && relation.primary_key.length > 0) &&
      <p className="source-table-key"><span>key · </span>{relation.primary_key ? <Data>{relation.primary_key.join(" + ")}</Data> : "unavailable"}</p>}
    {cause && <Cause label={cause.short} sentence={cause.sentence} data-identity-explanation />}
    <h3>columns</h3>
    {relation.columns ? <dl className="source-columns source-facts">{relation.columns.map((column) => <div key={column.name}>
      <dt><Data>{column.name}</Data></dt><dd className="source-column-type"><code>{column.declared_type || "none"}</code>
        {column.pk_order > 0 && relation.primary_key?.length === 1 && <small>key</small>}</dd>
    </div>)}</dl> : <p>columns unavailable</p>}
    {relation.foreign_keys === undefined ? <p>references unavailable</p> : relation.foreign_keys.length ? <section className="world-reader__section">
      <h3>references</h3>
      {relation.foreign_keys.map((fk) => {
        const unverified = fk.validation.status !== "verified_declaration" ? declarationCause(fk.validation.reason) : null;
        return <ReaderDisclosure className="source-fk" key={fk.declaration_id} label={<>
          <span className="source-schema-reference"><Data>{fk.recorded_pairs.map((pair) => `${pair.from} → ${pair.table}${pair.to ? `.${pair.to}` : " · its primary key"}`).join("; ")}</Data></span>
          {unverified && <small className="source-limitation" data-declaration-limit>{unverified.short}</small>}
        </>}>
          {unverified && <p className="source-note">{unverified.sentence}</p>}
          <DeclarationDetails fk={fk} />
        </ReaderDisclosure>;
      })}
    </section> : null}
    {/* How search matches, said once, here (copy table W5). */}
    <p className="source-search-note"><span>search · </span>ignores case; NULL and BLOB values are not searched</p>
    <ReaderDisclosure className="source-details" label="schema details">
      <Identity identity={state} />
      {relation.columns?.map((column) => <section className="source-column-constraints" key={column.name}>
        <h4><Data>{column.name}</Data></h4><dl className="reader-metadata">
          <dt>PK position</dt><dd>{column.pk_order}</dd>
          <dt>NOT NULL</dt><dd>{column.notnull ? "yes" : "no"}</dd>
          {column.default_sql !== null && <><dt>default SQL</dt><dd><code>{column.default_sql}</code></dd></>}
          {column.generated && <><dt>column kind</dt><dd>generated {column.generated}</dd></>}
        </dl>
      </section>)}
      {relation.kind === "view" && <><h3>recorded view SQL</h3><pre>{relation.view_sql ?? "definition unavailable"}</pre></>}
    </ReaderDisclosure>
  </>;
}

export function RecordDetails({ row, relation, record, identity, columns, children, reach, onReach, nameOf }: {
  row: SourceRow; relation: Relation; record?: SourceRecord; identity?: SourceIdentity; columns?: SourceColumn[]; children?: ReactNode;
  /** The resolved references each column takes part in: one makes the value a way to its record (World's role
   * value naming a disc); a value in more than one lets the person choose the declaration (decision 4). */
  reach?: ReadonlyMap<string, readonly SourceFKObservation[]>;
  onReach?: (observation: SourceFKObservation) => void;
  /** A record's name (O17), for the record a dotted value reaches. */
  nameOf?: (table: string, key: SourceCell[], recordId: string | null) => string;
}) {
  const schema = record?.columns ?? columns ?? relation.columns;
  const state = record?.identity ?? identity;
  return <>
    <dl className="source-cells source-facts">{row.cells.map((cell) => <div key={cell.column}>
      <dt><Data>{cell.column}</Data>{record?.key.some((key) => key.column === cell.column) && <small>key</small>}</dt><dd>{(() => {
        // World's reader: a value naming a disc is a button, dotted and muted,
        // that goes to it; any other value stays text.
        const reaches = reach?.get(cell.column) ?? [];
        const target = (observation: SourceFKObservation) => nameOf ? nameOf(observation.parent!.name, observation.parent!.key, observation.parent!.record_id)
          : sourceKeyLabel(observation.parent!.name, observation.parent!.key);
        if (reaches.length === 1 && onReach) return <button type="button" className="source-reach" title={target(reaches[0])}
          aria-label={`go to ${reaches[0].parent!.name} referenced by ${cell.column}`} onClick={() => onReach(reaches[0])}><SourceValue value={cell} /></button>;
        // One value, several declared references: each is offered by the table it reaches and its columns.
        if (reaches.length > 1 && onReach) return <><SourceValue value={cell} />
          <span className="source-reach-choice" data-reach-choice>{reaches.map((observation) => <button type="button" className="source-reach" key={observation.observation_id}
            title={target(observation)} aria-label={`go to ${observation.parent!.name} referenced by ${observation.declaration.pairs.map((pair) => pair.child_column).join(", ")}`}
            onClick={() => onReach(observation)}>→ <Data>{observation.parent!.name}</Data></button>)}</span></>;
        // A TEXT holding one JSON object or array is shown as its JSON reading;
        // "value details" below keeps the exact TEXT.
        const json = cell.storage_class === "text" ? sourceJson(cell.exact) : null;
        return json ? <SourceJson node={json} /> : <SourceValue value={cell} block />;
      })()}</dd>
    </div>)}</dl>
    {children}
    <ReaderDisclosure className="source-details" label="value details">
      <dl className="source-facts">{row.cells.map((cell) => {
        const column = schema?.find((item) => item.name === cell.column);
        return <div key={cell.column}><dt><Data>{cell.column}</Data></dt><dd><SourceValue value={cell} detailed />
          <small>declared type · {column?.declared_type ? <Data>{column.declared_type}</Data> : column ? "none" : "unavailable"}{column?.generated && ` · generated ${column.generated}`}</small></dd></div>;
      })}</dl>
    </ReaderDisclosure>
    {/* A row without a verified identity is said by its cause beside its position (copy table I14–I16). */}
    {(state || record) && <ReaderDisclosure className="source-details" label="identity details">
      {state && <Identity identity={state} />}
      {record && <dl className="reader-metadata"><dt>registered handle</dt><dd><code>{record.record_id}</code></dd><dt>source</dt><dd><Data>{record.grounding.schema}.{record.grounding.table}</Data></dd>
          <dt>capture SHA-256</dt><dd><code>{record.grounding.capture_digest}</code></dd><dt>generation</dt><dd><code>{record.grounding.generation}</code></dd></dl>}
    </ReaderDisclosure>}
  </>;
}

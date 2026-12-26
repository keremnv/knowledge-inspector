import { CANVAS_CONNECTIONS, HIDING_CONNECTIONS } from "./SourceReferences";
import { ReaderAction, ReaderActions } from "../panels/ReaderChrome";
import { GlowKey, ShowKey, ShowMenu } from "../panels/ShowMenu";
import { type PlacedRecord } from "./sourceField";
import { schemaNamed, type SourceShow } from "./workspaceState";


/**
 * Show on canvas or remove, for a record whose verified read succeeded in this
 * context.
 *
 * Offered only with the record in hand: the workspace renders this beside an
 * exact-record read, never beside a window row. Once placed, only `remove` is
 * offered here (canvas find locates marks already on the canvas).
 */
export function SourcePlacement({ placed, onShow, onRemove }: {
  placed: PlacedRecord | null;
  onShow: () => void;
  onRemove: () => void;
}) {
  return <div className="source-placement" role="group" aria-label="canvas placement">
    <ReaderActions>
      {placed
        ? <ReaderAction data-placement="remove" onClick={onRemove}>remove</ReaderAction>
        : <ReaderAction data-placement="show" onClick={onShow}>show on canvas</ReaderAction>}
    </ReaderActions>
  </div>;
}


/**
 * World's show filter, over what Source draws. World's keys are construction
 * origins, which Source data does not have; here they are connections and the
 * tables standing on the canvas. A statement about what the canvas draws,
 * never about the data: hidden records stay on the canvas list and come back
 * with their key. Same cell, same hover-and-pin menu as World's band.
 */
export function SourceShowBand({ show, tables, onShow, glow, onGlow, schema = false }: {
  show: SourceShow;
  tables: string[];
  onShow: (next: (current: SourceShow) => SourceShow) => void;
  /** Whether what is near brightens too, on both canvases. */
  glow: boolean;
  onGlow: () => void;
  /** The schema view's band: only World's "names" toggle, as World offers in its vocabulary. */
  schema?: boolean;
}) {
  return <ShowMenu note={!schema && <p className="world-show__note" id="source-show-connections-note" data-canvas-connections>{CANVAS_CONNECTIONS} {HIDING_CONNECTIONS}</p>}>
    {schema ? <><ShowKey name="names" on={schemaNamed(show)} title={schemaNamed(show) ? "show names on focus only" : "keep names visible"}
      onToggle={() => onShow((current) => ({ ...current, namedAtRest: !schemaNamed(current) }))} layer="names" />
      <GlowKey on={glow} onToggle={onGlow} /></> : <>
      <ShowKey name="connections" on={show.connections} title={`${show.connections ? "hide" : "show"} connections on the canvas`}
        onToggle={() => onShow((current) => ({ ...current, connections: !current.connections }))} layer="source-connections" describedBy="source-show-connections-note" />
      <GlowKey on={glow} onToggle={onGlow} />
      {tables.map((table) => {
        const on = !show.hiddenTables.includes(table);
        return <ShowKey key={table} name={table} isData on={on} title={`${on ? "hide" : "show"} ${table} records on the canvas`} layer="source-table"
          onToggle={() => onShow((current) => ({ ...current, hiddenTables: on ? [...current.hiddenTables, table] : current.hiddenTables.filter((name) => name !== table) }))} />;
      })}</>}
  </ShowMenu>;
}

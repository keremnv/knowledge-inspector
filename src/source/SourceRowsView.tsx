import { Data } from "../ui/Data";
import { useEffect, useState, type ReactNode } from "react";
import type { SourceOrder, SourceSearch, SourceRow, SourceRows } from "../api/source";
import { Cause, Loading, Problem } from "./SourceDetails";
import { identityExplanation } from "./sourceExplain";
import { SourceValue } from "./SourceValue";
import { useSourceScroll, type SourceScrollPosition } from "./SourcePanel";
import { TableFooter } from "../panels/tableChrome";
import { Button, Menu, MenuButton, type MenuItem } from "../ui/controls";
import { still } from "../design/motion";


/** This view owns no requests: an outgoing table cannot restart a row read. */
export function SourceRowsView({ name, named, onName, hidden, onHide, onShow, onFilterBy, actions, rowName, rows, error, selected, placed, order, offset, limit, onPage, onSelect, onTakeOff, onSort, onRetry, scroll, searching = false }: {
  name: string;
  /** The column that names this table's records, if a person chose one (O17). */
  named?: string;
  /** Name this table's records by a column, or by key (null), from the column menu; absent where rows cannot be placed. */
  onName?: (column: string | null) => void;
  /** Columns hidden from this table's rows: a display setting of this table in this tab, not a step Back undoes. */
  hidden: readonly string[];
  onHide: (column: string) => void;
  onShow: (columns: string[]) => void;
  /** Open a new condition on a column, from its menu; absent where conditions do not apply (a related set). */
  onFilterBy?: (column: string) => void;
  /** What can be done with the whole set (keep all, remove set): on the same bar as the page size, never a bar of its own. */
  actions?: ReactNode;
  /** A row's record name, as the canvas names it; null for a row without a verified key, which is named by its position. */
  rowName?: (row: SourceRow) => string | null;
  /** Record handles on the canvas: their rows carry World's margin rule. */
  placed: ReadonlySet<string>;
  searching?: boolean;
  rows?: SourceRows | SourceSearch | null;
  error?: Error;
  selected: SourceRow | null;
  scroll: SourceScrollPosition;
  offset: number;
  limit: number;
  onPage: (offset: number, limit: number) => void;
  onSelect: (row: SourceRow) => void;
  /** World's right press on a marked row: its record leaves the canvas. */
  onTakeOff: (recordId: string) => void;
  /** The database orders; the column menu asks. */
  order: SourceOrder | null;
  onSort: (order: SourceOrder | null) => void;
  onRetry?: () => void;
}) {
  const search = rows && "completion" in rows ? rows : null;
  const viewport = useSourceScroll(scroll);
  const pending = !rows && !error;
  const previousAvailable = !pending && offset > 0;
  const nextAvailable = Boolean(rows?.has_more && rows.next_offset !== null && rows.next_offset <= 1_000_000);
  // One menu for the header: a column's (sort, filter, name, hide), or the hidden columns' (column: null).
  // It is held after it closes so it can absorb.
  const [menu, setMenu] = useState<{ column: string | null; anchor: HTMLElement } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const openMenu = (column: string | null, anchor: HTMLElement) => { setMenu({ column, anchor }); setMenuOpen(true); };
  // Where focus returns once a menu choice has been carried out: the column's header, found again by
  // name (a new order reloads the rows and replaces it), or, for a column just hidden, the cell that
  // brings it back. Undefined: nothing pending.
  const [returnTo, setReturnTo] = useState<{ column: string | null } | undefined>(undefined);
  const closeMenu = (refocus: boolean) => {
    setMenuOpen(false);
    // A choice may already have said where focus goes (a column shown again goes to its header).
    if (refocus && menu) setReturnTo((current) => current ?? { column: menu.column });
  };
  useEffect(() => {
    if (!returnTo) return;
    const head = document.querySelector(`[aria-label="${CSS.escape(name)} rows"] thead`);
    if (!head) return; // the rows are still loading: try again when they come
    const target = returnTo.column === null || hidden.includes(returnTo.column) && head.querySelector("[data-hidden-columns]")
      ? head.querySelector<HTMLElement>("[data-hidden-columns]")
      : head.querySelector<HTMLElement>(`th[data-column="${CSS.escape(returnTo.column)}"] .source-column`);
    setReturnTo(undefined);
    // A condition opened from the menu has taken focus itself: leave it there.
    if (document.activeElement?.closest(".source-condition-editor")) return;
    target?.focus({ preventScroll: true });
  });
  const columns = rows?.columns ?? [];
  const shown = columns.filter((column) => !hidden.includes(column.name));
  const hiddenHere = columns.filter((column) => hidden.includes(column.name)).map((column) => column.name);
  const columnItems = (column: string): MenuItem[] => {
    const sorted = order?.column === column ? order : null;
    return [
      { key: "asc", label: "sort ascending", kind: "radio", checked: !!sorted && !sorted.desc, onSelect: () => onSort({ column, desc: false }) },
      { key: "desc", label: "sort descending", kind: "radio", checked: !!sorted?.desc, onSelect: () => onSort({ column, desc: true }) },
      ...(sorted ? [{ key: "off", label: "stop sorting", kind: "action" as const, onSelect: () => onSort(null) }] : []),
      ...(onFilterBy ? [{ key: "filter", label: <>filter by <Data>{column}</Data>…</>, kind: "action" as const, separated: true, onSelect: () => onFilterBy(column) }] : []),
      ...(onName ? [{ key: "name", label: "name records by this", kind: "checkbox" as const, checked: named === column, separated: !onFilterBy,
        onSelect: () => onName(named === column ? null : column) }] : []),
      // The last shown column cannot be hidden: a table of no columns says nothing.
      { key: "hide", label: "hide column", kind: "action", separated: !onFilterBy && !onName, disabled: shown.length <= 1, onSelect: () => onHide(column) },
    ];
  };
  const hiddenItems: MenuItem[] = [
    ...hiddenHere.map((column) => ({ key: column, label: <>show <Data>{column}</Data></>, kind: "action" as const, onSelect: () => { onShow([column]); setReturnTo({ column }); } })),
    ...(hiddenHere.length > 1 ? [{ key: "all", label: "show all", kind: "action" as const, separated: true, onSelect: () => { onShow(hiddenHere); setReturnTo({ column: hiddenHere[0] }); } }] : []),
    // A standing fact about hidden columns, said where they are listed (copy table W10).
    ...(searching ? [{ key: "note", label: "the search also looks here", kind: "note" as const, separated: true }] : []),
  ];
  return <div className="source-browse">
    <div className="source-browse__status" aria-live="polite">
      {error ? <><Problem error={error} onRetry={onRetry} narrow={searching ? "add a condition to narrow it" : "choose fewer rows per page"} />
        {searching && <Cause label="search incomplete" sentence="The search did not finish, so a row not listed may still match." />}</> : !rows ? <Loading /> : <>
        {/* A table's cause is said beside its name (copy table I13); a window unordered for no named cause still says so. */}
        {rows.ordering === "unspecified_window_only" && !identityExplanation(rows.identity) && <p>unordered rows</p>}
        {!!search?.reference?.unchecked_rows && <p>{search.reference.unchecked_rows} not checked · BLOB over 1 MiB</p>}
      </>}
    </div>
    <div className="table__scroll source-row-scroll" {...viewport} role="region" aria-label={`${name} rows`} tabIndex={0} aria-busy={!rows && !error}>
      {rows && (rows.returned === 0 ? <p>{search ? search.completion !== "complete" ? "search incomplete" : offset > 0 ? "no further matches"
        : search.search.mode === "reference" ? "no referencing rows" : "no matches" : "no rows"}</p> : <table className="table__data source-row-table"><thead><tr><th scope="col"><span className="sr-only">Window position</span></th>{shown.map((column) => {
          const sorted = order?.column === column.name ? order : null;
          // A header press opens the column's menu (sort, filter, name, hide); nothing is hidden behind
          // a repeated press. The arrow is the order's picture, hidden from speech: aria-sort says it.
          // The ▾ shows on hover and focus: the header opens something.
          return <th scope="col" key={column.name} data-column={column.name} aria-sort={sorted ? sorted.desc ? "descending" : "ascending" : undefined}>
            <button type="button" className="source-column" data-sorted={sorted ? sorted.desc ? "desc" : "asc" : undefined}
              aria-haspopup="menu" aria-expanded={menuOpen && menu?.column === column.name}
              onClick={(event) => openMenu(column.name, event.currentTarget)}><Data>{column.name}</Data>{sorted && <span className="source-column__sort" aria-hidden="true">{sorted.desc ? "↓" : "↑"}</span>}<span className="source-column__mark" aria-hidden="true">▾</span></button>{column.name === named && <small className="source-named" title={`named by ${named}`}>name</small>}</th>;
        })}{hiddenHere.length > 0 && <th scope="col" className="source-hidden-columns">
          {/* Hidden columns come back from where they left, said as an exception in place. */}
          <button type="button" className="source-column" data-hidden-columns aria-haspopup="menu" aria-expanded={menuOpen && menu?.column === null}
            onClick={(event) => openMenu(null, event.currentTarget)}>{hiddenHere.length} hidden<span className="source-column__mark" aria-hidden="true">▾</span></button></th>}</tr></thead>
        {/* The whole row is the pointer target, as in World's tables; the
            first cell stays the one keyboard control so the table keeps its
            row and cell semantics. It shows no number: the key beside it
            already says which row it is. Its margin carries World's rule for
            a record on the canvas; selection is a tint, so the rule keeps one
            meaning. A click that ends a text selection is copying, not
            selecting. */}
        <tbody>{rows.rows.map((row, index) => <tr {...still("rowsNeverFly")} key={index} className={row === selected || row.record_id && row.record_id === selected?.record_id ? "is-selected" : ""}
          data-present={!!row.record_id && placed.has(row.record_id) || undefined}
          title={row.record_id && placed.has(row.record_id) ? "right-click takes it off the canvas" : undefined}
          onContextMenu={row.record_id && placed.has(row.record_id) ? (event) => { event.preventDefault(); onTakeOff(row.record_id!); } : undefined}
          onClick={(event) => { if (!(event.target as Element).closest("button") && window.getSelection()?.isCollapsed !== false) onSelect(row); }}>
          <td><button data-row data-focus-subject={row === selected || !!row.record_id && row.record_id === selected?.record_id || undefined} type="button" data-row-position={offset + index + 1} aria-label={rowName?.(row) ?? `row ${offset + index + 1}`} aria-pressed={row === selected || !!row.record_id && row.record_id === selected?.record_id} onClick={() => onSelect(row)} />
            {!!row.record_id && placed.has(row.record_id) && <span className="sr-only">on canvas</span>}</td>
          {row.cells.filter((cell) => !hidden.includes(cell.column)).map((cell) => <td key={cell.column} data-matched={search?.rows[index].matched_columns.includes(cell.column) || undefined}><SourceValue value={cell} />{search?.rows[index].matched_columns.includes(cell.column) && <span className="sr-only"> · matched {cell.column}</span>}</td>)}
          {hiddenHere.length > 0 && <td />}
        </tr>)}</tbody></table>)}
    </div>
    <Menu anchor={menu?.anchor ?? null} open={menuOpen} onClose={closeMenu}
      label={menu?.column === null ? "hidden columns" : `${menu?.column} column`} items={menu ? menu.column === null ? hiddenItems : columnItems(menu.column) : []} />
    {/* One footer: the window's arrows, which rows these are and in what order, and the page size.
        The arrows keep their focus through loading, the end and an error; aria-disabled is enforced here
        as well as announced. A greyed › says there is no next page: no "end" in words. */}
    <TableFooter className="table__foot table__pager source-pager" aria-label="Row windows" aria-busy={pending}>
      <Button icon aria-label="previous rows" title="previous rows" aria-disabled={!previousAvailable} onClick={() => { if (previousAvailable) onPage(Math.max(0, offset - limit), limit); }}>‹</Button>
      <Button icon aria-label="next rows" title="next rows" aria-disabled={!nextAvailable} onClick={() => { if (nextAvailable) onPage(rows!.next_offset!, limit); }}>›</Button>
      <span role="status" className="source-pager__status">{error ? "page unavailable" : rows ? rows.returned ? <>{`${offset + 1}–${offset + rows.returned}`}
        {/* A filter's size, capped; a count that was not made is said, never shown as a number. */}
        {search?.filter?.count && (search.filter.count.status === "exact" ? ` of ${search.filter.count.value!.toLocaleString("en-US")}`
          : search.filter.count.status === "at_least" ? ` of ${search.filter.count.value!.toLocaleString("en-US")}+` : " · count unavailable")}
        {order && <span data-sorted-by> · by <Data>{order.column}</Data> <span aria-hidden="true">{order.desc ? "↓" : "↑"}</span><span className="sr-only">{order.desc ? "descending" : "ascending"}</span></span>}
        {/* The exceptions said here: a search stopped at its bound, and rows past the offset limit. */}
        {!rows.has_more && search && search.completion !== "complete" && " · stopped at its limit"}
        {rows.has_more && rows.next_offset !== null && rows.next_offset > 1_000_000 && " · offset limit"}</> : "none" : "loading…"}</span>
      {/* Ties in the order: its label beside the order, its sentence under it (copy table W1). */}
      {!error && rows?.order?.tiebreak === "unspecified" && <Cause className="source-pager__cause" label="ties unordered"
        sentence={`Rows with the same ${rows.order.column} may come in a different order each time, so a position holds only on its page.`} />}
      <MenuButton className="source-pager__size" label="rows per page" value={limit} onChange={(size) => onPage(0, size)}
        options={[1, 10, 25, 50].map((size) => ({ value: size, label: `${size} rows` }))} />
      {actions}
    </TableFooter>
  </div>;
}

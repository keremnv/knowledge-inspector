import { expect, test } from "@playwright/test";
import type { SourceFKDeclaration, SourceRow } from "../src/api/source";
import type { Relation } from "../src/source/sourceRelations";
import type { SourceField } from "../src/source/sourceField";
import * as state from "../src/source/workspaceState";

const table = (name: string) => ({ name }) as Relation;
const row = (id: string | null) => ({ record_id: id, key: [], cells: [] }) as unknown as SourceRow;
const record = (id: string, name = "Track") => ({ recordId: id, table: name, key: [] });
const fk = (child_table: string, declaration_id = "fk1") => ({ child_table, declaration_id }) as SourceFKDeclaration;
const start = () => state.openWorkspace("context", { naming: {}, show: null, schemaView: true });
/** Two placed records joined by one reference. */
const field = (): SourceField => ({
  context: "context", sequence: 4, depth: new Map(), expansions: new Map(),
  records: [{ elementId: "record-1", ...record("a") }, { elementId: "record-2", ...record("b", "Album") }],
  references: [{ elementId: "reference-3", child: "record-1", parent: "record-2",
    observation: { observation_id: "o1", declaration: { declaration_id: "fk1" } } as SourceField["references"][number]["observation"] }],
  positions: new Map([["record-1", { x: 0, y: 0 }], ["record-2", { x: 190, y: 0 }]]),
});
const placed = () => state.changeField(start(), field);

test("one Back restores the table's scope and the Reader's subject together", () => {
  const browsing = state.sortRows(state.filterRows(state.openTable(start(), table("Track")), { mode: "literal", text: "love" }), { column: "Name", direction: "asc" } as never);
  const read = state.openRow(browsing, row("a"));
  const away = state.openTable(read, table("Album"));
  expect(away.at).toMatchObject({ search: undefined, sort: null, row: null, record: null });
  const back = state.goBack(away);
  expect(back.at).toEqual(read.at);
  expect(state.goBack(back).at).toEqual(browsing.at);
});

test("Back never undoes what is on the canvas", () => {
  const moved = state.openTable(placed(), table("Album"));
  expect(state.goBack(moved).canvas).toBe(moved.canvas);
});

test("a row without a handle is not restored: a fresh read could not find it again", () => {
  const away = state.openThing(state.openRow(state.openTable(start(), table("Track")), row(null)), { id: "t", concept: "Song", name: "x" });
  expect(state.goBack(away).at.row).toBeNull();
});

test("refining, sorting and paging a table are not steps, and read it again", () => {
  const open = state.openTable(start(), table("Track"));
  const paged = state.turnPage(open, 50, 50);
  const filtered = state.filterRows(paged, { mode: "literal", text: "x" });
  const further = state.turnPage(filtered, 25, 25);
  expect(further.history).toHaveLength(open.history.length);
  expect(further.at.browse).toMatchObject({ offset: 50, limit: 50, window: open.at.browse.window + 3 });
  expect(further.at.searchPage).toEqual({ offset: 25, limit: 25 });
  expect(state.sortRows(further, null).at.searchPage).toEqual({ offset: 0, limit: 25 });
});

test("the table the catalogue was opened from is returned to, and Back does not repeat it", () => {
  const open = state.openTable(start(), table("Track"));
  const back = state.openTable(state.openCatalogue(open), table("Track"));
  expect(back.at).toEqual(open.at);
  expect(back.history).toEqual(open.history);
});

test("history keeps the last fifty steps", () => {
  let now = state.openTable(start(), table("Track"));
  for (let i = 0; i < 70; i += 1) now = state.openRow(now, row(String(i)));
  expect(now.history).toHaveLength(50);
  expect(now.history.at(-1)!.row!.record_id).toBe("68");
});

test("a record reached from the table leaves its row selected; one opened on its own does not", () => {
  const read = state.openRow(state.openTable(start(), table("Track")), row("a"));
  expect(state.openRecord(read, record("b", "Album"), "kept").at.row).toBe(read.at.row);
  expect(state.openRecord(read, record("b", "Album")).at.row).toBeNull();
});

test("the rows referencing a record keep that record in the Reader, and asking again is no new step", () => {
  const incoming = { parent: record("b", "Album"), declaration: fk("Track"), count: { status: "exact", value: 3 } as never };
  const open = state.openReferencing(state.openTable(start(), table("Album")), incoming, table("Track"));
  expect(open.at).toMatchObject({ search: { mode: "reference", record: "b", fk: "fk1" }, record: { recordId: "b" }, primary: "tables" });
  expect(state.openReferencing(open, incoming, table("Track")).history).toBe(open.history);
  expect(state.filterRows(open, undefined).at.incoming).toBeNull();
});

test("selecting a connection opens it with the record that holds it", () => {
  const chosen = state.selectMark(placed(), "reference-3");
  expect(chosen.at).toMatchObject({ record: { recordId: "a" }, observation: { childId: "a", declarationId: "fk1", observationId: "o1" }, readerOpen: true, primary: "reader" });
  expect(chosen.canvas.reveal).toBeNull();
  expect(state.selectMark(chosen, "record-2", true).canvas.reveal).toEqual({ id: "record-2", token: 1 });
  const nothing = state.selectMark(chosen, null);
  expect(nothing.at).toMatchObject({ record: null, observation: null, row: null });
  expect(state.selectMark(nothing, null).history).toBe(nothing.history);
});

test("what hides a mark is shown again, and nothing else is", () => {
  const hidden = state.showOnCanvas(placed(), { connections: false, hiddenTables: ["Album", "Genre"] });
  expect(state.unhideMark(hidden, "reference-3").canvas.show).toEqual({ connections: true, hiddenTables: ["Genre"] });
  expect(state.unhideMark(hidden, "record-1").canvas.show).toBe(hidden.canvas.show);
});

test("removing a connection leaves its records; removing a record takes its connections", () => {
  expect(state.removeMark(placed(), "reference-3").canvas.field.records).toHaveLength(2);
  const without = state.removeMark(placed(), "record-2").canvas.field;
  expect([without.records.length, without.references.length]).toEqual([1, 0]);
});

test("a kept canvas never replaces what a person has already placed", () => {
  expect(state.restoreField(start(), field()).canvas).toMatchObject({ drawn: true, field: { sequence: 4 } });
  const mine = placed();
  expect(state.restoreField(mine, { ...field(), sequence: 9 }).canvas.field).toBe(mine.canvas.field);
});

test("a stopped context leaves nothing standing", () => {
  const stopped = state.stopWorkspace(state.selectMark(placed(), "reference-3"), "context");
  expect(stopped.canvas.field.records).toEqual([]);
  expect(stopped.history).toEqual([]);
  expect(stopped.at).toMatchObject({ record: null, observation: null, incoming: null });
});

test("every change leaves the state it was given alone", () => {
  const before = placed(), copy = structuredClone(before);
  state.selectMark(before, "record-1", true); state.removeMark(before, "record-1"); state.openTable(before, table("Genre"));
  state.nameRecordsBy(before, "Track", "Name"); state.hideColumn(before, "Track", "Name"); state.unhideMark(before, "reference-3");
  expect(before).toEqual(copy);
});

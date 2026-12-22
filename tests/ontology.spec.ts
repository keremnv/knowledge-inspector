/**
 * What the definition canvas makes of an ontology (src/ontology), without a
 * browser: from what the service serves to what is drawn.
 */
import { expect, test } from "@playwright/test";
import type { ReadingConcept, ReadingRelationship } from "../src/api/reading";
import { MARK_ROOM } from "../src/design/sizes";
import { broaderOf, neighboursOf, readDefinitions } from "../src/ontology/definitions";
import * as canvas from "../src/ontology/workingSet";

type Made = { concepts: ReadingConcept[]; relationships: ReadingRelationship[] };

const concept = (name: string, more: Partial<ReadingConcept> = {}): ReadingConcept => ({
  kind: "concept", concept: name, type: "EntityType", extends: [], subtypes: [], description: null, iri: null, ki: {}, requires: [],
  identifier: { root: name, relationships: ["id"], paths: ["id"], sources: [{ table: `t_${name}`, columns: ["id"], key_kind: "primary" }] },
  identity: [{ concept: name, table: `t_${name}`, key_kind: "primary", key_columns: ["id"], status: "verified", reason: null }],
  count: { status: "exact", value: 10, reason: null }, evaluation: "evaluated", ...more });
const relation = (id: string, to: string[], more: Partial<ReadingRelationship> = {}): ReadingRelationship => {
  const from = id.split(".")[0];
  return { kind: "relationship", id, roles: [from, ...to].map((name) => ({ concept: name, name: null })), multiplicity: "ManyToOne", link_identity: "prefix",
    verbalizations: [], description: null, iri: null, evaluation: "evaluated", definition: null, sources: [{ table: `t_${from}`, columns: ["id", id.split(".")[1]] }],
    count: null, unresolved: null, ...more };
};
const read = ({ concepts, relationships }: Made) => readDefinitions(new Map(concepts.map((item) => [item.concept, item])), new Map(relationships.map((item) => [item.id, item])));

/** Buyer and Clerk are kinds of Person; Line sits between Order and Item; Brand is only named. */
const SHOP: Made = {
  concepts: [
    concept("Person", { subtypes: ["Buyer", "Clerk"], identifier: null, identity: [] }),
    concept("Buyer", { extends: ["Person"] }), concept("Clerk", { extends: ["Person"] }),
    concept("Order"), concept("Line"), concept("Item"),
    concept("Brand", { evaluation: "not_mapped", identifier: null, identity: [], count: null }),
    { ...concept("Name"), type: "ValueType" },
  ],
  relationships: [
    relation("Buyer.name", ["Name"]), relation("Person.met", ["Person"]),
    relation("Order.for", ["Buyer"], { verbalizations: ["{Order} is for {Buyer}", "{Buyer} placed {Order}"] }),
    relation("Line.on", ["Order"]), relation("Line.sells", ["Item"]),
    relation("Item.made_by", ["Brand"], { evaluation: "not_mapped", sources: [] }),
  ],
};

test("a value is a property and a concept is a link, in the ontology's own words where it has them", () => {
  const shop = read(SHOP);
  expect([...shop.concepts.keys()]).toEqual(["Person", "Buyer", "Clerk", "Order", "Line", "Item", "Brand"]);
  expect(shop.concepts.get("Buyer")!.properties.map((item) => item.id)).toEqual(["Buyer.name"]);
  expect(shop.links.find((link) => link.id === "Order.for")!.words).toBe("is for");
  // No sentence given: the relationship's own name, never one made up.
  expect(shop.links.find((link) => link.id === "Item.made_by")!.words).toBe("made_by");
});

test("not connected is never 0, and a broader kind has the count of its narrower ones", () => {
  const shop = read(SHOP);
  expect(shop.concepts.get("Brand")).toMatchObject({ grounding: "not connected", count: null, own: false });
  expect(shop.concepts.get("Person")).toMatchObject({ grounding: "read", count: 10, own: false });
  const failed = read({ ...SHOP, concepts: [concept("Item", { count: { status: "unavailable", value: null, reason: "budget" } })], relationships: [] });
  expect(failed.concepts.get("Item")).toMatchObject({ grounding: "cannot be read", count: null });
});

test("only something that merely links two others can fold", () => {
  expect([...read(SHOP).foldable.keys()]).toEqual(["Line"]);
  // Pointed at: it is worth seeing by itself.
  expect(read({ ...SHOP, relationships: [...SHOP.relationships, relation("Buyer.returned", ["Line"])] }).foldable.size).toBe(0);
  // A third link: a line has two ends.
  expect(read({ ...SHOP, relationships: [...SHOP.relationships, relation("Line.packed_by", ["Clerk"])] }).foldable.size).toBe(0);
});

test("a small ontology is shown whole, folded; a large one starts with its most connected", () => {
  const shop = read(SHOP), set = canvas.start(shop);
  expect(set.began).toBe("whole");
  expect(set.at.has("Line")).toBe(false);
  expect([...shop.concepts.keys()].every((id) => canvas.isShown(shop, set, id))).toBe(true);
  const { items, joins } = canvas.drawingOf(shop, set);
  expect(joins.find((join) => join.folded)).toMatchObject({ from: "Order", to: "Item", folded: { id: "Line" } });
  expect(items.find((item) => item.id === "Brand")).toMatchObject({ recorded: false, note: "not connected" });
  expect(joins.filter((join) => join.is === "is a kind of").map((join) => join.from)).toEqual(["Buyer", "Clerk"]);
  expect(joins.find((join) => join.id === "Item.made_by")!.is).toBe("unverified link");

  const many = read({ concepts: Array.from({ length: 60 }, (_, i) => concept(`C${i}`)), relationships: Array.from({ length: 20 }, (_, i) => relation(`C${i + 1}.r`, ["C0"])) });
  const first = canvas.start(many);
  expect(first.began).toBe("most connected");
  expect(first.at.has("C0")).toBe(true);
  expect(first.at.size).toBeLessThan(12);
  // What is not shown is said on the mark.
  expect(canvas.drawingOf(many, first).items.find((item) => item.id === "C0")!.note).toMatch(/^10 · \+\d+$/);
});

test("opening a folded item, and folding it again, moves nothing else", () => {
  const shop = read(SHOP), set = canvas.start(shop), opened = canvas.place(shop, set, "Line");
  expect(opened.at.has("Line")).toBe(true);
  for (const [id, at] of set.at) expect(opened.at.get(id)).toEqual(at);
  expect(canvas.drawingOf(shop, opened).joins.some((join) => join.folded)).toBe(false);
  const again = canvas.remove(opened, "Line");
  expect(canvas.isShown(shop, again, "Line")).toBe(true);
  expect(canvas.drawingOf(shop, again).joins.some((join) => join.folded)).toBe(true);
  // Without one of its ends there is no line to be on.
  expect(canvas.isShown(shop, canvas.remove(again, "Item"), "Line")).toBe(false);
});

test("tables stand beside what is read from them, and go again", () => {
  const shop = read(SHOP), set = canvas.start(shop), shown = canvas.toggleTables(shop, set, "Buyer");
  expect(canvas.drawingOf(shop, shown).joins.find((join) => join.is === "mapping")).toMatchObject({ from: "Buyer", to: "table:t_Buyer" });
  expect(canvas.drawingOf(shop, shown).items.find((item) => item.is === "table")!.holds).toEqual(["id", "name"]);
  expect([...canvas.toggleTables(shop, shown, "Buyer").at.keys()]).toEqual([...set.at.keys()]);
});

test("nothing is placed on top of anything, and the same ontology gives the same picture", () => {
  const shop = read(SHOP);
  let set = canvas.start(shop);
  expect([...canvas.start(shop).at]).toEqual([...set.at]);
  for (const id of ["Line", ...[...shop.tables.keys()].map(canvas.tableMark)]) set = canvas.place(shop, set, id);
  const marks = [...set.at.values()];
  marks.forEach((a, i) => marks.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(MARK_ROOM * 2)));
});

test("a concept that is its own broader kind does not trap anything", () => {
  const loop = read({ concepts: [concept("A", { extends: ["B"], subtypes: ["B"] }), concept("B", { extends: ["A"], subtypes: ["A"] })], relationships: [relation("A.r", ["A"])] });
  expect(broaderOf(loop, "A")).toEqual(["B", "A"]);
  expect([...neighboursOf(loop, "A")]).toEqual(["B"]);
  expect(canvas.start(loop).at.size).toBe(2);
});

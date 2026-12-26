/**
 * What the definition canvas makes of an ontology (src/ontology), without a
 * browser: from what the service serves to what is drawn.
 */
import { expect, test } from "@playwright/test";
import type { ReadingConcept, ReadingRelationship } from "../src/api/reading";
import { MARK_ROOM } from "../src/design/sizes";
import { broaderOf, narrowerOf, neighboursOf, propertiesOf, readDefinitions } from "../src/ontology/definitions";
import { matching, openAtFirst, wayDown } from "../src/ontology/treeOrder";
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
    verbalizations: [], description: null, iri: null, evaluation: "evaluated", definition: null, sources: [{ table: `t_${from}`, columns: ["id", id.split(".")[1]], roles: [{ concept: from, columns: ["id"] }, ...to.map((concept) => ({ concept, columns: [id.split(".")[1]] }))], count: null }],
    count: null, unresolved: null, ...more };
};
const read = ({ concepts, relationships }: Made, folding = true) => readDefinitions(new Map(concepts.map((item) => [item.concept, item])), new Map(relationships.map((item) => [item.id, item])), folding);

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

test("with folding off, what would fold is a concept like any other", () => {
  const shop = read(SHOP, false), { items, joins } = canvas.drawingOf(shop, canvas.start(shop));
  expect(shop.foldable.size).toBe(0);
  expect(items.map((item) => item.id)).toContain("Line");
  expect(joins.some((join) => join.folded)).toBe(false);
  expect(joins.filter((join) => join.from === "Line").map((join) => join.to).sort()).toEqual(["Item", "Order"]);
});

test("a small ontology is shown whole, folded; a large one starts with those linked to the most others", () => {
  const shop = read(SHOP), set = canvas.start(shop);
  expect(set.began).toBe("whole");
  expect(set.at.has("Line")).toBe(false);
  expect([...shop.concepts.keys()].every((id) => canvas.isShown(shop, set, id))).toBe(true);
  const { items, joins } = canvas.drawingOf(shop, set);
  expect(joins.find((join) => join.folded)).toMatchObject({ from: "Order", to: "Item", folded: { id: "Line" } });
  expect(items.find((item) => item.id === "Brand")).toMatchObject({ recorded: false, through: false, note: "not connected" });
  expect(joins.filter((join) => join.is === "is a kind of").map((join) => join.from)).toEqual(["Buyer", "Clerk"]);
  expect(joins.find((join) => join.id === "Item.made_by")!.is).toBe("unverified link");

  const many = read({ concepts: Array.from({ length: 60 }, (_, i) => concept(`C${i}`)), relationships: Array.from({ length: 20 }, (_, i) => relation(`C${i + 1}.r`, ["C0"])) });
  const first = canvas.start(many);
  expect(first.began).toBe("most linked");
  expect(first.at.has("C0")).toBe(true);
  expect(first.at.size).toBeLessThan(12);
  // What is not shown is said on the mark.
  expect(canvas.drawingOf(many, first).items.find((item) => item.id === "C0")).toMatchObject({ note: "10", more: 13 });
  // Links to itself say nothing about what it hangs together with.
  const alone = read({ concepts: Array.from({ length: 60 }, (_, i) => concept(`C${i}`)), relationships: [...Array.from({ length: 20 }, (_, i) => relation(`C59.r${i}`, ["C59"])),
    ...Array.from({ length: 8 }, (_, i) => relation(`C${i}.r`, [`C${i + 1}`]))] });
  expect(canvas.start(alone).at.has("C59")).toBe(false);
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
  // Lines the files have no words for say the one thing their type says, and can be read, hidden and found again by their ids.
  const line = canvas.drawingOf(shop, shown).joins.find((join) => join.is === "mapping")!;
  expect(line.name).toBe("from");
  expect(canvas.plainLine(shop, line.id)).toEqual({ id: line.id, is: "mapping", from: "Buyer", to: "table:t_Buyer" });
  const hidden = canvas.hide(shop, shown, line.id);
  expect(canvas.isDrawn(shop, hidden, line.id)).toBe(false);
  expect(canvas.isDrawn(shop, canvas.showLine(shop, hidden, line.id), line.id)).toBe(true);
  expect(canvas.showLine(shop, canvas.toggleType(shown, "mapping"), line.id).off.size).toBe(0);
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

test("laid out again, it is turned to stay near what was there; nothing that means above is turned over", () => {
  const shop = read(SHOP), set = canvas.start(shop), mirrored = canvas.move(set, new Map([...set.at].map(([id, { x, y }]) => [id, { x: -x + 40, y: y + 15 }])));
  const near = (one: canvas.WorkingSet, other: canvas.WorkingSet) => [...one.at].reduce((sum, [id, { x, y }]) => sum + Math.hypot(x - other.at.get(id)!.x, y - other.at.get(id)!.y), 0);
  const again = canvas.arrangeAgain(shop, mirrored);
  expect(near(again, mirrored)).toBeLessThan(near(set, mirrored) / 2);
  expect(again.at.get("Person")!.y).toBeLessThan(again.at.get("Buyer")!.y);
  // Pressed again, it moves nothing.
  expect(near(canvas.arrangeAgain(shop, again), again)).toBeLessThan(1);
});

test("each link between two concepts is one of its own, to be read, hidden and shown again", () => {
  const many = read({ ...SHOP, relationships: [...SHOP.relationships, relation("Order.paid_by", ["Buyer"]), relation("Buyer.last", ["Order"])] });
  const set = canvas.select(canvas.start(many), "Order.paid_by"), between = (of: canvas.WorkingSet) => canvas.drawingOf(many, of).joins.flatMap((join) => join.is === "link" && [join.from, join.to].sort().join() === "Buyer,Order" ? [join.name] : []);
  expect(between(set)).toEqual(["is for", "paid_by", "last"]);
  const hidden = canvas.hide(many, set, "Order.paid_by");
  expect(between(hidden)).toEqual(["is for", "last"]);
  expect(hidden.selected).toBeNull();
  expect(between(canvas.unhide(hidden, "Order.paid_by"))).toEqual(between(set));
  expect(between(canvas.unhide(canvas.hide(many, hidden, "Buyer.last")))).toEqual(between(set));
  // Taken off and placed again, a concept has its lines: only what is there can be hidden.
  expect(between(canvas.place(many, canvas.remove(hidden, "Order"), "Order"))).toEqual(between(set));
  // An item folded onto a line is not a link of it.
  expect(canvas.hide(many, set, "Line").hidden.size).toBe(0);
});

test("what was placed comes back after a refresh, and what the ontology no longer defines does not", () => {
  const shop = read(SHOP), moved = canvas.move(canvas.start(shop), new Map([["Buyer", { x: 12, y: 34 }]]), "Buyer");
  const link = canvas.drawingOf(shop, moved).joins.find((join) => join.is === "link")!.id;
  const set = canvas.select(canvas.hide(shop, canvas.toggleTables(shop, moved, "Buyer"), link), "Order"), kept = JSON.parse(JSON.stringify(canvas.putAway(set)));
  expect(canvas.takeOut(shop, kept)).toEqual(set);
  expect([...set.depth.keys()]).toEqual(["Buyer"]);
  const less = canvas.takeOut(read({ ...SHOP, concepts: SHOP.concepts.filter(({ concept }) => concept !== "Order") }), kept)!;
  expect([...less.at.keys()]).toEqual([...set.at.keys()].filter((id) => id !== "Order"));
  expect(less.selected).toBeNull();
  for (const wrong of [null, {}, { version: 1 }, "x"]) expect(canvas.takeOut(shop, wrong)).toBeNull();
});

/** Water flows into water, said once. What is recorded: rivers into seas, from two tables, and rivers into rivers. Length is a property of anything drawn as a line. */
const from = (table: string, one: string, other: string, count: number) => ({ table, columns: ["id", "to"], roles: [{ concept: one, columns: ["id"] }, { concept: other, columns: ["to"] }],
  count: { status: "exact" as const, value: count, reason: null } });
const RIVERS: Made = {
  concepts: [concept("Water", { subtypes: ["River", "Sea"], identifier: null, identity: [] }), concept("Line", { subtypes: ["River"], identifier: null, identity: [] }),
    concept("River", { extends: ["Water", "Line"] }), concept("Sea", { extends: ["Water"] }), { ...concept("Decimal"), type: "ValueType" }],
  relationships: [
    relation("Water.flows_into", ["Water"], { count: { status: "exact", value: 9, reason: null }, sources: [from("a", "River", "Sea", 4), from("b", "River", "Sea", 2), from("a", "River", "River", 3)] }),
    relation("Line.length", ["Decimal"], { sources: [from("a", "River", "Decimal", 10)] }), relation("Water.depth", ["Decimal"], { sources: [from("c", "Sea", "Decimal", 10)] }),
  ],
};

test("a link declared between broad kinds is drawn between the ones the data joins, until the broad ones are there to say it", () => {
  const rivers = read(RIVERS);
  expect(rivers.links.map(({ from: one, to, count, narrower }) => [one, to, count, narrower])).toEqual([["Water", "Water", 9, false], ["River", "Sea", 6, true], ["River", "River", 3, true]]);
  const drawn = (...shown: string[]) => canvas.drawingOf(rivers, { ...canvas.emptySet, at: new Map(shown.map((id, i) => [id, { x: i * 300, y: 0 }])) })
    .joins.map((join) => join.id).filter((id) => !id.includes(" is a "));
  expect(drawn("River", "Sea")).toEqual(["Water.flows_into:River:Sea", "Water.flows_into:River:River"]);
  expect(drawn("River", "Sea", "Water")).toEqual(["Water.flows_into"]);
});

test("a property of a broader kind is read with the one it is recorded for, and with no other", () => {
  const rivers = read(RIVERS), of = (id: string) => propertiesOf(rivers, id).map(({ property, from: whose }) => [property.id, whose]);
  expect(of("River")).toEqual([["Line.length", "Line"]]);
  expect(of("Sea")).toEqual([["Water.depth", "Water"]]);
  expect(of("Water")).toEqual([["Water.depth", null]]);
});

test("one that stands in several places in the tree is found by its shortest way, or by one already open", () => {
  const places = read({ concepts: [concept("Thing"), concept("Area", { subtypes: ["Land"] }), concept("Land", { extends: ["Area"], subtypes: ["Country"] }), concept("Body", { subtypes: ["Country"] }),
    concept("Country", { extends: ["Land", "Body"] })], relationships: [] });
  expect(wayDown(places, "Country", new Set())).toEqual(["Body"]);
  expect(wayDown(places, "Country", new Set(["Area", "Land"]))).toEqual([]);
  expect(wayDown(places, "Thing", new Set())).toEqual([]);
});

test("in an ontology on its own, what is true of everything is said of nothing", () => {
  const bare = { evaluation: "not_mapped" as const, identifier: null, identity: [], count: null };
  const alone = read({ concepts: SHOP.concepts.map((item) => ({ ...item, ...bare })), relationships: SHOP.relationships.map((item) => ({ ...item, evaluation: "not_mapped" as const, sources: [] })) });
  expect(alone.connected).toBe(false);
  expect(read(SHOP).connected).toBe(true);
  const { items, joins } = canvas.drawingOf(alone, canvas.start(alone));
  expect(items.every((item) => item.recorded && !item.note)).toBe(true);
  expect(joins.some((join) => join.is === "unverified link")).toBe(false);
});

test("OWL's top concept is left out, by its address; a Thing that means something stays", () => {
  const made = (iri: string | null) => read({ concepts: [concept("Thing", { iri, subtypes: ["Well"] }), concept("Well", { extends: ["Thing"] }), { ...concept("Name"), type: "ValueType" }], relationships: [relation("Thing.note", ["Name"])] });
  for (const iri of ["owl:Thing", "http://www.w3.org/2002/07/owl#Thing"]) {
    const without = made(iri);
    expect([...without.concepts.keys()]).toEqual(["Well"]);
    expect(without.concepts.get("Well")!.broader).toEqual([]);
    expect(without.unplaced.map((item) => item.id)).toEqual(["Thing.note"]);
  }
  expect([...made("shop:Thing").concepts.keys()]).toEqual(["Thing", "Well"]);
});

test("the catalogue opens whole levels while they are short, and finds the nearest name first", () => {
  const tree = (sizes: number[]) => {
    const made: ReadingConcept[] = [concept("Root", { subtypes: [] })];
    let level = ["Root"];
    for (const size of sizes) {
      const next = Array.from({ length: size }, (_, i) => `${level[0]}.${i}`);
      made.find((item) => item.concept === level[0])!.subtypes = next;
      made.push(...next.map((name) => concept(name, { extends: [level[0]] })));
      level = next;
    }
    return read({ concepts: made, relationships: [] });
  };
  expect([...openAtFirst(tree([10, 60]))]).toEqual(["Root"]);
  expect([...openAtFirst(tree([2, 3, 50]))]).toEqual(["Root", "Root.0"]);
  expect(narrowerOf(tree([10, 60]), "Root").size).toBe(70);
  expect(matching(["OldWell", "WellTest", "Well", "Field", "AWell"], "well")).toEqual(["Well", "WellTest", "AWell", "OldWell"]);
});

test("a concept that is its own broader kind does not trap anything", () => {
  const loop = read({ concepts: [concept("A", { extends: ["B"], subtypes: ["B"] }), concept("B", { extends: ["A"], subtypes: ["A"] })], relationships: [relation("A.r", ["A"])] });
  expect(broaderOf(loop, "A")).toEqual(["B", "A"]);
  expect([...neighboursOf(loop, "A")]).toEqual(["B"]);
  expect(canvas.start(loop).at.size).toBe(2);
});

/**
 * What the marks page draws: three small drawings, described by meaning. The
 * names and counts are the Chinook sample database's; the concepts over it are
 * made up. For a real ontology see `/definitions`.
 */
import type { Drawing, Join } from "../ontology/drawing";

/** A folded item also says where it stands once it is opened. */
type Sample = Omit<Join, "id" | "folded"> & { folded?: Drawing["items"][number] };
type SampleDrawing = { items: Drawing["items"]; joins: Sample[] };
export type DrawingName = "signs" | "definitions" | "things";

const CUSTOMER = ["CustomerId", "FirstName", "LastName", "Company", "Address", "City", "State", "Country", "PostalCode", "Phone", "Fax", "Email", "SupportRepId"];
const INVOICE = ["InvoiceId", "CustomerId", "InvoiceDate", "BillingAddress", "BillingCity", "BillingState", "BillingCountry", "BillingPostalCode", "Total"];

export const DRAWINGS: Record<DrawingName, SampleDrawing> = {
  signs: {
    items: [
      { id: "concept", is: "concept", name: "concept", at: [0, 0] },
      { id: "bare", is: "concept", name: "concept", note: "none recorded", recorded: false, at: [150, 0] },
      { id: "thing", is: "thing", name: "thing", at: [300, 0] },
      { id: "table", is: "table", name: "table", holds: ["column", "column", "column", "column", "column"], at: [450, 0] },
      { id: "row", is: "row", name: "row", holds: ["value", "value", "value"], at: [600, 0] },
      { id: "l1", is: "concept", name: "concept", at: [-20, 150] }, { id: "l2", is: "concept", name: "concept", at: [170, 150] },
      { id: "k1", is: "concept", name: "narrower", at: [-20, 265] }, { id: "k2", is: "concept", name: "broader", at: [170, 265] },
      { id: "m1", is: "concept", name: "concept", at: [430, 150] }, { id: "m2", is: "table", name: "table", holds: ["column", "column"], at: [620, 150] },
      { id: "j1", is: "table", name: "table", holds: ["column", "column"], at: [430, 265] }, { id: "j2", is: "table", name: "table", holds: ["column", "column"], at: [620, 265] },
      { id: "b1", is: "thing", name: "thing", at: [-20, 380] }, { id: "b2", is: "thing", name: "thing", at: [170, 380] },
      { id: "u1", is: "table", name: "table", holds: ["column", "column"], at: [430, 380] }, { id: "u2", is: "table", name: "table", holds: ["column", "column"], at: [620, 380] },
    ],
    joins: [
      { from: "l1", to: "l2", is: "link", name: "link" },
      { from: "k1", to: "k2", is: "is a kind of" },
      { from: "m1", to: "m2", is: "mapping", name: "read from" },
      { from: "j1", to: "j2", is: "reference", name: "join" },
      { from: "b1", to: "b2", is: "folded", folded: { id: "b", is: "thing", name: "folded thing", at: [75, 455] } },
      { from: "u1", to: "u2", is: "unverified reference", name: "unchecked" },
    ],
  },
  definitions: {
    items: [
      { id: "Person", is: "concept", name: "Person", note: "none recorded", recorded: false, at: [0, -170] },
      { id: "Customer", is: "concept", name: "Customer", note: "59", at: [-110, 0] },
      { id: "Employee", is: "concept", name: "Employee", note: "8", at: [110, 0] },
      { id: "Invoice", is: "concept", name: "Invoice", note: "412", at: [-110, 180] },
      { id: "Track", is: "concept", name: "Track", note: "3,503", at: [130, 180] },
      { id: "Album", is: "concept", name: "Album", note: "347", at: [320, 180] },
      { id: "Artist", is: "concept", name: "Artist", note: "275", at: [510, 180] },
      { id: "Label", is: "concept", name: "Record label", note: "not connected", recorded: false, at: [510, 0] },
      { id: "t:Customer", is: "table", name: "Customer", holds: CUSTOMER, at: [-300, 0] },
      { id: "t:Invoice", is: "table", name: "Invoice", holds: INVOICE, at: [-300, 180] },
    ],
    joins: [
      { from: "Customer", to: "Person", is: "is a kind of" },
      { from: "Employee", to: "Person", is: "is a kind of" },
      { from: "Employee", to: "Customer", is: "link", name: "supports" },
      { from: "Customer", to: "Invoice", is: "link", name: "receives" },
      { from: "Invoice", to: "Track", is: "folded", folded: { id: "InvoiceLine", is: "concept", name: "Invoice line", note: "2,240", at: [10, 320] } },
      { from: "Album", to: "Track", is: "link", name: "contains" },
      { from: "Artist", to: "Album", is: "link", name: "made" },
      { from: "Label", to: "Artist", is: "link", name: "signed" },
      { from: "Customer", to: "t:Customer", is: "mapping", name: "read from" },
      { from: "Invoice", to: "t:Invoice", is: "mapping", name: "read from" },
      { from: "t:Invoice", to: "t:Customer", is: "reference", name: "CustomerId" },
    ],
  },
  things: {
    items: [
      { id: "steve", is: "thing", name: "Steve Johnson", at: [-190, -130] },
      { id: "leonie", is: "thing", name: "Leonie Köhler", at: [0, -130] },
      { id: "invoice", is: "thing", name: "Invoice 1", at: [0, 60] },
      { id: "balls", is: "thing", name: "Balls to the Wall", at: [220, -10] },
      { id: "restless", is: "thing", name: "Restless and Wild", at: [220, 130] },
      { id: "album", is: "thing", name: "Restless and Wild", note: "album", at: [410, 130] },
      { id: "r:customer", is: "row", name: "Customer 2", holds: ["Leonie", "Köhler", "Theodor-Heuss-Straße 34", "Stuttgart", "Germany"], at: [190, -130] },
      { id: "r:invoice", is: "row", name: "Invoice 1", holds: ["2009-01-01", "Stuttgart", "Germany", "1.98"], at: [-190, 60] },
    ],
    joins: [
      { from: "steve", to: "leonie", is: "link", name: "supports" },
      { from: "leonie", to: "invoice", is: "link", name: "receives" },
      { from: "invoice", to: "balls", is: "folded", folded: { id: "line1", is: "thing", name: "Invoice line 1", at: [95, -45] } },
      { from: "invoice", to: "restless", is: "folded", folded: { id: "line2", is: "thing", name: "Invoice line 2", at: [100, 195] } },
      { from: "album", to: "restless", is: "link", name: "contains" },
      { from: "leonie", to: "r:customer", is: "mapping", name: "read from" },
      { from: "invoice", to: "r:invoice", is: "mapping", name: "read from" },
    ],
  },
};

/** With what is opened opened, and what is said in words said. */
export function arranged({ items, joins }: SampleDrawing, { opened, kinds }: {
  opened: ReadonlySet<string>;
  /** "Is a kind of" as an arrow, as a cup (A ⊂ B, on trial), or as words under the narrower name. */
  kinds: "arrow" | "cup" | "words";
}): Drawing {
  const all = [...items], lines: Sample[] = [];
  for (const join of joins) {
    if (join.is === "is a kind of" && kinds === "words") {
      const broader = items.find((item) => item.id === join.to)!, at = all.findIndex((item) => item.id === join.from);
      all[at] = { ...all[at], note: `a ${broader.name}` };
    } else if (join.folded && opened.has(join.folded.id)) {
      all.push(join.folded);
      lines.push({ from: join.folded.id, to: join.from, is: "link" }, { from: join.folded.id, to: join.to, is: "link" });
    } else lines.push(join.is === "is a kind of" && kinds === "cup" ? { ...join, head: "subset" } : join);
  }
  // The pair of it: "is one of", a thing and its concept. KI never puts the two on one canvas, so it is only drawn here.
  if (kinds === "cup" && all.some((item) => item.id === "k1")) {
    all.push({ id: "i1", is: "thing", name: "thing", at: [-20, 495] }, { id: "i2", is: "concept", name: "concept", at: [170, 495] });
    lines.push({ from: "i1", to: "i2", is: "link", head: "member" });
  }
  return { items: all, joins: lines.map((line) => ({ id: `${line.from}:${line.to}`, ...line })) };
}

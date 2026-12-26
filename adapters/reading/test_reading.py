"""Readings evaluated over a Source capture (reading contract v1).

Run: python3 -m unittest adapters.reading.test_reading -v

A small store and JSON readings written here exercise every rule; they need
neither PyYAML nor downloaded data. The conformance items of
docs/READING_CONTRACT.md §7 run over the format-test readings: Chinook's when
the pinned file is prepared (examples/chinook/prepare.py) and PyYAML is
installed; CTM's when KI_CTM_STORE names a CTM store.
"""
from __future__ import annotations

import copy
import json
import os
import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path

from adapters.reading.reading import ReadingLoadError, as_read, load
from adapters.source.model import SourceError
from adapters.source.server import SessionManager, dispatch

ROOT = Path(__file__).resolve().parents[2]
FORMAT_TEST = ROOT / "docs" / "format-test"
CHINOOK = ROOT / "examples" / "chinook" / "data" / "Chinook_Sqlite.sqlite"
try:
    import yaml
except ImportError:
    yaml = None

STORE = """
CREATE TABLE owner(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE item(id INTEGER PRIMARY KEY, owner INTEGER, kind TEXT, note TEXT);
CREATE TABLE tag(id TEXT PRIMARY KEY);
CREATE TABLE item_tag(id INTEGER PRIMARY KEY, item INTEGER NOT NULL, tag TEXT NOT NULL);
CREATE TABLE doc(id TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE mark(id INTEGER PRIMARY KEY, doc TEXT NOT NULL, start INTEGER NOT NULL, "end" INTEGER NOT NULL);
CREATE TABLE code(seq INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, meaning TEXT);
INSERT INTO owner VALUES (1, 'Ada'), (2, 'Grace');
INSERT INTO item VALUES (10, 1, 'plain', 'first'), (11, 1, 'special', NULL), (12, 2, 'plain', 'third'), (13, 99, 'plain', NULL);
INSERT INTO tag VALUES ('red'), ('blue');
INSERT INTO item_tag(item, tag) VALUES (10, 'red'), (10, 'red'), (10, 'blue'), (12, 'red');
INSERT INTO doc VALUES ('d1', 'a' || char(128512) || 'bc'), ('d2', 'plain');
INSERT INTO mark VALUES (1, 'd1', 1, 2), (2, 'd1', 0, 9), (3, 'd1', 3, 1), (4, 'nodoc', 0, 1), (5, 'd1', 2, 4);
INSERT INTO code(code, meaning) VALUES ('A', 'alpha'), ('B', 'beta');
"""


def ref(relationship, expression):
    return {"relationship": relationship, "expression": expression}


def ontology():
    def rel(name, concept, multiplicity="ManyToOne", **extra):
        return {"name": name, "roles": [{"concept": concept}], **({"multiplicity": multiplicity} if multiplicity else {}),
                "verbalizes": [f"{{X}} {name} {{{concept}}}"], **extra}
    return {
        "version": "0.3.0.dev0", "name": "test_reading", "description": "A test reading.",
        "annotations": {"ki:origin": {"kind": "reader", "note": "written for the tests"}},
        "ontology": [
            {"concept": "Owner", "type": "EntityType", "identify_by": ["id"], "annotations": {"ki:label": "name"},
             "relationships": [rel("id", "Integer", "OneToOne"), rel("name", "String")]},
            {"concept": "Item", "type": "EntityType", "identify_by": ["id"], "annotations": {"ki:part_of": "owned_by"},
             "relationships": [rel("id", "Integer", "OneToOne"), rel("owned_by", "Owner"), rel("note", "String"),
                               rel("tagged", "Tag", None)]},
            {"concept": "Special", "type": "EntityType", "extends": ["Item"]},
            {"concept": "Tag", "type": "EntityType", "identify_by": ["id"],
             "relationships": [rel("id", "String", "OneToOne")]},
            {"concept": "Doc", "type": "EntityType", "identify_by": ["id"],
             "relationships": [rel("id", "String", "OneToOne"), rel("body", "String")]},
            {"concept": "Mark", "type": "EntityType", "identify_by": ["id"],
             "annotations": {"ki:text_selector": {"field": "in_doc", "text": "Doc.body", "start": "start", "end": "end",
                                                  "unit": "unicode_code_point", "end_exclusive": True}},
             "relationships": [rel("id", "Integer", "OneToOne"), rel("in_doc", "Doc"), rel("start", "Integer"),
                               rel("end", "Integer")]},
            {"concept": "Code", "type": "EntityType", "identify_by": ["code"], "annotations": {"ki:label": "meaning"},
             "relationships": [rel("code", "String", "OneToOne"), rel("meaning", "String")]},
        ]}


def mapping():
    def subject(expression):
        return {"referent_mappings": [ref("id", expression)]}

    def child(relationship, concept, expression, entity=True, key="id"):
        om = {"concept": concept, "referent_mappings": [ref(key, expression)]} if entity else {"concept": concept, "expression": expression}
        return {"relationship": relationship, "object_mapping": om}
    return {
        "version": "0.3.0.dev0", "name": "test_mapping",
        "ontology_ref": {"name": "test_reading", "iri": "./test.ontology.json"},
        "concept_mappings": [
            {"concept": "Owner", "object_mappings": [subject("owner.id")],
             "link_mappings": [{"object_mapping": subject("owner.id"), "children": [child("name", "String", "owner.name", False)]}]},
            {"concept": "Item", "object_mappings": [subject("item.id")],
             "link_mappings": [
                 {"object_mapping": subject("item.id"), "children": [child("owned_by", "Owner", "item.owner")]},
                 {"object_mapping": subject("item.id WHERE ( item.note IS NOT NULL )"),
                  "children": [child("note", "String", "item.note WHERE ( item.note IS NOT NULL )", False)]},
                 {"object_mapping": subject("item_tag.item"), "children": [child("tagged", "Tag", "item_tag.tag")]}]},
            {"concept": "Special", "object_mappings": [subject("item.id WHERE ( item.kind == 'special' )")]},
            {"concept": "Tag", "object_mappings": [subject("tag.id")]},
            {"concept": "Doc", "object_mappings": [subject("doc.id")],
             "link_mappings": [{"object_mapping": subject("doc.id"), "children": [child("body", "String", "doc.body", False)]}]},
            {"concept": "Mark", "object_mappings": [subject("mark.id")],
             "link_mappings": [{"object_mapping": subject("mark.id"), "children": [
                 child("in_doc", "Doc", "mark.doc"), child("start", "Integer", "mark.start", False),
                 child("end", "Integer", "mark.end", False)]}]},
            {"concept": "Code", "object_mappings": [{"referent_mappings": [ref("code", "code.code")]}],
             "link_mappings": [{"object_mapping": {"referent_mappings": [ref("code", "code.code")]},
                                "children": [child("meaning", "String", "code.meaning", False)]}]},
        ]}


class ReadingFixture(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.db = self.dir / "store.sqlite"
        con = sqlite3.connect(self.db)
        con.executescript(STORE)
        con.close()
        self.managers = []
        self.addCleanup(lambda: [m.close() for m in self.managers])

    def reading_dir(self, name=None, ontology_doc=None, mapping_doc=None):
        path = Path(tempfile.mkdtemp(dir=self.dir)) if name is None else self.dir / name
        path.mkdir(exist_ok=name is None)
        (path / "test.ontology.json").write_text(json.dumps(ontology_doc or ontology()))
        (path / "test.mapping.json").write_text(json.dumps(mapping_doc or mapping()))
        return path

    def manager(self, *paths, db=None):
        m = SessionManager(db or self.db, readings=[load(p) for p in (paths or [self.reading_dir()])])
        self.managers.append(m)
        return m

    def q(self, m, route, session=None, **params):
        token = session or m.initial_session
        query = {"session": [token], "generation": [m.descriptor(token)["generation"]]}
        query.update({k: [v if isinstance(v, str) else json.dumps(v) if isinstance(v, list) else str(v)]
                      for k, v in params.items()})
        return dispatch(m, "/reading/v1/" + route, query)

    def data(self, m, route, **params):
        return self.q(m, route, **params)["data"]

    def rid(self, m, n=0, session=None):
        return self.q(m, "readings", session=session)["data"]["readings"][n]["reading_id"]

    def thing(self, m, concept, *values, rid=None, session=None):
        identifier = [{"storage_class": "integer" if type(v) is int else "text", "exact": str(v)} for v in values]
        found = self.q(m, "things", session=session, reading=rid or self.rid(m, session=session),
                       concept=concept, identifier=identifier)["data"]["things"]
        return found[0] if found else None

    def catalogue(self, m):
        items = self.data(m, "catalogue", reading=self.rid(m), limit=100)["items"]
        return ({i["concept"]: i for i in items if i["kind"] == "concept"},
                {i["id"]: i for i in items if i["kind"] == "relationship"})


class TestAcceptedReading(ReadingFixture):
    def test_readings_list_origin_digest_and_state(self):
        m = self.manager()
        (r,), context = self.q(m, "readings")["data"]["readings"], self.q(m, "readings")["context"]
        self.assertEqual((r["name"], r["state"], r["diagnostics"]), ("test_reading", "accepted", []))
        self.assertEqual(r["origin"], {"kind": "reader", "note": "written for the tests"})
        self.assertTrue(r["reading_id"].startswith("rd1:") and len(r["reading_digest"]) == 64)
        self.assertEqual(context["session"], m.initial_session)
        cat = self.q(m, "catalogue", reading=r["reading_id"])
        self.assertEqual((cat["context"]["reading_id"], cat["context"]["name"]), (r["reading_id"], "test_reading"))

    def test_catalogue_counts_things_links_and_unresolved(self):
        concepts, relationships = self.catalogue(self.manager())
        self.assertEqual({c: concepts[c]["count"]["value"] for c in ("Owner", "Item", "Special", "Tag", "Doc", "Mark", "Code")},
                         {"Owner": 2, "Item": 4, "Special": 1, "Tag": 2, "Doc": 2, "Mark": 5, "Code": 2})
        self.assertEqual(concepts["Special"]["evaluation"], "evaluated")
        self.assertEqual(concepts["Code"]["identity"][0]["key_kind"], "unique")
        # Two recorded (10, red) rows are one link; item 13's owner 99 does not resolve.
        self.assertEqual(relationships["Item.tagged"]["count"]["value"], 3)
        self.assertEqual(relationships["Item.owned_by"]["unresolved"]["value"], 1)
        self.assertEqual(relationships["Mark.in_doc"]["unresolved"]["value"], 1)
        self.assertEqual(relationships["Item.note"]["count"]["value"], 2)
        # Each source says what it joins there, by which columns, and how many: together they are the relationship's.
        for relationship in relationships.values():
            for source in relationship["sources"]:
                self.assertEqual(len(source["roles"]), len(relationship["roles"]))
                self.assertLessEqual({c for role in source["roles"] for c in role["columns"]}, set(source["columns"]))
            if relationship["sources"]:
                self.assertEqual(sum(source["count"]["value"] for source in relationship["sources"]), relationship["count"]["value"])
        self.assertEqual(relationships["Item.tagged"]["link_identity"], "tuple")
        self.assertEqual(relationships["Item.owned_by"]["link_identity"], "prefix")

    def test_things_window_is_ordered_by_identifier_and_pages(self):
        m = self.manager()
        rid = self.rid(m)
        first = self.data(m, "things", reading=rid, concept="Item", limit=2)
        second = self.data(m, "things", reading=rid, concept="Item", limit=2, offset=2)
        ids = [t["identifier"][0]["value"]["exact"] for t in first["things"] + second["things"]]
        self.assertEqual(ids, ["10", "11", "12", "13"])
        self.assertEqual((first["has_more"], first["next_offset"], second["has_more"]), (True, 2, False))
        self.assertEqual(first["count"], {"status": "exact", "value": 4, "reason": None})

    def test_a_thing_read_as_two_concepts_is_one_thing(self):
        m = self.manager()
        special = self.thing(m, "Special", 11)
        item = self.thing(m, "Item", 11)
        self.assertEqual(special["id"], item["id"])
        self.assertEqual((item["concept"], item["concepts"]), ("Special", ["Item", "Special"]))
        self.assertIsNone(self.thing(m, "Special", 10))

    def test_facets_label_part_of_and_backings(self):
        m = self.manager()
        item = self.thing(m, "Item", 10)
        facets = {f["relationship"]: f["value"] for f in item["facets"]}
        self.assertEqual(set(facets), {"Item.owned_by", "Item.note"})
        self.assertEqual(facets["Item.note"], {"storage_class": "text", "exact": "first"})
        owner = facets["Item.owned_by"]
        self.assertEqual((owner["resolution"], owner["concept"], owner["label"]["exact"]), ("resolved", "Owner", "Ada"))
        self.assertEqual(item["part_of"], owner)
        (backing,) = item["backings"]
        self.assertEqual((backing["table"], backing["key"][0]["exact"]), ("item", "10"))
        self.assertTrue(backing["record_id"].startswith("sr1:"))
        # The backing is Source's own handle for that row.
        record = dispatch(m, "/source/v1/record", {"session": [m.initial_session],
                                                   "generation": [m.descriptor(m.initial_session)["generation"]],
                                                   "id": [backing["record_id"]]})["data"]
        self.assertEqual(record["name"], "item")
        owner_thing = self.thing(m, "Owner", 1)
        self.assertEqual((owner_thing["label"]["exact"], owner_thing["label_source"]), ("Ada", "declared"))
        self.assertEqual(self.thing(m, "Tag", "red")["label_source"], "identifier")

    def test_a_null_value_yields_no_facet(self):
        item = self.thing(self.manager(), "Item", 11)
        self.assertNotIn("Item.note", {f["relationship"] for f in item["facets"]})

    def test_an_unresolved_reference_is_served_with_its_recorded_value(self):
        m = self.manager()
        item = self.thing(m, "Item", 13)
        owner = {f["relationship"]: f["value"] for f in item["facets"]}["Item.owned_by"]
        self.assertEqual((owner["id"], owner["resolution"], owner["reason"]), (None, "unresolved", "no_thing"))
        self.assertEqual(owner["identifier"], [{"path": "id", "value": {"storage_class": "integer", "exact": "99"}}])

    def test_a_thing_identified_by_a_unique_key_is_backed_by_its_primary_key_row(self):
        code = self.thing(self.manager(), "Code", "B")
        self.assertEqual(code["label"]["exact"], "beta")
        (backing,) = code["backings"]
        self.assertEqual(backing["key"], [{"column": "seq", "storage_class": "integer", "exact": "2"}])
        self.assertEqual(backing["columns"], ["code"])

    def test_a_thing_reads_its_identifier_value_typed(self):
        m = self.manager()
        self.assertIsNone(self.thing(m, "Item", "10"))
        with self.assertRaises(SourceError):
            self.data(m, "things", reading=self.rid(m), concept="Item", identifier=[{"storage_class": "integer", "exact": "010"}])


class TestLinks(ReadingFixture):
    def test_roles_played_split_outgoing_and_incoming(self):
        m = self.manager()
        owner = self.thing(m, "Owner", 1)
        detail = self.data(m, "thing", reading=self.rid(m), id=owner["id"])
        played = {(r["relationship"], r["role"]): r for r in detail["relationships"]}
        self.assertEqual(played[("Item.owned_by", 1)]["incoming"]["value"], 2)
        self.assertEqual(played[("Item.owned_by", 1)]["outgoing"]["value"], 0)
        self.assertEqual(played[("Owner.name", 0)]["outgoing"]["value"], 1)
        self.assertTrue(played[("Owner.name", 0)]["facet"])

    def test_links_of_a_thing_with_resolution_direction_and_backings(self):
        m = self.manager()
        rid = self.rid(m)
        owner = self.thing(m, "Owner", 1)
        page = self.data(m, "links", reading=rid, thing=owner["id"], relationship="Item.owned_by", role=1)
        self.assertEqual((page["count"]["value"], page["returned"]), (2, 2))
        link = page["links"][0]
        self.assertEqual((link["recorded_on"], link["direction"], link["facet"]), (0, "incoming", True))
        self.assertEqual(link["roles"][0]["value"]["resolution"], "resolved")
        self.assertEqual(link["backings"][0]["table"], "item")
        self.assertTrue(link["id"].startswith("rl1:"))

    def test_rows_recording_one_link_twice_are_one_link(self):
        m = self.manager()
        item = self.thing(m, "Item", 10)
        page = self.data(m, "links", reading=self.rid(m), thing=item["id"], relationship="Item.tagged", role=0)
        by_tag = {l["roles"][1]["value"]["identifier"][0]["value"]["exact"]: l for l in page["links"]}
        self.assertEqual(set(by_tag), {"red", "blue"})
        self.assertEqual((by_tag["red"]["recorded_times"], len(by_tag["red"]["backings"])), (2, 2))
        # A connection row backs neither end: recorded on no role.
        self.assertIsNone(by_tag["red"]["recorded_on"])
        self.assertEqual(by_tag["red"]["direction"], "incoming")

    def test_links_page(self):
        m = self.manager()
        rid = self.rid(m)
        red = self.thing(m, "Tag", "red")
        first = self.data(m, "links", reading=rid, thing=red["id"], relationship="Item.tagged", role=1, limit=1)
        second = self.data(m, "links", reading=rid, thing=red["id"], relationship="Item.tagged", role=1, limit=1, offset=1)
        self.assertEqual((first["has_more"], second["has_more"]), (True, False))
        items = [p["links"][0]["roles"][0]["value"]["identifier"][0]["value"]["exact"] for p in (first, second)]
        self.assertEqual(items, ["10", "12"])

    def test_link_identity_follows_multiplicity(self):
        m = self.manager()
        rid = self.rid(m)
        a = self.data(m, "links", reading=rid, thing=self.thing(m, "Item", 10)["id"], relationship="Item.owned_by", role=0)
        self.assertEqual(len(a["links"]), 1)
        # Prefix identity: the link is the item's, whatever owner it records.
        self.assertNotEqual(a["links"][0]["id"], self.data(m, "links", reading=rid, thing=self.thing(m, "Item", 12)["id"],
                                                             relationship="Item.owned_by", role=0)["links"][0]["id"])

    def test_role_errors(self):
        m = self.manager()
        rid = self.rid(m)
        owner = self.thing(m, "Owner", 1)
        for params, code in (({"relationship": "Item.owned_by", "role": 0}, "reading_role_not_played"),
                             ({"relationship": "Item.nothing", "role": 0}, "reading_relationship_not_found"),
                             ({"relationship": "Item.owned_by", "role": 7}, "invalid_parameter")):
            with self.assertRaises(SourceError) as refused:
                self.data(m, "links", reading=rid, thing=owner["id"], **params)
            self.assertEqual(refused.exception.code, code)

    def test_a_thing_id_not_handed_out_is_refused(self):
        m = self.manager()
        with self.assertRaises(SourceError) as refused:
            self.data(m, "thing", reading=self.rid(m), id="rt1:" + "0" * 64)
        self.assertEqual(refused.exception.code, "reading_thing_not_found_in_session")


class TestSelection(ReadingFixture):
    def select(self, m, mark):
        return self.data(m, "selection", reading=self.rid(m), thing=self.thing(m, "Mark", mark)["id"])

    def test_code_points_and_utf16_differ_for_astral_characters(self):
        selection = self.select(self.manager(), 1)
        self.assertEqual(selection["status"], "available")
        self.assertEqual(selection["code_points"], {"start": 1, "end": 2, "length": 4})
        self.assertEqual(selection["utf16"], {"start": 1, "end": 3, "length": 5})
        self.assertEqual((selection["text"]["backing"]["table"], selection["text"]["column"]), ("doc", "body"))
        self.assertEqual(selection["field"]["resolution"], "resolved")

    def test_unavailable_selections_say_why(self):
        m = self.manager()
        self.assertEqual([self.select(m, n)["reason"] for n in (2, 3, 4)], ["out_of_range", "start_after_end", "field_unresolved"])
        self.assertEqual(self.select(m, 2)["end"], {"storage_class": "integer", "exact": "9"})

    def test_a_thing_without_a_selector(self):
        m = self.manager()
        with self.assertRaises(SourceError) as refused:
            self.data(m, "selection", reading=self.rid(m), thing=self.thing(m, "Doc", "d1")["id"])
        self.assertEqual(refused.exception.code, "reading_thing_has_no_text_selector")


class TestBackedAndReadings(ReadingFixture):
    def test_backed_lists_what_one_row_backs(self):
        m = self.manager()
        rid = self.rid(m)
        item = self.thing(m, "Item", 11)
        backed = self.data(m, "backed", reading=rid, record=item["backings"][0]["record_id"])
        self.assertEqual([t["thing"]["id"] for t in backed["things"]], [item["id"]])
        self.assertEqual(sorted({l["relationship"] for l in backed["links"]}), ["Item.id", "Item.owned_by"])
        self.assertIn("kind", backed["things"][0]["columns"])

    def test_two_readings_read_one_backing_two_ways(self):
        b_ontology, b_mapping = ontology(), mapping()
        b_ontology["name"] = "reading_b"
        item = next(c for c in b_ontology["ontology"] if c["concept"] == "Item")
        item["annotations"] = {"ki:part_of": "held_by"}
        next(r for r in item["relationships"] if r["name"] == "owned_by")["name"] = "held_by"
        cm = next(c for c in b_mapping["concept_mappings"] if c["concept"] == "Item")
        cm["link_mappings"][0]["children"][0]["relationship"] = "held_by"
        m = self.manager(self.reading_dir(), self.reading_dir("b", b_ontology, b_mapping))
        a_id, b_id = self.rid(m, 0), self.rid(m, 1)
        handle = self.thing(m, "Item", 10, rid=a_id)["backings"][0]["record_id"]
        a = {l["relationship"]: l for l in self.data(m, "backed", reading=a_id, record=handle)["links"]}
        b = {l["relationship"]: l for l in self.data(m, "backed", reading=b_id, record=handle)["links"]}
        self.assertEqual(a["Item.owned_by"]["backings"][0]["record_id"], b["Item.held_by"]["backings"][0]["record_id"])
        self.assertNotEqual(a["Item.owned_by"]["id"], b["Item.held_by"]["id"])

    def test_a_refreshed_capture_keeps_thing_ids(self):
        m = self.manager()
        before = self.thing(m, "Item", 10)
        con = sqlite3.connect(self.db)
        con.execute("UPDATE item SET owner = 2 WHERE id = 10")
        con.commit()
        con.close()
        m.retire(m.initial_session)
        token = m.new_generation()
        after = self.thing(m, "Item", 10, session=token)
        self.assertEqual(before["id"], after["id"])
        owner = lambda t: {f["relationship"]: f["value"] for f in t["facets"]}["Item.owned_by"]["identifier"][0]["value"]["exact"]
        self.assertEqual((owner(before), owner(after)), ("1", "2"))

    def test_unverified_unique_key_creates_no_things(self):
        con = sqlite3.connect(self.db)
        con.executescript("DROP TABLE code; CREATE TABLE code(seq INTEGER PRIMARY KEY, code TEXT UNIQUE, meaning TEXT);"
                          "INSERT INTO code(code) VALUES ('A'), (NULL);")
        con.close()
        m = self.manager()
        window = self.data(m, "things", reading=self.rid(m), concept="Code")
        self.assertEqual((window["things"], window["incomplete"]), ([], True))
        self.assertEqual(window["identity"][0]["status"], "invalid")

    def test_unknown_reading_and_route(self):
        m = self.manager()
        with self.assertRaises(SourceError) as refused:
            self.data(m, "catalogue", reading="rd1:nope")
        self.assertEqual(refused.exception.code, "reading_not_found")
        with self.assertRaises(SourceError):
            self.data(m, "everything", reading=self.rid(m))
        with self.assertRaises(SourceError):
            self.data(m, "catalogue", reading=self.rid(m), sql="SELECT 1")


class TestHTTP(ReadingFixture):
    def test_served_beside_source_read_only(self):
        import threading
        import urllib.error
        import urllib.parse
        import urllib.request
        from adapters.source.server import SourceHTTPServer
        m = self.manager()
        server = SourceHTTPServer(("127.0.0.1", 0), m)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        base = f"http://127.0.0.1:{server.server_port}"
        context = {"session": m.initial_session, "generation": m.descriptor(m.initial_session)["generation"]}

        def get(path, **params):
            with urllib.request.urlopen(f"{base}{path}?{urllib.parse.urlencode({**context, **params})}", timeout=5) as response:
                return json.load(response)
        rid = get("/reading/v1/readings")["data"]["readings"][0]["reading_id"]
        self.assertEqual(get("/reading/v1/things", reading=rid, concept="Owner")["data"]["count"]["value"], 2)
        with self.assertRaises(urllib.error.HTTPError) as refused:
            get("/reading/v1/things", reading=rid, concept="Nothing")
        self.assertEqual((refused.exception.code, json.load(refused.exception)["error"]), (404, "reading_concept_not_found"))
        request = urllib.request.Request(f"{base}/reading/v1/readings", data=b"{}", method="POST")
        with self.assertRaises(urllib.error.HTTPError) as refused:
            urllib.request.urlopen(request, timeout=5)
        self.assertEqual(refused.exception.code, 405)


class TestRejection(ReadingFixture):
    def rejected(self, ontology_doc=None, mapping_doc=None):
        m = self.manager(self.reading_dir(ontology_doc=ontology_doc, mapping_doc=mapping_doc))
        (r,) = self.q(m, "readings")["data"]["readings"]
        self.assertEqual(r["state"], "rejected")
        with self.assertRaises(SourceError) as refused:
            self.data(m, "catalogue", reading=r["reading_id"])
        self.assertEqual(refused.exception.code, "reading_rejected")
        return [d["code"] for d in r["diagnostics"]]

    def edit(self, concept, change):
        doc = mapping()
        change(next(c for c in doc["concept_mappings"] if c["concept"] == concept))
        return doc

    def test_a_mapped_object_must_play_the_role(self):
        # §1.4.2: a Tag where the role is played by an Owner.
        doc = self.edit("Item", lambda cm: cm["link_mappings"][0]["children"][0]["object_mapping"].update(concept="Tag"))
        self.assertIn("role_type_mismatch", self.rejected(mapping_doc=doc))

    def test_an_identifier_must_be_a_declared_key(self):
        doc = self.edit("Item", lambda cm: cm["object_mappings"][0]["referent_mappings"][0].update(expression="item.note"))
        self.assertIn("identifier_not_a_declared_key", self.rejected(mapping_doc=doc))

    def test_expressions_outside_the_subset(self):
        for expression, code in (("lower(item.note)", "unsupported_expression"),
                                 ("item.id WHERE ( owner.id == 1 )", "unsupported_condition"),
                                 ("item.id WHERE ( item.note LIKE 'x' )", "unsupported_condition"),
                                 ("item.id WHERE ( item.kind == 'a' OR item.kind == 'b' )", "unsupported_condition"),
                                 ("item.nothing", "unknown_field"), ("nothing.id", "unknown_dataset")):
            doc = self.edit("Item", lambda cm: cm["object_mappings"][0]["referent_mappings"][0].update(expression=expression))
            self.assertIn(code, self.rejected(mapping_doc=doc), expression)

    def test_one_dataset_per_path(self):
        doc = self.edit("Item", lambda cm: cm["link_mappings"][0]["children"][0]["object_mapping"]["referent_mappings"][0]
                        .update(expression="owner.id"))
        self.assertIn("expressions_span_datasets", self.rejected(mapping_doc=doc))

    def test_ontology_and_annotation_checks(self):
        doc = ontology()
        doc["ontology"][0]["annotations"] = {"ki:label": "nothing"}
        self.assertIn("invalid_ki_label", self.rejected(ontology_doc=doc))
        doc = ontology()
        doc["ontology"].append({"concept": "Floating", "type": "EntityType"})
        concepts, _ = self.catalogue(self.manager(self.reading_dir(ontology_doc=doc)))
        self.assertEqual((concepts["Floating"]["evaluation"], concepts["Floating"]["count"]), ("not_mapped", None),
                         "nothing says how it is told apart, and nothing is read for it: a definition")
        maps = self.edit("Item", lambda cm: cm.update(concept="Floating"))
        self.assertIn("entity_without_identifier", self.rejected(ontology_doc=doc, mapping_doc=maps))
        doc = ontology()
        doc["annotations"]["ki:origin"]["kind"] = "oracle"
        self.assertIn("invalid_origin", self.rejected(ontology_doc=doc))

    def test_both_spellings_of_an_ontology_are_one_reading(self):
        older = ontology()
        current = {**{k: v for k, v in older.items() if k != "ontology"},
                   "concepts": [{("name" if k == "concept" else k): v for k, v in entry.items()} for entry in older["ontology"]]}
        self.assertEqual(as_read(current), older)
        self.assertEqual(as_read(older), older)
        # A broken document is left for the checks to refuse, not repaired.
        self.assertEqual(as_read({"concepts": "none"}), {"concepts": "none"})

    def test_an_ontology_on_its_own_is_all_definitions(self):
        doc = ontology()
        for entry in doc["ontology"]:
            entry.pop("identify_by", None)
            entry.pop("annotations", None)
        # Ossie's own most general concept, which a document may name without declaring.
        doc["ontology"][0].setdefault("relationships", []).append({"name": "about", "roles": [{"concept": "Any"}]})
        path = Path(tempfile.mkdtemp(dir=self.dir)) / "alone.ontology.json"
        path.write_text(json.dumps(doc))
        for given in (path, path.parent):
            m = self.manager(given)
            concepts, relationships = self.catalogue(m)
            self.assertEqual({c["evaluation"] for c in concepts.values() if c["type"] == "EntityType"}, {"not_mapped"})
            self.assertEqual({c["count"] for c in concepts.values()}, {None}, "not known, which is not 0")
            self.assertEqual({r["evaluation"] for r in relationships.values()} - {"definition_only"}, {"not_mapped"})

    def test_unreadable_readings_fail_at_load(self):
        path = self.reading_dir()
        (path / "test.ontology.json").unlink()
        with self.assertRaises(ReadingLoadError) as refused:
            load(path)
        self.assertEqual(refused.exception.code, "reading_document_missing")
        doc = mapping()
        doc["ontology_ref"]["iri"] = "../outside.json"
        with self.assertRaises(ReadingLoadError) as refused:
            load(self.reading_dir("escape", mapping_doc=doc))
        self.assertEqual(refused.exception.code, "reading_reference_not_local")


@unittest.skipUnless(yaml is not None and CHINOOK.is_file(), "needs PyYAML and examples/chinook/prepare.py")
class TestChinookConformance(ReadingFixture):
    """Reading contract §7, items 1 and 4–7, over the format-test Chinook reading."""
    READING = FORMAT_TEST / "chinook" / "ossie"

    def chinook(self, name="chinook.sqlite", *statements):
        db = self.dir / name
        shutil.copyfile(CHINOOK, db)
        con = sqlite3.connect(db)
        for statement in statements:
            con.execute(statement)
        con.commit()
        con.close()
        return db

    def copy_reading(self, name, change=None):
        """The test reading as JSON in a directory of its own, changed."""
        docs = {p.stem: yaml.safe_load(p.read_text()) for p in self.READING.glob("*.yaml")}
        if change:
            change(docs)
        target = self.dir / name
        target.mkdir()
        mapping_doc = docs["chinook.mapping"]
        for key, stem in (("ontology_ref", "chinook.ontology"), ("semantic_model_ref", "chinook.semantic_model")):
            mapping_doc[key]["iri"] = f"./{stem}.json"
        for stem, doc in docs.items():
            (target / f"{stem}.json").write_text(json.dumps(doc))
        return target

    def test_item_1_counts(self):
        m = self.manager(self.READING, db=self.chinook())
        concepts, relationships = self.catalogue(m)
        self.assertEqual({c: concepts[c]["count"]["value"] for c in
                          ("Artist", "Album", "Track", "Playlist", "Invoice", "InvoiceLine", "Employee")},
                         {"Artist": 275, "Album": 347, "Track": 3503, "Playlist": 18, "Invoice": 412,
                          "InvoiceLine": 2240, "Employee": 8})
        self.assertEqual({r: relationships[r]["count"]["value"] for r in
                          ("Playlist.includes", "Track.composer_text", "Employee.reports_to")},
                         {"Playlist.includes": 8715, "Track.composer_text": 2525, "Employee.reports_to": 7})
        self.assertEqual(sum(r["unresolved"]["value"] for r in relationships.values() if r["unresolved"]), 0)

    def test_item_4_two_readings_share_one_backing(self):
        def rename(docs):
            docs["chinook.ontology"]["name"] = "chinook_reading_b"
            album = next(c for c in docs["chinook.ontology"]["ontology"] if c.get("concept") == "Album")
            next(r for r in album["relationships"] if r["name"] == "listed_under")["name"] = "credited_to"
            cm = next(c for c in docs["chinook.mapping"]["concept_mappings"] if c["concept"] == "Album")
            next(ch for ch in cm["link_mappings"][0]["children"] if ch["relationship"] == "listed_under")["relationship"] = "credited_to"
        m = self.manager(self.READING, self.copy_reading("b", rename), db=self.chinook())
        a_id, b_id = self.rid(m, 0), self.rid(m, 1)
        album = self.thing(m, "Album", 1, rid=a_id)
        handle = album["backings"][0]["record_id"]
        a = {l["relationship"]: l for l in self.data(m, "backed", reading=a_id, record=handle)["links"]}
        b = {l["relationship"]: l for l in self.data(m, "backed", reading=b_id, record=handle)["links"]}
        self.assertEqual(a["Album.listed_under"]["backings"], b["Album.credited_to"]["backings"])

    def test_item_5_an_unresolved_link_is_served(self):
        db = self.chinook("dangling.sqlite", "INSERT INTO InvoiceLine VALUES (99999, 1, 999999, 0.99, 1)")
        m = self.manager(self.READING, db=db)
        line = self.thing(m, "InvoiceLine", 99999)
        track = {f["relationship"]: f["value"] for f in line["facets"]}["InvoiceLine.lists_track"]
        self.assertEqual((track["resolution"], track["identifier"][0]["value"]["exact"]), ("unresolved", "999999"))

    def test_item_6_a_refreshed_capture_keeps_thing_ids(self):
        db = self.chinook()
        m = self.manager(self.READING, db=db)
        before = self.thing(m, "Track", 1)
        con = sqlite3.connect(db)
        for statement in ("UPDATE Track SET AlbumId = 2 WHERE TrackId = 1",
                          "DELETE FROM PlaylistTrack WHERE PlaylistId = 1 AND TrackId = 3402",
                          "UPDATE Artist SET Name = 'AC-DC' WHERE ArtistId = 1",
                          "DELETE FROM InvoiceLine WHERE InvoiceLineId = 2240"):
            con.execute(statement)
        con.commit()
        con.close()
        m.retire(m.initial_session)
        after = self.thing(m, "Track", 1, session=m.new_generation())
        album = lambda t: {f["relationship"]: f["value"] for f in t["facets"]}["Track.on_album"]["identifier"][0]["value"]["exact"]
        self.assertEqual(before["id"], after["id"])
        self.assertEqual((album(before), album(after)), ("1", "2"))

    def test_item_7_an_identifier_that_is_not_a_declared_key_is_rejected(self):
        def change(docs):
            cm = next(c for c in docs["chinook.mapping"]["concept_mappings"] if c["concept"] == "Artist")
            cm["object_mappings"][0]["referent_mappings"][0]["expression"] = "Artist.Name"
        m = self.manager(self.copy_reading("bad", change), db=self.chinook())
        (r,) = self.q(m, "readings")["data"]["readings"]
        self.assertEqual(r["state"], "rejected")
        self.assertIn("identifier_not_a_declared_key", [d["code"] for d in r["diagnostics"]])


@unittest.skipUnless(yaml is not None, "needs PyYAML")
class TestCTMRejection(unittest.TestCase):
    """Reading contract §7, item 7: a Pair in a role played by Judgment is rejected (needs no store)."""

    def test_item_7_role_type(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = FORMAT_TEST / "ctm" / "ossie"
            for name in ("ctm.ontology.yaml", "ctm.semantic_model.yaml"):
                shutil.copyfile(source / name, Path(tmp) / name)
            doc = yaml.safe_load((source / "ctm.mapping.yaml").read_text())
            finding = next(c for c in doc["concept_mappings"] if c["concept"] == "Finding")
            of_judgment = next(ch for ch in finding["link_mappings"][0]["children"] if ch["relationship"] == "of_judgment")
            of_judgment["object_mapping"] = {"concept": "Pair", "referent_mappings": [ref("ref", "finding.judgment")]}
            (Path(tmp) / "ctm.mapping.yaml").write_text(yaml.safe_dump(doc))
            codes = [d["code"] for d in load(Path(tmp)).diagnostics]
        self.assertIn("role_type_mismatch", codes)


CTM_STORE = os.environ.get("KI_CTM_STORE")


@unittest.skipUnless(yaml is not None and CTM_STORE, "set KI_CTM_STORE to a CTM store (local-runs/ctm-current)")
class TestCTMConformance(ReadingFixture):
    """Reading contract §7, items 2 and 3. The store is read, never written."""
    FINDING = "judgment:t22conv:R2:read:NCT00112151:inclusion#inc.0"

    def counts(self, mapping_name):
        m = self.manager(FORMAT_TEST / "ctm" / "ossie" / mapping_name, db=Path(CTM_STORE))
        concepts, relationships = self.catalogue(m)
        return ({c: concepts[c]["count"]["value"] for c in
                 ("Source", "Interpretation", "Judgment", "Finding", "Citation", "Span", "SourceField")},
                relationships["Citation.cites"]["count"]["value"],
                sum(r["unresolved"]["value"] for r in relationships.values() if r["unresolved"]))

    def test_item_2_counts_with_both_mappings(self):
        expected = ({"Source": 384, "Interpretation": 1074, "Judgment": 4199, "Finding": 12006, "Citation": 15973,
                     "Span": 7037, "SourceField": 1916}, 15973, 0)
        self.assertEqual(self.counts("ctm.mapping.pk.yaml"), expected)
        self.assertEqual(self.counts("ctm.mapping.yaml"), expected)

    def test_item_3_the_walk(self):
        m = self.manager(FORMAT_TEST / "ctm" / "ossie" / "ctm.mapping.yaml", db=Path(CTM_STORE))
        rid = self.rid(m)
        finding = self.thing(m, "Finding", self.FINDING)
        citations = self.data(m, "links", reading=rid, thing=finding["id"], relationship="Citation.holder", role=1)
        self.assertEqual(citations["count"]["value"], 2)
        citation = self.thing(m, "Citation", self.FINDING, 0)
        cites = self.data(m, "links", reading=rid, thing=citation["id"], relationship="Citation.cites", role=0)["links"][0]
        span = cites["roles"][1]["value"]
        self.assertEqual((cites["recorded_on"], cites["direction"]), (0, "outgoing"))
        self.assertEqual((span["concept"], span["identifier"][0]["value"]["exact"]), ("Span", "note:trec-2022-1@trec2022#s0"))
        detail = self.data(m, "thing", reading=rid, id=span["id"])
        field = {f["relationship"]: f["value"] for f in detail["facets"]}["Span.in_field"]
        self.assertEqual([i["value"]["exact"] for i in field["identifier"]], ["note:trec-2022-1@trec2022", "text"])
        selection = self.data(m, "selection", reading=rid, thing=span["id"])
        self.assertEqual((selection["status"], selection["code_points"]["start"], selection["code_points"]["end"]),
                         ("available", 0, 62))
        self.assertEqual((selection["utf16"]["start"], selection["utf16"]["end"]), (0, 62))
        incoming = next(r for r in detail["relationships"] if r["relationship"] == "Citation.cites" and r["role"] == 1)
        self.assertEqual(incoming["incoming"], {"status": "exact", "value": 399, "reason": None})


if __name__ == "__main__":
    unittest.main()

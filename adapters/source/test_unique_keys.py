"""Declared UNIQUE constraints verified as identities (decision of 2026-12-07).

Run: python3 -m unittest adapters.source.test_unique_keys -v

A declared unique key is verified like the primary key, on first use and under
a budget window of its own: no NULL component, no repeated typed key,
supported and bounded components, an exact indexed lookup for every row. It
lets a row be found by that key (`/search` `mode=unique_key`); handles stay
those of the primary key.
"""
from __future__ import annotations

import json
import unittest

from adapters.source.model import SourceError
from adapters.source.test_source import Fixture


def key(*components):
    return json.dumps([{"column": c, "storage_class": k, "exact": v} for c, k, v in components])


class UniqueKeys(Fixture):
    def schema(self, m, table):
        return next(r for r in self.query(m, "schema")["relations"] if r["name"] == table)

    def find(self, m, table, *components):
        return self.query(m, "search", table=table, mode="unique_key", key=key(*components))


class TestDeclaredUniqueKeys(UniqueKeys):
    def setUp(self):
        super().setUp()
        # The CTM shape: an integer primary key and a UNIQUE text id that
        # other tables reference.
        self.build("CREATE TABLE records(seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, kind TEXT);"
                   "CREATE TABLE judgment(id TEXT PRIMARY KEY, record TEXT NOT NULL REFERENCES records(id));",
                   [("INSERT INTO records(id, kind) VALUES (?, ?)", [("source:a", "source"), ("judgment:b", "judgment")]),
                    ("INSERT INTO judgment VALUES (?, ?)", [("judgment:b", "judgment:b")])])

    def test_schema_lists_declared_unique_keys_unverified(self):
        m = self.manager()
        entry = self.schema(m, "records")
        self.assertEqual(entry["unique_keys"], [{"status": "not_started", "key_columns": ["id"],
                                                 "verified_rows": None, "reason": None}])
        self.assertEqual(self.schema(m, "judgment")["unique_keys"], [])

    def test_unique_key_search_verifies_the_key_and_returns_the_primary_key_handle(self):
        m = self.manager()
        found = self.find(m, "records", ("id", "text", "judgment:b"))
        self.assertEqual(found["unique_identity"]["status"], "verified")
        self.assertEqual(found["unique_identity"]["verified_rows"], 2)
        self.assertEqual(len(found["rows"]), 1)
        row = found["rows"][0]
        self.assertEqual(row["matched_columns"], ["id"])
        self.assertEqual(row["key"], [{"column": "seq", "storage_class": "integer", "exact": "2"}])
        self.assertTrue(row["record_id"].startswith("sr1:"))
        self.assertEqual(self.query(m, "record", id=row["record_id"])["record_id"], row["record_id"])
        # The verdict is remembered and shown by the schema afterwards.
        self.assertEqual(self.schema(m, "records")["unique_keys"][0]["status"], "verified")

    def test_a_value_not_present_is_an_empty_window(self):
        m = self.manager()
        found = self.find(m, "records", ("id", "text", "judgment:zzz"))
        self.assertEqual((found["rows"], found["unique_identity"]["status"]), ([], "verified"))

    def test_text_keys_compare_their_exact_bytes(self):
        m = self.manager()
        self.assertEqual(self.find(m, "records", ("id", "text", "JUDGMENT:B"))["rows"], [])

    def test_columns_that_are_not_a_declared_unique_key_are_refused(self):
        m = self.manager()
        with self.assertRaises(SourceError) as refused:
            self.find(m, "records", ("kind", "text", "source"))
        self.assertEqual(refused.exception.code, "source_unique_key_not_found")

    def test_text_and_column_parameters_are_refused(self):
        m = self.manager()
        with self.assertRaises(SourceError):
            self.query(m, "search", table="records", mode="unique_key", text="x", key=key(("id", "text", "a")))


class TestUniqueKeyVerdicts(UniqueKeys):
    def test_a_null_component_makes_the_key_invalid(self):
        self.build("CREATE TABLE t(id INTEGER PRIMARY KEY, email TEXT UNIQUE);"
                   "INSERT INTO t(email) VALUES ('a@x'), (NULL), (NULL);")
        m = self.manager()
        found = self.find(m, "t", ("email", "text", "a@x"))
        self.assertEqual((found["unique_identity"]["status"], found["unique_identity"]["reason"]),
                         ("invalid", "null_unique_key_component"))
        # Discovery still reads the row; only the unique key's identity is refused.
        self.assertEqual(len(found["rows"]), 1)
        self.assertTrue(found["rows"][0]["record_id"])

    def test_composite_unique_key_in_declared_order(self):
        self.build("CREATE TABLE f(id INTEGER PRIMARY KEY, source TEXT NOT NULL, name TEXT NOT NULL, UNIQUE(source, name));"
                   "INSERT INTO f(source, name) VALUES ('s1', 'text'), ('s1', 'title'), ('s2', 'text');")
        m = self.manager()
        self.assertEqual(self.schema(m, "f")["unique_keys"][0]["key_columns"], ["source", "name"])
        found = self.find(m, "f", ("source", "text", "s1"), ("name", "text", "title"))
        self.assertEqual((found["unique_identity"]["status"], len(found["rows"])), ("verified", 1))
        with self.assertRaises(SourceError) as refused:
            self.find(m, "f", ("name", "text", "title"), ("source", "text", "s1"))
        self.assertEqual(refused.exception.code, "source_unique_key_not_found")

    def test_a_table_without_primary_key_finds_rows_by_unique_key_but_hands_no_handles(self):
        self.build("CREATE TABLE tag(name TEXT NOT NULL UNIQUE, colour TEXT);"
                   "INSERT INTO tag VALUES ('red', '#f00'), ('blue', '#00f');")
        m = self.manager()
        found = self.find(m, "tag", ("name", "text", "red"))
        self.assertEqual(found["unique_identity"]["status"], "verified")
        self.assertEqual(found["identity"]["status"], "no_declared_key")
        self.assertIsNone(found["rows"][0]["record_id"])

    def test_only_unique_constraints_count(self):
        # CREATE UNIQUE INDEX, partial and expression indexes are not declared
        # UNIQUE constraints; a UNIQUE on the primary key's columns adds nothing.
        self.build("CREATE TABLE t(id INTEGER PRIMARY KEY, a TEXT, b TEXT, c TEXT, UNIQUE(id));"
                   "CREATE UNIQUE INDEX t_a ON t(a);"
                   "CREATE UNIQUE INDEX t_b ON t(b) WHERE b IS NOT NULL;"
                   "CREATE UNIQUE INDEX t_c ON t(lower(c));")
        self.assertEqual(self.schema(self.manager(), "t")["unique_keys"], [])

    def test_a_collation_override_is_unsupported(self):
        self.build("CREATE TABLE t(id INTEGER PRIMARY KEY, code TEXT, UNIQUE(code COLLATE NOCASE));"
                   "INSERT INTO t(code) VALUES ('A1');")
        m = self.manager()
        self.assertEqual(self.schema(m, "t")["unique_keys"][0]["reason"], "unique_key_collation_differs_from_column")
        found = self.find(m, "t", ("code", "text", "A1"))
        self.assertEqual(found["unique_identity"]["status"], "unsupported")

    def test_verification_has_its_own_budget_and_reports_it(self):
        self.build("CREATE TABLE t(id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE);",
                   [("INSERT INTO t(code) VALUES (?)", [(f"c{i}",) for i in range(20)])])
        m = self.manager(reader_options={"verify_rows": 5})
        found = self.find(m, "t", ("code", "text", "c3"))
        self.assertEqual((found["unique_identity"]["status"], found["unique_identity"]["reason"]),
                         ("budget_exceeded", "identity_verification_budget_exceeded"))

    def test_typed_values_one_and_text_one_are_different_keys(self):
        self.build("CREATE TABLE t(id INTEGER PRIMARY KEY, k UNIQUE NOT NULL);"
                   "INSERT INTO t(k) VALUES (1), ('1');")
        m = self.manager()
        as_integer = self.find(m, "t", ("k", "integer", "1"))
        as_text = self.find(m, "t", ("k", "text", "1"))
        self.assertEqual(as_integer["unique_identity"]["status"], "verified")
        self.assertEqual([r["key"][0]["exact"] for r in as_integer["rows"]], ["1"])
        self.assertEqual([r["key"][0]["exact"] for r in as_text["rows"]], ["2"])


if __name__ == "__main__":
    unittest.main()

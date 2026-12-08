"""Chinook demonstration checks against the real v1.4.5 artifact.

Run after `python3 examples/chinook/prepare.py --view-copy`:

    python3 examples/chinook/test_chinook.py

The structural adapter runs as a real process on a free loopback port, as the
demo starts it; expectations are read from the same file through a
separate immutable SQLite connection, never typed in by hand. Skips (does
not fail) when the prepared files are absent.
"""

from __future__ import annotations

import hashlib
import json
import socket
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
DATA = HERE / "data"
UPSTREAM = DATA / "Chinook_Sqlite.sqlite"
VIEW_COPY = DATA / "Chinook_Sqlite.with-view.sqlite"
VIEW_SQL = HERE / "views" / "invoice_line_customer.sql"

sys.path.insert(0, str(HERE))
from prepare import UPSTREAM_SHA256  # noqa: E402

PREPARED = UPSTREAM.exists() and VIEW_COPY.exists()


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def state(path: Path) -> tuple[str, int, list[str]]:
    sidecars = sorted(p.name for p in path.parent.glob(path.name + "-*"))
    return sha256(path), path.stat().st_mtime_ns, sidecars


@contextmanager
def source(path: Path):
    """An independent, immutable read of the same file, for expectations."""
    db = sqlite3.connect(f"file:{path}?mode=ro&immutable=1", uri=True)
    db.row_factory = sqlite3.Row
    try:
        yield db
    finally:
        db.close()


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


@contextmanager
def adapter(*args: str):
    port = free_port()
    process = subprocess.Popen(
        [sys.executable, *args, "--port", str(port)],
        cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
    )
    try:
        # The adapter prints its address once it is serving.
        if not process.stdout.readline():
            raise RuntimeError(f"{args[0]} did not start: {process.stderr.read()}")

        def get(path: str) -> object:
            with urlopen(f"http://127.0.0.1:{port}{path}") as response:
                return json.load(response)

        yield get
    finally:
        process.terminate()
        process.wait(timeout=10)
        process.stdout.close()
        process.stderr.close()


def structural(path: Path = UPSTREAM):
    return adapter("adapters/sqlite/server.py", "--db", str(path))


BEFORE: dict[Path, tuple[str, int, list[str]]] = {}


def setUpModule() -> None:
    if PREPARED:
        for path in (UPSTREAM, VIEW_COPY):
            BEFORE[path] = state(path)


def tearDownModule() -> None:
    # Every adapter run above read these files; none may have changed them.
    for path, before in BEFORE.items():
        after = state(path)
        if after != before:
            raise AssertionError(f"{path.name} changed: {before} -> {after}")


@unittest.skipUnless(PREPARED, "run examples/chinook/prepare.py --view-copy first")
class Source(unittest.TestCase):
    def test_upstream_is_the_pinned_artifact(self) -> None:
        self.assertEqual(sha256(UPSTREAM), UPSTREAM_SHA256)

    def test_upstream_has_no_views_and_the_view_is_in_the_copy_only(self) -> None:
        with source(UPSTREAM) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='view'").fetchone()[0], 0)
        with source(VIEW_COPY) as db:
            views = db.execute("SELECT name, sql FROM sqlite_master WHERE type='view'").fetchall()
        self.assertEqual([row["name"] for row in views], ["InvoiceLineCustomer"])
        # The stored definition is the reviewed text, disclosure included.
        authored = VIEW_SQL.read_text(encoding="utf-8")
        statement = authored[authored.index("CREATE VIEW"):].rstrip().rstrip(";")
        self.assertEqual(views[0]["sql"], statement)
        self.assertIn("NOT part of", views[0]["sql"])

    def test_copy_differs_from_upstream_only_by_the_view(self) -> None:
        self.assertNotEqual(sha256(VIEW_COPY), sha256(UPSTREAM))
        with source(UPSTREAM) as up, source(VIEW_COPY) as copy:
            for table in ("InvoiceLine", "Invoice", "Track", "Customer"):
                self.assertEqual(
                    up.execute(f"SELECT * FROM {table} ORDER BY 1").fetchall(),
                    copy.execute(f"SELECT * FROM {table} ORDER BY 1").fetchall(),
                )


@unittest.skipUnless(PREPARED, "run examples/chinook/prepare.py --view-copy first")
class Structural(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = structural()
        cls.get = staticmethod(cls.server.__enter__())
        cls.schema = cls.get("/sqlite/schema")

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.__exit__(None, None, None)

    def table(self, name: str) -> dict:
        return next(table for table in self.schema["tables"] if table["name"] == name)

    def test_schema_is_the_file_as_stored(self) -> None:
        with source(UPSTREAM) as db:
            names = [row[0] for row in db.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
            counts = {name: db.execute(f'SELECT COUNT(*) FROM "{name}"').fetchone()[0] for name in names}
        self.assertEqual(self.schema["file_sha256"], UPSTREAM_SHA256)
        self.assertEqual([table["name"] for table in self.schema["tables"]], names)
        self.assertEqual(len(names), 11)
        self.assertEqual(self.schema["views"], [])
        self.assertEqual({table["name"]: table["rows"] for table in self.schema["tables"]}, counts)
        # Structure carries no reading of its own.
        self.assertNotIn("reading", self.schema)

    def test_declared_keys_and_foreign_keys(self) -> None:
        track = self.table("Track")
        self.assertEqual(track["pk"], ["TrackId"])
        self.assertEqual(
            sorted((group[0]["from"], group[0]["table"], group[0]["to"]) for group in track["fks"]),
            [("AlbumId", "Album", "AlbumId"), ("GenreId", "Genre", "GenreId"), ("MediaTypeId", "MediaType", "MediaTypeId")],
        )
        line = self.table("InvoiceLine")
        self.assertEqual(
            sorted((group[0]["from"], group[0]["table"]) for group in line["fks"]),
            [("InvoiceId", "Invoice"), ("TrackId", "Track")],
        )
        self.assertEqual(
            [(column["name"], column["type"]) for column in line["columns"]],
            [("InvoiceLineId", "INTEGER"), ("InvoiceId", "INTEGER"), ("TrackId", "INTEGER"),
             ("UnitPrice", "NUMERIC(10,2)"), ("Quantity", "INTEGER")],
        )

    def test_joining_table_has_a_composite_verified_key(self) -> None:
        playlist_track = self.table("PlaylistTrack")
        self.assertEqual(playlist_track["pk"], ["PlaylistId", "TrackId"])
        window = self.get("/sqlite/rows?table=PlaylistTrack&limit=3&offset=0")
        self.assertTrue(window["navigable"])
        self.assertEqual(window["ordering_guarantee"], "declared key")
        with source(UPSTREAM) as db:
            expected = [dict(row) for row in db.execute(
                "SELECT * FROM PlaylistTrack ORDER BY PlaylistId, TrackId LIMIT 3")]
        self.assertEqual(window["rows"], expected)

    def test_rows_page_by_declared_key(self) -> None:
        first = self.get("/sqlite/rows?table=Track&limit=2&offset=0")
        last = self.get("/sqlite/rows?table=Track&limit=50&offset=3500")
        self.assertEqual(first["total"], 3503)
        self.assertEqual([row["TrackId"] for row in first["rows"]], [1, 2])
        self.assertEqual([row["TrackId"] for row in last["rows"]], [3501, 3502, 3503])

    def test_values_are_served_as_stored(self) -> None:
        with source(UPSTREAM) as db:
            for table, key, value in (("Track", "TrackId", 2), ("Artist", "ArtistId", 6), ("Invoice", "InvoiceId", 1)):
                stored = dict(db.execute(f'SELECT * FROM "{table}" WHERE "{key}" = ?', (value,)).fetchone())
                window = self.get(f"/sqlite/rows?table={table}&limit=1&offset={value - 1}")
                self.assertEqual(window["rows"], [stored])
        track = self.get("/sqlite/rows?table=Track&limit=1&offset=1")["rows"][0]
        self.assertIsNone(track["Composer"])
        self.assertEqual(track["UnitPrice"], 0.99)
        self.assertEqual(self.get("/sqlite/rows?table=Artist&limit=1&offset=5")["rows"][0]["Name"], "Antônio Carlos Jobim")


if __name__ == "__main__":
    unittest.main(verbosity=2)

#!/usr/bin/env python3
"""The Mondial database as one SQLite file. Stdlib only.

    python3 examples/mondial/prepare.py               # download, verify, build
    python3 examples/mondial/prepare.py --from PATH   # from a dump you already have

Mondial is published for PostgreSQL among others. This reads the dump in the
RODI benchmark (pinned by commit and SHA-256) and writes the same tables, rows
and declared keys to SQLite. Left out: the dump's CHECK rules, and the other
schemas in it. A pair of coordinates stays text, `(41.33,19.82)`, because SQLite
has no type for one. The result lands in data/, which git ignores.
"""
from __future__ import annotations

import argparse
import hashlib
import re
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from download import download  # noqa: E402

URL = "https://raw.githubusercontent.com/chrpin/rodi/64ae74ba2b9d21e98733e0ddfbd3a1ffae73706a/data/mondial_rel/dump.sql"
SHA256 = "323668e838a6eb012c6b93c269af903e300d99936a2276d3c4a306d45d112c2a"
SCHEMA = "mondial_rel"
ESCAPES = {"\\\\": "\\", "\\t": "\t", "\\n": "\n", "\\r": "\r", "\\b": "\b", "\\f": "\f", "\\v": "\v"}


def quote(name: str) -> str:
    return '"' + name.strip().strip('"').replace('"', '""') + '"'


def names(text: str) -> str:
    return ", ".join(quote(name) for name in text.split(","))


def kind(declared: str) -> str:
    """The affinity that keeps a value as it was: numbers as numbers, the rest as text."""
    return "NUMERIC" if declared.startswith(("numeric", "integer", "smallint", "bigint")) else "TEXT"


def value(text: str):
    return None if text == "\\N" else re.sub(r"\\.", lambda found: ESCAPES.get(found[0], found[0][1:]), text)


def statements(dump: str):
    """What the dump does in Mondial's own schema, in order: a table, its rows, a constraint."""
    schema = None
    for found in re.finditer(
            r"^SET search_path = (?P<schema>\w+),"
            r"|^CREATE TABLE (?P<table>\S+) \(\n(?P<columns>.*?)\n\);"
            r"|^COPY (?P<into>\S+) \((?P<fields>.*?)\) FROM stdin;\n(?P<rows>.*?)^\\\.$"
            r"|^ALTER TABLE ONLY (?P<altered>\S+)\s+ADD CONSTRAINT \S+ (?P<rule>PRIMARY KEY|UNIQUE|FOREIGN KEY) \((?P<on>[^)]*)\)"
            r"(?: REFERENCES (?P<parent>\w+)\((?P<parent_on>[^)]*)\))?", dump, re.M | re.S):
        if found["schema"]:
            schema = found["schema"]
        elif schema == SCHEMA:
            yield found


def build(dump: str, target: Path) -> None:
    tables: dict[str, list[str]] = {}
    rules: dict[str, list[str]] = {}
    rows = []
    for found in statements(dump):
        if found["table"]:
            columns = re.findall(r"^    (?!CONSTRAINT)(\S+) (.+?),?$", found["columns"], re.M)
            tables[found["table"]] = [f"{quote(name)} {kind(rest)}{' NOT NULL' if 'NOT NULL' in rest else ''}" for name, rest in columns]
            rules[found["table"]] = []
        elif found["into"]:
            rows.append((found["into"], found["fields"], found["rows"].splitlines()))
        else:
            rule = f"{found['rule']} ({names(found['on'])})"
            if found["parent"]:
                rule += f" REFERENCES {quote(found['parent'])} ({names(found['parent_on'])})"
            if rule not in rules[found["altered"]]:
                rules[found["altered"]].append(rule)
    target.unlink(missing_ok=True)
    with sqlite3.connect(target) as db:
        for table, columns in tables.items():
            db.execute(f"CREATE TABLE {quote(table)} (\n  " + ",\n  ".join(columns + rules[table]) + "\n)")
        for table, fields, lines in rows:
            width = fields.count(",") + 1
            db.executemany(f"INSERT INTO {quote(table)} ({names(fields)}) VALUES ({', '.join('?' * width)})",
                           ([value(cell) for cell in line.split("\t")] for line in lines))
    db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--from", dest="local", type=Path, help="a copy of the dump")
    local = parser.parse_args().local
    raw = local.read_bytes() if local else download(URL)
    if (actual := hashlib.sha256(raw).hexdigest()) != SHA256:
        raise SystemExit(f"SHA-256 {actual} is not the pinned dump {SHA256}")
    target = HERE / "data" / "mondial.sqlite"
    target.parent.mkdir(exist_ok=True)
    build(raw.decode("utf-8"), target)
    with sqlite3.connect(f"{target.as_uri()}?mode=ro", uri=True) as db:
        tables = [name for name, in db.execute("SELECT name FROM sqlite_schema WHERE type = 'table'")]
        total = sum(db.execute(f"SELECT count(*) FROM {quote(name)}").fetchone()[0] for name in tables)
        broken = len(db.execute("PRAGMA foreign_key_check").fetchall())
    print(f"prepared {target}\n{len(tables)} tables, {total:,} rows, {broken} references that lead nowhere")


if __name__ == "__main__":
    main()

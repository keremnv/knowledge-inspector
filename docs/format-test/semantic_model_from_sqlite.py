"""Write an Ossie semantic model for chosen tables of a SQLite file.

Tests the claim that KI's capture already holds what an Ossie semantic model
says (tables, keys, declared foreign keys), so a reading need only supply the
ontology and the mapping. Reads the file only.

    python semantic_model_from_sqlite.py DB NAME TABLE [TABLE ...] > out.yaml
"""
import sqlite3
import sys

import yaml

TYPES = {"INTEGER": "Integer", "NUMERIC": "Decimal", "DATETIME": "DateTime"}


def ossie_type(declared: str) -> str:
    base = declared.split("(")[0].upper()
    return TYPES.get(base, "String")


def main(db: str, name: str, tables: list[str]) -> None:
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    datasets, relationships = [], []
    for table in tables:
        cols = con.execute(f"PRAGMA table_info([{table}])").fetchall()
        pk = [c[1] for c in sorted((c for c in cols if c[5]), key=lambda c: c[5])]
        unique = []
        for index in con.execute(f"PRAGMA index_list([{table}])").fetchall():
            if index[2] and index[3] == "u":  # unique, created by a UNIQUE constraint
                unique.append([r[2] for r in con.execute(f"PRAGMA index_info([{index[1]}])").fetchall()])
        datasets.append({
            "name": table,
            "source": table,
            "primary_key": pk,
            **({"unique_keys": unique} if unique else {}),
            "fields": [
                {"name": c[1], "expression": {"sql": c[1]},
                 "datatype": ossie_type(c[2])}
                for c in cols
            ],
        })
        fks: dict[int, list] = {}
        for fk in con.execute(f"PRAGMA foreign_key_list([{table}])").fetchall():
            fks.setdefault(fk[0], []).append(fk)
        for group in fks.values():
            target = group[0][2]
            if target not in tables:
                continue
            group.sort(key=lambda f: f[1])
            relationships.append({
                "name": f"{table}_{'_'.join(f[3] for f in group)}_to_{target}",
                "from": table,
                "to": target,
                "from_columns": [f[3] for f in group],
                "to_columns": [f[4] for f in group],
            })
    doc = {
        "version": "0.3.0.dev0",
        "name": name,
        "description": f"Generated from the SQLite schema of {db.rsplit('/', 1)[-1]}: tables, primary keys and declared foreign keys only.",
        "datasets": datasets,
        "relationships": relationships,
    }
    yaml.safe_dump(doc, sys.stdout, sort_keys=False, width=120)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])

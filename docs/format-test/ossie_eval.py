"""Evaluate an Ossie mapping over a SQLite file, for the format test only.

Supports the subset the test readings use: expressions of the form
`DATASET.FIELD` with an optional `WHERE ( condition )` over the same dataset,
nested referent mappings, and link-mapping trees. Each object is identified by
its concept and the values of its identifier; each link by its relationship and
role tuple; each remembers the rowids that back it. Reads the file only.

    python ossie_eval.py MAPPING DB [CONCEPT.RELATIONSHIP=ROLE,ROLE ...]

Prints objects and links per concept and relationship, and the number of rows
that collapsed into an existing link (Ossie relationships have set semantics).
"""
import re
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

import yaml

EXPR = re.compile(r"^\s*(\w+)\.(\w+)\s*(?:WHERE\s*\((.*)\))?\s*$", re.S)


class Mapping:
    def __init__(self, mapping_path: Path, db: str):
        self.doc = yaml.safe_load(mapping_path.read_text())
        base = mapping_path.parent
        model = yaml.safe_load((base / self.doc["semantic_model_ref"]["iri"]).read_text())
        self.tables = {d["name"]: d["source"] for d in model["datasets"]}
        self.columns = {(d["name"], f["name"]): f["expression"]["sql"] for d in model["datasets"] for f in d.get("fields", [])}
        self.con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
        self.objects = defaultdict(dict)  # concept -> identity -> rowids
        self.links = defaultdict(dict)    # relationship -> tuple -> rowids
        self.collapsed = defaultdict(int)

    def column(self, dataset: str, field: str) -> str:
        return f'"{self.columns[(dataset, field)]}"'

    def condition(self, dataset: str, text: str | None) -> str:
        if not text:
            return "1"
        sql = text.replace("==", "=")
        return re.sub(rf"\b{dataset}\.(\w+)", lambda m: self.column(dataset, m.group(1)), sql)

    def leaves(self, om: dict) -> list:
        """Every expression an object mapping reads, depth first."""
        if "expression" in om:
            return [om["expression"]]
        out = []
        for rm in om["referent_mappings"]:
            out += self.leaves(rm)
        return out

    def rows(self, expressions: list[str]):
        """Rows of the one dataset these expressions read, filtered by all their conditions."""
        parsed = [EXPR.match(e) for e in expressions]
        if not all(parsed):
            raise ValueError(f"unsupported expression in {expressions}")
        datasets = {p.group(1) for p in parsed}
        if len(datasets) != 1:
            raise ValueError(f"expressions span datasets {datasets}")
        dataset = datasets.pop()
        where = " AND ".join(f"({self.condition(dataset, p.group(3))})" for p in parsed)
        cols = ", ".join(self.column(dataset, p.group(2)) for p in parsed)
        sql = f'SELECT rowid, {cols} FROM "{self.tables[dataset]}" WHERE {where}'
        for row in self.con.execute(sql):
            yield row[0], dict(zip(expressions, row[1:]))

    def identity(self, concept: str, om: dict, values: dict):
        if "expression" in om:
            return values[om["expression"]]
        parts = tuple(self.identity(None, rm, values) for rm in om["referent_mappings"])
        if any(p is None for p in parts):
            return None
        return (concept, parts) if concept else parts

    def run(self):
        for cm in self.doc["concept_mappings"]:
            concept = cm["concept"]
            for om in cm.get("object_mappings", []):
                for rowid, values in self.rows(self.leaves(om)):
                    key = self.identity(concept, om, values)
                    self.objects[concept].setdefault(key, []).append(rowid)
            for lm in cm.get("link_mappings", []):
                self.walk(concept, lm, [lm["object_mapping"]], [concept])

    def walk(self, concept: str, node: dict, path: list, concepts: list):
        if node.get("relationship"):
            name = f"{concept}.{node['relationship']}"
            exprs = [e for om in path for e in self.leaves(om)]
            for rowid, values in self.rows(exprs):
                key = tuple(self.identity(c, om, values) for c, om in zip(concepts, path))
                if any(k is None for k in key):
                    continue
                backing = self.links[name].setdefault(key, [])
                if backing:
                    self.collapsed[name] += 1
                backing.append(rowid)
        for child in node.get("children", []):
            om = child["object_mapping"]
            self.walk(concept, child, path + [om], concepts + [om.get("concept")])


def main():
    m = Mapping(Path(sys.argv[1]), sys.argv[2])
    m.run()
    for concept, objs in m.objects.items():
        print(f"object  {concept:16} {len(objs):6}")
    for name, links in m.links.items():
        extra = f"  ({m.collapsed[name]} rows collapsed)" if m.collapsed[name] else ""
        print(f"link    {name:28} {len(links):6}{extra}")
    for probe in sys.argv[3:]:
        name, _, key = probe.partition("=")
        for link, rowids in m.links[name].items():
            if repr(link) == key or key in repr(link):
                print(f"trace   {name} {link} <- rowids {rowids}")


if __name__ == "__main__":
    main()

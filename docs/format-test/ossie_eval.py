"""Evaluate an Ossie mapping over a SQLite file, for the format test and the
evaluation walkthrough only.

Supports the subset the test readings use: expressions of the form
`DATASET.FIELD` with an optional `WHERE ( condition )` over the same dataset,
nested referent mappings, and link-mapping trees. Each object is identified by
its concept and the values of its identifier; each link by its relationship and
role tuple. Each remembers what backs it: the table, the row's primary key (as
Source identifies rows; never a rowid) and the columns read. A link whose
entity role names an identity no object mapping populated is unresolved.
Reads the file only.

    python ossie_eval.py MAPPING DB
"""
import re
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

import yaml

EXPR = re.compile(r"^\s*(\w+)\.(\w+)\s*(?:WHERE\s*\((.*)\))?\s*$", re.S)


class Evaluation:
    def __init__(self, mapping_path: Path, db: str):
        self.doc = yaml.safe_load(mapping_path.read_text())
        base = mapping_path.parent
        model = yaml.safe_load((base / self.doc["semantic_model_ref"]["iri"]).read_text())
        ontology = yaml.safe_load((base / self.doc["ontology_ref"]["iri"]).read_text())
        self.reading = ontology["name"]
        self.entity_types = {c["concept"] for c in ontology["ontology"] if c["type"] == "EntityType"}
        self.functional = {f'{c["concept"]}.{r["name"]}' for c in ontology["ontology"] for r in c.get("relationships", [])
                           if r.get("multiplicity") in ("ManyToOne", "OneToOne")}
        self.tables = {d["name"]: d["source"] for d in model["datasets"]}
        self.keys = {d["name"]: d.get("primary_key", []) for d in model["datasets"]}
        self.columns = {(d["name"], f["name"]): f["expression"]["sql"] for d in model["datasets"] for f in d.get("fields", [])}
        self.con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
        self.objects = defaultdict(dict)  # concept -> identity -> [backing]
        self.links = defaultdict(dict)    # relationship -> role tuple -> [backing]
        self.collapsed = defaultdict(int)

    # -- reading rows --------------------------------------------------------

    def column(self, dataset: str, field: str) -> str:
        return f'"{self.columns[(dataset, field)]}"'

    def condition(self, dataset: str, text: str | None) -> str:
        if not text:
            return "1"
        sql = text.replace("==", "=")
        return re.sub(rf"\b{dataset}\.(\w+)", lambda m: self.column(dataset, m.group(1)), sql)

    def leaves(self, om: dict) -> list:
        if "expression" in om:
            return [om["expression"]]
        return [e for rm in om["referent_mappings"] for e in self.leaves(rm)]

    def rows(self, expressions: list[str]):
        """Rows of the one dataset these expressions read, filtered by all their conditions.
        Yields (backing, values): backing is (table, primary key values, columns read)."""
        parsed = [EXPR.match(e) for e in expressions]
        if not all(parsed):
            raise ValueError(f"unsupported expression in {expressions}")
        datasets = {p.group(1) for p in parsed}
        if len(datasets) != 1:
            raise ValueError(f"expressions span datasets {datasets}")
        dataset = datasets.pop()
        key = self.keys[dataset]
        if not key:
            raise ValueError(f"{dataset} has no primary key: readable, never addressed (key shape 5)")
        where = " AND ".join(f"({self.condition(dataset, p.group(3))})" for p in parsed)
        read = [p.group(2) for p in parsed]
        cols = ", ".join([f'"{k}"' for k in key] + [self.column(dataset, f) for f in read])
        sql = f'SELECT {cols} FROM "{self.tables[dataset]}" WHERE {where}'
        for row in self.con.execute(sql):
            backing = (self.tables[dataset], tuple(row[: len(key)]), tuple(sorted(set(read))))
            yield backing, dict(zip(expressions, row[len(key):]))

    def identity(self, concept, om: dict, values: dict):
        if "expression" in om:
            return values[om["expression"]]
        parts = tuple(self.identity(None, rm, values) for rm in om["referent_mappings"])
        if any(p is None for p in parts):
            return None
        return (concept, parts) if concept else parts

    # -- evaluation ----------------------------------------------------------

    def run(self):
        for cm in self.doc["concept_mappings"]:
            concept = cm["concept"]
            for om in cm.get("object_mappings", []):
                for backing, values in self.rows(self.leaves(om)):
                    key = self.identity(concept, om, values)
                    self.objects[concept].setdefault(key, []).append(backing)
            for lm in cm.get("link_mappings", []):
                self.walk(concept, lm, [lm["object_mapping"]], [concept])
        return self

    def walk(self, concept, node, path, concepts):
        if node.get("relationship"):
            name = f"{concept}.{node['relationship']}"
            exprs = [e for om in path for e in self.leaves(om)]
            for backing, values in self.rows(exprs):
                key = tuple(self.identity(c, om, values) for c, om in zip(concepts, path))
                if any(k is None for k in key):
                    continue
                found = self.links[name].setdefault(key, [])
                if found:
                    self.collapsed[name] += 1
                found.append(backing)
        for child in node.get("children", []):
            om = child["object_mapping"]
            self.walk(concept, child, path + [om], concepts + [om.get("concept")])

    def unresolved(self):
        """Links with an entity role whose identity no object mapping populated."""
        out = defaultdict(list)
        for name, links in self.links.items():
            for key in links:
                for ident in key:
                    concept = ident[0] if isinstance(ident, tuple) and ident and ident[0] in self.entity_types else None
                    if concept and ident not in self.objects.get(concept, {}):
                        out[name].append((key, concept, ident))
        return out

    def report(self, out=sys.stdout):
        for concept, objs in self.objects.items():
            print(f"object  {concept:16} {len(objs):6}", file=out)
        for name, links in self.links.items():
            extra = f"  ({self.collapsed[name]} rows collapsed)" if self.collapsed[name] else ""
            print(f"link    {name:28} {len(links):6}{extra}", file=out)
        bad = self.unresolved()
        print(f"unresolved links: {sum(len(v) for v in bad.values())}", file=out)
        for name, items in bad.items():
            for key, concept, ident in items[:3]:
                print(f"  {name}: no {concept} {ident!r} in this capture; backed by {self.links[name][key]}", file=out)


def link_identity(ev: Evaluation, name: str, key: tuple):
    """A ManyToOne (or OneToOne) link is identified by all roles but the last,
    which they determine; any other link by its whole role tuple."""
    return key[:-1] if name in ev.functional else key


def diff(old: Evaluation, new: Evaluation):
    """Things and links by identity, between two captures under one reading:
    name -> (gone, came, changed)."""
    out = {}
    for name in sorted(set(old.objects) | set(new.objects)):
        a, b = set(old.objects.get(name, {})), set(new.objects.get(name, {}))
        if a != b:
            out[f"object {name}"] = (sorted(a - b, key=repr), sorted(b - a, key=repr), [])
    for name in sorted(set(old.links) | set(new.links)):
        a = {link_identity(old, name, k): k for k in old.links.get(name, {})}
        b = {link_identity(new, name, k): k for k in new.links.get(name, {})}
        gone = sorted((a[i] for i in a.keys() - b.keys()), key=repr)
        came = sorted((b[i] for i in b.keys() - a.keys()), key=repr)
        changed = sorted(((a[i], b[i]) for i in a.keys() & b.keys() if a[i] != b[i]), key=repr)
        if gone or came or changed:
            out[f"link {name}"] = (gone, came, changed)
    return out


if __name__ == "__main__":
    Evaluation(Path(sys.argv[1]), sys.argv[2]).run().report()

"""A reading evaluated over one Source capture (reading contract v1 §2).

One `Evaluator` per reading per Source session. It checks the reading
against the capture once (tables, columns, declared keys), then answers each
request with bounded SQL over the captured bytes, inside Source's operation
(its lock, authorizer and budgets). Nothing is materialised: things and links
exist exactly when recorded rows yield them in this capture.

Identity. A thing is a concept's identifier values. Things of a concept and
of its supertypes share the identifier of the topmost concept that declares
one (its *root*: `Source` and `Record` in the CTM reading), so a row read as
a Record and as a Source is one thing with both concepts. Values are compared
typed and byte-exact, as Source compares keys: never by label, case or
affinity.
"""
from __future__ import annotations

import hashlib
import sqlite3
import time
from dataclasses import dataclass, field

from adapters.reading.reading import Reading, diagnostic
from adapters.source.model import (MAX_CELL_BYTES, SourceError, framed, quote, scalar, storage)

MAX_BACKINGS = 20       # backings listed per link; `recorded_times` counts them all
UNVERIFIED = "identity_not_verified"


@dataclass
class ObjectSource:
    concept: str
    root: str
    table: str
    columns: list[str]          # identifier leaves, in identifier order
    where: str
    params: list
    key_kind: str               # "primary" or "unique"
    key_columns: list[str]      # the declared key, in its declared order
    read: list[str]
    at: str


@dataclass
class RoleSource:
    index: int
    name: str | None
    concept: str
    kind: str                   # "value" or "entity"
    root: str | None
    columns: list[str]


@dataclass
class LinkSource:
    relationship: object
    table: str
    roles: list[RoleSource]
    where: str
    params: list
    group: list[str]            # every role column, each once
    read: list[str]
    at: str


@dataclass
class Found:
    root: str
    values: tuple
    concepts: set
    backings: dict = field(default_factory=dict)   # (table, key values) -> columns read

    def keys(self, table):
        return [k for (t, k) in self.backings if t == table]


def cell(value) -> dict:
    """A Source cell, with Source's size rule: oversized TEXT is unavailable, never truncated."""
    if type(value) is str and len(value.encode("utf-8")) > MAX_CELL_BYTES:
        return {"storage_class": "text", "exact": None, "bytes": len(value.encode("utf-8")),
                "reason": "source_cell_budget_exceeded"}
    if type(value) is bytes and len(value) > MAX_CELL_BYTES:
        return {"storage_class": "blob", "bytes": len(value), "preview_only": True, "sha256": None,
                "reason": "blob_digest_budget_exceeded"}
    return scalar(value)


def match(columns, values) -> tuple[str, list]:
    """Typed, byte-exact equality, as Source matches keys."""
    parts, params = [], []
    for column, value in zip(columns, values):
        q = quote(column)
        parts.append(f"{q} = ? AND typeof({q}) = ?")
        params += [value, storage(value)]
        if type(value) is str:
            parts.append(f"{q} COLLATE BINARY = ?")
            params.append(value)
    return " AND ".join(parts) or "1", params


def any_of(columns, keys) -> tuple[str, list]:
    parts, params = [], []
    for key in keys:
        where, p = match(columns, key)
        parts.append(f"({where})")
        params += p
    return ("(" + " OR ".join(parts) + ")") if parts else "0", params


class Evaluator:
    def __init__(self, reading: Reading, reader, source_namespace: str):
        self.r = reading
        self.reader = reader
        self.namespace = source_namespace
        self.reading_id = reading.reading_id(source_namespace)
        self.prepared = False
        self.diagnostics: list[dict] = []
        self.objects: list[ObjectSource] = []
        self.links: list[LinkSource] = []
        self.by_root: dict[str, list[ObjectSource]] = {}
        self.by_relationship: dict[str, list[LinkSource]] = {}
        self.tables: list[str] = []
        self.things: dict[str, tuple] = {}
        self.db = None
        self.memo: dict = {}

    # ---- acceptance against the capture -----------------------------------------------

    @property
    def accepted(self) -> bool:
        return self.prepared and not self.r.diagnostics and not self.diagnostics

    def describe(self) -> dict:
        r = self.r
        return {"reading_id": self.reading_id, "name": r.name, "description": r.description,
                "origin": r.origin, "reading_digest": r.digest, "ossie_version": r.ossie_version,
                "state": "accepted" if self.accepted else "rejected",
                "diagnostics": r.diagnostics + self.diagnostics}

    def context(self, source_context: dict) -> dict:
        r = self.r
        return {**source_context, "reading_id": self.reading_id, "reading_digest": r.digest,
                "name": r.name, "origin": r.origin, "ossie_version": r.ossie_version}

    def prepare(self, db):
        """Check the reading against this capture once (§1.1, §1.4.1, §1.4.4)."""
        if self.prepared:
            return
        self.db = db
        if not self.r.diagnostics:
            datasets = self.datasets(db)
            if not self.diagnostics:
                self.compile(db, datasets)
        self.prepared = True

    def fail(self, code, at, detail=None):
        self.diagnostics.append(diagnostic(code, at, detail))

    def datasets(self, db) -> dict:
        """dataset name -> (table, field name -> column). KI's semantic model is
        the capture's base tables, each field a column; a supplied one is
        checked against it."""
        reader = self.reader
        tables = sorted(n for n, o in reader.objects.items() if o["kind"] == "table")
        model = self.r.semantic_model
        if model is None:
            return {t: (t, {c["name"]: c["name"] for c in reader.columns(db, t)}) for t in tables}
        out = {}
        for i, d in enumerate(model.get("datasets") or []):
            at = f"semantic_model.datasets[{i}]"
            if not isinstance(d, dict) or not isinstance(d.get("name"), str):
                self.fail("semantic_model_mismatch", at, "a dataset needs a name")
                continue
            table = d.get("source") if isinstance(d.get("source"), str) else d["name"]
            if table not in tables:
                self.fail("semantic_model_mismatch", at, f"{d['name']}: no table {table!r} in this capture")
                continue
            columns = [c["name"] for c in reader.columns(db, table)]
            fields = {}
            for j, f in enumerate(d.get("fields") or []):
                expression = f.get("expression") if isinstance(f, dict) else None
                sql = expression.get("sql") if isinstance(expression, dict) else expression
                if not isinstance(f, dict) or not isinstance(f.get("name"), str) or not isinstance(sql, str):
                    self.fail("semantic_model_mismatch", f"{at}.fields[{j}]", "a field needs a name and an expression")
                    continue
                column = sql.strip()
                if column.startswith('"') and column.endswith('"'):
                    column = column[1:-1].replace('""', '"')
                if column not in columns:
                    # A computed field: a definition, never a column KI reads.
                    continue
                fields[f["name"]] = column
            declared_pk = d.get("primary_key")
            if declared_pk is not None and list(declared_pk) != reader.pk(db, table):
                self.fail("semantic_model_mismatch", at, f"{d['name']}: primary key {declared_pk} is not the table's")
            declared_unique = [k["key_columns"] for k in reader.unique_keys(db, table)]
            for key in d.get("unique_keys") or []:
                if list(key) not in declared_unique:
                    self.fail("semantic_model_mismatch", at, f"{d['name']}: {key} is not a declared UNIQUE key")
            out[d["name"]] = (table, fields)
        return out

    def leaf(self, datasets, leaf, at):
        if leaf.dataset not in datasets:
            self.fail("unknown_dataset", at, leaf.dataset)
            return None
        table, fields = datasets[leaf.dataset]
        names = [leaf.field] + [c.field for c in leaf.conditions] + [c.other for c in leaf.conditions if c.other]
        for name in names:
            if name not in fields:
                self.fail("unknown_field", at, f"{leaf.dataset}.{name}")
                return None
        parts = []
        for c in leaf.conditions:
            q = quote(fields[c.field])
            if c.op in ("IS NULL", "IS NOT NULL"):
                parts.append((f"{q} {c.op}", ()))
            elif c.other is not None:
                parts.append((f"{q} {c.op} {quote(fields[c.other])}", ()))
            else:
                parts.append((f"{q} {c.op} ?", (c.value,)))
        read = [fields[n] for n in names]
        return table, fields[leaf.field], parts, read

    @staticmethod
    def where(parts, columns) -> tuple[str, list]:
        """The conditions, each once, and every role column present (a null
        role yields nothing: a recorded absence)."""
        parts = list(dict.fromkeys([*parts, *((f"{quote(c)} IS NOT NULL", ()) for c in columns)]))
        return " AND ".join(p[0] for p in parts) or "1", [v for p in parts for v in p[1]]

    def compile(self, db, datasets):
        r, reader = self.r, self.reader
        for om in r.object_mappings:
            compiled = [self.leaf(datasets, leaf, om.at) for leaf in om.leaves]
            if None in compiled:
                continue
            table = compiled[0][0]
            columns = [c[1] for c in compiled]
            pk = reader.pk(db, table)
            if set(columns) == set(pk) and len(columns) == len(pk):
                kind, key = "primary", pk
            else:
                unique = next((k["key_columns"] for k in reader.unique_keys(db, table)
                               if set(k["key_columns"]) == set(columns) and len(k["key_columns"]) == len(columns)), None)
                if unique is None:
                    self.fail("identifier_not_a_declared_key", om.at,
                              f"{om.concept}: {table}({', '.join(columns)}) is neither the primary key nor a declared UNIQUE key")
                    continue
                kind, key = "unique", unique
            where, params = self.where([p for c in compiled for p in c[2]], columns)
            self.objects.append(ObjectSource(om.concept, r.root(om.concept), table, columns, where, params, kind, key,
                                             list(dict.fromkeys(x for c in compiled for x in c[3])), om.at))
        for path in r.link_paths:
            roles, parts, read, table = [], [], [], None
            for index, role in enumerate(path.roles):
                compiled = [self.leaf(datasets, leaf, path.at) for leaf in role.leaves]
                if None in compiled:
                    break
                table = compiled[0][0]
                parts += [p for c in compiled for p in c[2]]
                read += [x for c in compiled for x in c[3]]
                declared = path.relationship.roles[index]
                roles.append(RoleSource(index, declared["name"], role.concept, role.kind,
                                        r.root(role.concept) if role.kind == "entity" else None,
                                        [c[1] for c in compiled]))
            else:
                group = list(dict.fromkeys(c for role in roles for c in role.columns))
                where, params = self.where(parts, group)
                self.links.append(LinkSource(path.relationship, table, roles, where, params, group,
                                             list(dict.fromkeys(read)), path.at))
        for src in self.objects:
            self.by_root.setdefault(src.root, []).append(src)
        self.identifying_links()
        for src in self.links:
            self.by_relationship.setdefault(src.relationship.id, []).append(src)
        self.tables = sorted({s.table for s in self.objects} | {s.table for s in self.links})

    def identifying_links(self):
        """Identifying relationships are facts too (`Citation.holder`): each
        thing's identifier yields their links, read from the same row. Taken
        from the root concept's own object mappings, or from its subtypes'
        where the root has none, so one row does not record one link twice."""
        r = self.r
        for root, sources in self.by_root.items():
            own = [s for s in sources if s.concept == root] or sources
            for src in own:
                i = 0
                for entry in r.identifier(root):
                    width = 1 if entry[1] == "value" else len(r.flat_paths(entry[2]))
                    rel = r.relationship(root, entry[0])
                    columns = src.columns[i:i + width]
                    i += width
                    roles = [RoleSource(0, None, src.concept, "entity", root, src.columns),
                             RoleSource(1, rel.roles[1]["name"], entry[2], entry[1],
                                        r.root(entry[2]) if entry[1] == "entity" else None, columns)]
                    self.links.append(LinkSource(rel, src.table, roles, src.where, src.params,
                                                 list(dict.fromkeys(src.columns)), src.read, src.at))

    def identifying(self, root) -> set[str]:
        return {self.r.relationship(root, name).id for name in self.r.concepts[root].identify_by}

    # ---- per request -------------------------------------------------------------------

    def bind(self, db):
        """Start one request: verify the keys this reading reads (each on first
        use, in a budget window of its own, as Source does), then answer from
        a fresh memo."""
        self.db, self.memo = db, {}
        for table in self.tables:
            self.reader.identity(db, table, verify=True)
        for src in self.objects:
            if src.key_kind == "unique":
                self.reader.unique_identity(db, src.table, src.key_columns, verify=True)
        self.reader.reset_budget(db)

    def key_state(self, src: ObjectSource) -> dict:
        if src.key_kind == "primary":
            return self.reader.identity(self.db, src.table)
        return self.reader.unique_identity(self.db, src.table, src.key_columns)

    def verified(self, src: ObjectSource) -> bool:
        return self.key_state(src)["status"] == "verified"

    def row_key(self, table) -> list[str] | None:
        """The columns that identify a row of `table`: its verified primary
        key, or else a verified declared unique key a thing is identified by."""
        state = self.reader.identity(self.db, table)
        if state["status"] == "verified":
            return state["key_columns"]
        for src in self.objects:
            if src.table == table and src.key_kind == "unique" and self.verified(src):
                return src.key_columns
        return None

    def execute(self, sql, params=()):
        return self.db.execute(sql, list(params)).fetchall()

    def count(self, sql, params) -> dict:
        """A count in a budget window of its own, cut to what is left of the
        request's: `exact`, or `unavailable`/`not_checked` with a reason; never
        a silent zero."""
        reader, cap = self.reader, self.reader._cap
        seconds = reader.query_seconds if cap is None else min(reader.query_seconds, cap["deadline"] - time.monotonic())
        steps = reader.vm_steps if cap is None else min(reader.vm_steps, cap["steps"])
        if seconds <= 0 or steps <= 0:
            return {"status": "not_checked", "value": None, "reason": "reading_request_budget_exceeded"}
        reader.reset_budget(self.db, seconds, steps)
        try:
            return {"status": "exact", "value": self.db.execute(sql, list(params)).fetchone()[0], "reason": None}
        except sqlite3.Error as failure:
            code = getattr(failure, "sqlite_errorcode", 0) & 0xff
            if code in {sqlite3.SQLITE_IOERR, sqlite3.SQLITE_CORRUPT, sqlite3.SQLITE_NOTADB, sqlite3.SQLITE_CANTOPEN}:
                raise
            return {"status": "unavailable", "value": None,
                    "reason": "source_query_budget_exceeded" if code == sqlite3.SQLITE_INTERRUPT else "unsupported_source_operation"}
        finally:
            reader.reset_budget(self.db)

    @staticmethod
    def add_counts(counts) -> dict:
        counts = list(counts)
        if all(c["status"] == "exact" for c in counts):
            return {"status": "exact", "value": sum(c["value"] for c in counts), "reason": None}
        worst = next(c for c in counts if c["status"] != "exact")
        return {"status": worst["status"], "value": None, "reason": worst["reason"]}

    # ---- identities --------------------------------------------------------------------

    def thing_id(self, root, values) -> str:
        return "rt1:" + hashlib.sha256(framed(["ki.reading.thing.v1", self.namespace, self.r.digest,
                                               root, list(values)])).hexdigest()

    def register(self, root, values) -> str | None:
        """Hand out a thing ID; this session accepts it back. Within Source's handle budget."""
        tid = self.thing_id(root, values)
        if tid not in self.things:
            if len(self.things) >= self.reader.key_rows:
                return None
            self.things[tid] = (root, tuple(values))
        return tid

    def link_id(self, src: LinkSource, values) -> str:
        rel = src.relationship
        roles = src.roles[:-1] if rel.functional else src.roles
        identity = [list(v) if role.kind == "value" else [role.root, list(v)] for role, v in zip(roles, values)]
        return "rl1:" + hashlib.sha256(framed(["ki.reading.link.v1", self.namespace, self.r.digest,
                                               rel.id, identity])).hexdigest()

    def find(self, root, values) -> tuple[Found | None, set]:
        """The thing with this identity, if recorded rows yield one, and the
        concepts whose sources could not be checked."""
        key = (root, tuple(values))
        if key in self.memo:
            return self.memo[key]
        found, unknown = Found(root, tuple(values), set()), set()
        for src in self.by_root.get(root, []):
            if len(values) != len(src.columns) or not self.verified(src):
                unknown.add(src.concept)
                continue
            columns = self.row_key(src.table)
            where, params = match(src.columns, values)
            for row in self.execute(f"SELECT {','.join(map(quote, columns))} FROM {quote(src.table)} "
                                    f"WHERE {where} AND ({src.where}) LIMIT 2", params + src.params):
                found.concepts.add(src.concept)
                found.backings.setdefault((src.table, tuple(row)), set()).update(src.read)
        result = (found if found.concepts else None, unknown)
        self.memo[key] = result
        return result

    def concept_of(self, found: Found) -> str:
        specific = self.r.most_specific(found.concepts)
        return specific[0] if len(specific) == 1 else found.root

    def backing(self, table, key, read) -> dict:
        reader = self.reader
        columns = self.row_key(table) or []
        state = reader.identity(self.db, table)
        record_id, reason = None, None
        if state["status"] == "verified":
            row = {c: (v, storage(v), None) for c, v in zip(columns, key)}
            if reader._issue(table, state, [row]):
                record_id = "sr1:" + hashlib.sha256(reader._preimage(table, columns, tuple(key))).hexdigest()
            else:
                reason = "identity_registry_budget_exceeded"
        else:
            reason = state["reason"] or state["status"]
        return {"table": table, "record_id": record_id, "reason": reason,
                "key": [{"column": c, **scalar(v)} for c, v in zip(columns, key)], "columns": sorted(read)}

    def backings(self, found: Found) -> list[dict]:
        return [self.backing(t, k, read) for (t, k), read in sorted(found.backings.items(), key=lambda e: repr(e[0]))]

    # ---- references, things -------------------------------------------------------------

    def ref(self, concept, values) -> dict:
        """A thing reference: resolved, or unresolved/unknown with the recorded values."""
        r = self.r
        root = r.root(concept)
        values = tuple(values)
        identifier = [{"path": p, "value": cell(v)} for p, v in zip(r.flat_paths(root), values)]
        found, unknown = self.find(root, values)
        if found and any(r.is_a(c, concept) for c in found.concepts):
            label, _ = self.label(found)
            return {"id": self.register(root, values), "concept": self.concept_of(found), "identifier": identifier,
                    "label": label, "resolution": "resolved", "reason": None}
        if any(r.is_a(c, concept) for c in unknown):
            return {"id": None, "concept": concept, "identifier": identifier, "label": None,
                    "resolution": "unknown", "reason": UNVERIFIED}
        return {"id": None, "concept": concept, "identifier": identifier, "label": None, "resolution": "unresolved",
                "reason": "other_concept" if found else "no_thing"}

    def facet_rows(self, found: Found, only: str | None = None):
        """(source, value row) for each facet of the thing: a functional binary
        link whose first role is the thing, read from one of its own rows."""
        r = self.r
        for rid, sources in self.by_relationship.items():
            if only is not None and rid != only:
                continue
            for src in sources:
                rel = src.relationship
                if not (rel.functional and len(src.roles) == 2):
                    continue
                first = src.roles[0]
                if first.root != found.root or not any(r.is_a(c, first.concept) for c in found.concepts):
                    continue
                keys = found.keys(src.table)
                columns = self.row_key(src.table)
                if not keys or not columns:
                    continue
                where, params = match(first.columns, found.values)
                mine, mine_params = any_of(columns, keys)
                value = src.roles[1].columns
                rows = self.execute(f"SELECT DISTINCT {','.join(map(quote, value))} FROM {quote(src.table)} "
                                    f"WHERE {where} AND ({src.where}) AND {mine}", params + src.params + mine_params)
                for row in rows:
                    yield src, tuple(row)

    def facet_value(self, src, row):
        role = src.roles[1]
        return cell(row[0]) if role.kind == "value" else self.ref(role.concept, row)

    def label(self, found: Found):
        r = self.r
        for concept in self.r.most_specific(found.concepts) + [found.root]:
            owner, name = r.annotation(concept, "ki:label")
            if name:
                rel = r.relationship(owner, name)
                for src, row in self.facet_rows(found, only=rel.id):
                    if src.roles[1].kind == "value":
                        return cell(row[0]), "declared"
                return None, "declared"
        return None, "identifier"

    def identifier(self, root, values) -> list[dict]:
        r, out, i = self.r, [], 0
        for entry in r.identifier(root):
            if entry[1] == "value":
                out.append({"relationship": entry[0], "value": cell(values[i])})
                i += 1
            else:
                n = len(r.flat_paths(entry[2]))
                out.append({"relationship": entry[0], "value": self.ref(entry[2], values[i:i + n])})
                i += n
        return out

    def thing(self, found: Found, detail=False) -> dict:
        r = self.r
        concept = self.concept_of(found)
        # The identifying relationships are the identifier, shown once there.
        identifying = self.identifying(found.root)
        facets = [{"relationship": src.relationship.id, "value": self.facet_value(src, row), "columns": sorted(src.read)}
                  for src, row in self.facet_rows(found) if src.relationship.id not in identifying]
        identifier = self.identifier(found.root, found.values)
        label, label_source = self.label(found)
        part_of = None
        owner, name = r.annotation(concept, "ki:part_of")
        if name:
            rid = r.relationship(owner, name).id
            part_of = next((f["value"] for f in facets if f["relationship"] == rid), None)
        listed = None
        owner, value = r.annotation(concept, "ki:ordered_list")
        if value:
            by_name = {e["relationship"]: e["value"] for e in identifier}
            listed = {"owner": by_name.get(value["owner"]), "position": by_name.get(value["position"])}
        out = {"id": self.register(found.root, found.values), "concept": concept, "concepts": sorted(found.concepts),
               "identifier": identifier, "label": label, "label_source": label_source, "facets": facets,
               "part_of": part_of, "list": listed, "backings": self.backings(found)}
        if detail:
            out["relationships"] = self.roles_played(found)
        return out

    def resolve_thing(self, tid) -> Found:
        entry = self.things.get(tid)
        if entry is None:
            raise SourceError("reading_thing_not_found_in_session", 404)
        found, _ = self.find(*entry)
        if found is None:
            raise SourceError("reading_thing_not_in_capture", 404)
        return found

    # ---- links ---------------------------------------------------------------------------

    def compatible(self, found: Found, rel, index) -> list[LinkSource]:
        r = self.r
        return [s for s in self.by_relationship.get(rel.id, [])
                if s.roles[index].kind == "entity" and s.roles[index].root == found.root
                and any(r.is_a(c, s.roles[index].concept) for c in found.concepts)]

    def played_by(self, found: Found, src: LinkSource, index):
        """The rows of `src` in which the thing plays role `index`, and the part
        of them that are the thing's own rows."""
        where, params = match(src.roles[index].columns, found.values)
        base = f"{where} AND ({src.where})"
        params = params + src.params
        keys, columns = found.keys(src.table), self.row_key(src.table)
        mine = any_of(columns, keys) if keys and columns else None
        return base, params, mine

    def link_counts(self, found: Found, sources, index) -> dict:
        outgoing, incoming = [], []
        for src in sources:
            base, params, mine = self.played_by(found, src, index)
            group = ",".join(map(quote, src.group))
            sql = f"SELECT count(*) FROM (SELECT 1 FROM {quote(src.table)} WHERE {{}} GROUP BY {group})"
            if mine:
                outgoing.append(self.count(sql.format(f"{base} AND {mine[0]}"), params + mine[1]))
                incoming.append(self.count(sql.format(f"{base} AND NOT {mine[0]}"), params + mine[1]))
            else:
                outgoing.append({"status": "exact", "value": 0, "reason": None})
                incoming.append(self.count(sql.format(base), params))
        out, inc = self.add_counts(outgoing), self.add_counts(incoming)
        total = self.add_counts([out, inc])
        return {"total": total, "outgoing": out, "incoming": inc}

    def roles_played(self, found: Found) -> list[dict]:
        r, out = self.r, []
        for rid in self.by_relationship:
            rel = r.relationship_by_id(rid)
            for index, role in enumerate(rel.roles):
                sources = self.compatible(found, rel, index)
                if not sources:
                    continue
                counts = self.link_counts(found, sources, index)
                out.append({"relationship": rid, "role": index, "role_name": role["name"], "role_concept": role["concept"],
                            "facet": index == 0 and rel.functional and len(rel.roles) == 2, **counts})
        return out

    def link(self, src: LinkSource, values: dict, keys, recorded_times) -> dict:
        roles, founds = [], {}
        for role in src.roles:
            v = tuple(values[c] for c in role.columns)
            if role.kind == "value":
                roles.append({"role": role.index, "name": role.name, "concept": role.concept, "value": cell(v[0])})
            else:
                roles.append({"role": role.index, "name": role.name, "concept": role.concept,
                              "value": self.ref(role.concept, v)})
                founds[role.index] = self.find(role.root, v)[0]
        recorded_on = next((i for i, f in founds.items() if f and any((src.table, k) in f.backings for k in keys)), None)
        rel = src.relationship
        identity = [tuple(values[c] for c in role.columns) for role in src.roles]
        return {"id": self.link_id(src, identity[:-1] if rel.functional else identity), "relationship": rel.id,
                "roles": roles, "recorded_on": recorded_on, "recorded_times": recorded_times,
                "facet": recorded_on == 0 and rel.functional and len(src.roles) == 2,
                "backings": [self.backing(src.table, k, src.read) for k in keys], "columns": sorted(src.read)}

    def link_keys(self, src, where, params, values) -> list[tuple]:
        columns = self.row_key(src.table)
        if not columns:
            return []
        exact, exact_params = match(src.group, values)
        return [tuple(r) for r in self.execute(
            f"SELECT {','.join(map(quote, columns))} FROM {quote(src.table)} WHERE {where} AND {exact} "
            f"ORDER BY {','.join(map(quote, columns))} LIMIT {MAX_BACKINGS}", params + exact_params)]

    def links_of(self, tid, rid, role, limit, offset) -> dict:
        found = self.resolve_thing(tid)
        rel = self.r.relationship_by_id(rid)
        if rel is None:
            raise SourceError("reading_relationship_not_found", 404)
        if type(role) is not int or not 0 <= role < len(rel.roles):
            raise SourceError("invalid_parameter", detail="role")
        if not any(self.r.is_a(c, rel.roles[role]["concept"]) for c in found.concepts):
            raise SourceError("reading_role_not_played", 422)
        sources = self.compatible(found, rel, role)
        counts = self.link_counts(found, sources, role)
        links, skip, more = [], offset, False
        for n, src in enumerate(sources):
            base, params, _ = self.played_by(found, src, role)
            group = ",".join(map(quote, src.group))
            per = self.count(f"SELECT count(*) FROM (SELECT 1 FROM {quote(src.table)} WHERE {base} GROUP BY {group})", params)
            if per["status"] == "exact" and skip >= per["value"]:
                skip -= per["value"]
                continue
            want = limit - len(links)
            rows = self.execute(f"SELECT {group}, count(*) FROM {quote(src.table)} WHERE {base} GROUP BY {group} "
                                f"ORDER BY {group} LIMIT ? OFFSET ?", params + [want + 1, skip])
            skip = 0
            for row in rows[:want]:
                values = dict(zip(src.group, row[:-1]))
                keys = self.link_keys(src, base, params, tuple(row[:-1]))
                link = self.link(src, values, keys, row[-1])
                link["direction"] = "outgoing" if link["recorded_on"] == role else "incoming"
                links.append(link)
            if len(rows) > want or (len(links) >= limit and n + 1 < len(sources)):
                more = True
            if len(links) >= limit or per["status"] != "exact":
                more = more or n + 1 < len(sources)
                break
        return {"thing": self.ref(self.concept_of(found), found.values), "relationship": rid, "role": role,
                "role_name": rel.roles[role]["name"], "links": links, "count": counts["total"],
                "outgoing": counts["outgoing"], "incoming": counts["incoming"], "offset": offset,
                "returned": len(links), "has_more": more, "next_offset": offset + len(links) if more else None}

    # ---- things windows, catalogue ---------------------------------------------------------

    def concept_sources(self, concept) -> dict[str, list[ObjectSource]]:
        r, groups = self.r, {}
        for src in self.objects:
            if r.is_a(src.concept, concept):
                groups.setdefault(src.root, []).append(src)
        return dict(sorted(groups.items()))

    def identity_states(self, sources) -> list[dict]:
        out = []
        for src in sources:
            state = self.key_state(src)
            out.append({"concept": src.concept, "table": src.table, "key_kind": src.key_kind,
                        "key_columns": src.key_columns, "status": state["status"], "reason": state["reason"]})
        return out

    def union(self, sources) -> tuple[str, list]:
        parts, params = [], []
        for src in sources:
            if not self.verified(src):
                continue
            parts.append(f"SELECT {','.join(map(quote, src.columns))} FROM {quote(src.table)} WHERE {src.where}")
            params += src.params
        return " UNION ".join(parts), params

    def concept_count(self, concept) -> dict:
        counts = []
        for root, sources in self.concept_sources(concept).items():
            sql, params = self.union(sources)
            counts.append(self.count(f"SELECT count(*) FROM ({sql})", params) if sql
                          else {"status": "exact", "value": 0, "reason": None})
        return self.add_counts(counts) if counts else {"status": "exact", "value": 0, "reason": None}

    def entity(self, concept):
        c = self.r.concepts.get(concept)
        if c is None or c.builtin:
            raise SourceError("reading_concept_not_found", 404)
        if c.type != "EntityType":
            raise SourceError("reading_concept_not_an_entity", 422)
        return c

    def things_window(self, concept, identifier, limit, offset) -> dict:
        self.entity(concept)
        groups = self.concept_sources(concept)
        sources = [s for g in groups.values() for s in g]
        found_things, more, total = [], False, None
        if identifier is not None:
            values = parse_identifier(identifier)
            for root in groups:
                if len(self.r.flat_paths(root)) != len(values):
                    continue
                found, _ = self.find(root, values)
                if found and any(self.r.is_a(c, concept) for c in found.concepts):
                    found_things.append(self.thing(found))
            total = {"status": "exact", "value": len(found_things), "reason": None}
        else:
            counts = {root: None for root in groups}
            skip = offset
            for n, (root, group) in enumerate(groups.items()):
                sql, params = self.union(group)
                if not sql:
                    continue
                if len(groups) > 1:
                    counts[root] = self.count(f"SELECT count(*) FROM ({sql})", params)
                    if counts[root]["status"] != "exact":
                        raise SourceError("reading_window_budget_exceeded", 422)
                    if skip >= counts[root]["value"]:
                        skip -= counts[root]["value"]
                        continue
                want = limit - len(found_things)
                order = ",".join(str(i + 1) for i in range(len(group[0].columns)))
                rows = self.execute(f"{sql} ORDER BY {order} LIMIT ? OFFSET ?", params + [want + 1, skip])
                skip = 0
                for row in rows[:want]:
                    found, _ = self.find(root, tuple(row))
                    if found:
                        found_things.append(self.thing(found))
                if len(rows) > want:
                    more = True
                if len(found_things) >= limit:
                    more = more or any(self.union(g)[0] for g in list(groups.values())[n + 1:])
                    break
            total = self.concept_count(concept)
        return {"concept": concept, "things": found_things, "identity": self.identity_states(sources),
                "incomplete": any(not self.verified(s) for s in sources), "count": total,
                "ordering": "identifier", "offset": offset, "returned": len(found_things),
                "has_more": more, "next_offset": offset + len(found_things) if more else None}

    def catalogue(self, limit, offset) -> dict:
        r, items = self.r, []
        for name, c in r.concepts.items():
            if c.builtin:
                continue
            items.append(("concept", name))
        for name, c in r.concepts.items():
            for rel in c.relationships.values():
                items.append(("relationship", rel.id))
        out = []
        for kind, name in items[offset:offset + limit]:
            out.append(self.concept_entry(name) if kind == "concept" else self.relationship_entry(name))
        more = offset + limit < len(items)
        return {"items": out, "total": len(items), "offset": offset, "returned": len(out),
                "has_more": more, "next_offset": offset + limit if more else None}

    def concept_entry(self, name) -> dict:
        r = self.r
        c = r.concepts[name]
        entry = {"kind": "concept", "concept": name, "type": c.type, "extends": c.extends,
                 "subtypes": sorted(d for d in r.concepts if name in r.concepts[d].extends),
                 "description": c.description, "iri": c.iri, "ki": c.ki, "requires": c.requires,
                 "identifier": None, "identity": [], "count": None, "evaluation": "not_applicable"}
        if c.type != "EntityType":
            return entry
        root = r.root(name)
        if root:
            own = [s for s in self.objects if s.concept == name]
            entry["identifier"] = {"root": root, "relationships": r.concepts[root].identify_by,
                                   "paths": r.flat_paths(root),
                                   "sources": [{"table": s.table, "columns": s.columns, "key_kind": s.key_kind} for s in own]}
        sources = [s for g in self.concept_sources(name).values() for s in g]
        entry["identity"] = self.identity_states(sources)
        if sources:
            entry["evaluation"] = "evaluated"
            entry["count"] = self.concept_count(name)
        else:
            entry["evaluation"] = "not_mapped"
        return entry

    def relationship_entry(self, rid) -> dict:
        rel = self.r.relationship_by_id(rid)
        mapped = self.by_relationship.get(rid, [])
        evaluation = "definition_only" if rel.derived_by is not None else "evaluated" if mapped else "not_mapped"
        entry = {"kind": "relationship", "id": rid, "roles": rel.roles, "multiplicity": rel.multiplicity,
                 "link_identity": rel.link_identity, "verbalizations": rel.verbalizations,
                 "description": rel.description, "iri": rel.iri, "evaluation": evaluation,
                 "definition": rel.derived_by if evaluation == "definition_only" else None,
                 # A relationship is declared once, often between broad concepts. Each source says which it joins here, and how many times.
                 "sources": [{"table": s.table, "columns": s.read, "roles": [{"concept": role.concept, "columns": role.columns} for role in s.roles], "count": self.count(
                     f"SELECT count(*) FROM (SELECT 1 FROM {quote(s.table)} WHERE {s.where} GROUP BY {','.join(map(quote, s.group))})",
                     s.params)} for s in mapped], "count": None, "unresolved": None}
        if mapped:
            entry["count"] = self.add_counts(source["count"] for source in entry["sources"])
            entry["unresolved"] = self.add_counts(self.unresolved_count(s) for s in mapped)
        return entry

    def unresolved_count(self, src: LinkSource) -> dict:
        """Links of `src` with an entity role no thing of its concept resolves,
        in one query: each role's identity looked up among the object sources
        of its concept and subtypes, typed and byte-exact."""
        r, missing, params = self.r, [], []
        for role in src.roles:
            if role.kind != "entity":
                continue
            targets = [o for o in self.objects if r.is_a(o.concept, role.concept)]
            if any(not self.verified(o) for o in targets):
                return {"status": "unavailable", "value": None, "reason": UNVERIFIED}
            exists = []
            for o in targets:
                same = " AND ".join(f"{quote(c)} COLLATE BINARY = l.{quote(rc)} AND typeof({quote(c)}) = typeof(l.{quote(rc)})"
                                    for c, rc in zip(o.columns, role.columns))
                exists.append(f"EXISTS (SELECT 1 FROM {quote(o.table)} WHERE {same} AND ({o.where}))")
                params += o.params
            missing.append("NOT (" + (" OR ".join(exists) or "0") + ")")
        if not missing:
            return {"status": "exact", "value": 0, "reason": None}
        group = ",".join(f"l.{quote(c)}" for c in src.group)
        return self.count(f"SELECT count(*) FROM (SELECT 1 FROM {quote(src.table)} AS l WHERE ({src.where}) "
                          f"AND ({' OR '.join(missing)}) GROUP BY {group})", src.params + params)

    # ---- text selection, the bridge from Source ------------------------------------------------

    def selection(self, tid) -> dict:
        r = self.r
        found = self.resolve_thing(tid)
        owner, spec = None, None
        for concept in r.most_specific(found.concepts):
            owner, spec = r.annotation(concept, "ki:text_selector")
            if spec:
                break
        if not spec:
            raise SourceError("reading_thing_has_no_text_selector", 422)

        def facet(name):
            rel = r.relationship(owner, name)
            return next(((src, row) for src, row in self.facet_rows(found, only=rel.id)), (None, None))

        out = {"thing": self.ref(self.concept_of(found), found.values), "unit": spec["unit"],
               "status": "unavailable", "reason": None, "field": None, "text": None,
               "start": None, "end": None, "code_points": None, "utf16": None}
        start_src, start = facet(spec["start"])
        end_src, end = facet(spec["end"])
        out["start"] = cell(start[0]) if start else None
        out["end"] = cell(end[0]) if end else None
        field_src, field_row = facet(spec["field"])
        if field_src is None:
            out["reason"] = "field_unresolved"
            return out
        out["field"] = self.facet_value(field_src, field_row)
        field_found, _ = self.find(field_src.roles[1].root, field_row)
        if out["field"]["resolution"] != "resolved" or field_found is None:
            out["reason"] = "field_unresolved"
            return out
        field_concept = field_src.roles[1].concept
        text_rel = r.relationship(field_concept, spec["text"].split(".", 1)[-1])
        text = next(((src, row) for src, row in self.facet_rows(field_found, only=text_rel.id)), (None, None))
        if text[0] is None or type(text[1][0]) is not str:
            out["reason"] = "value_unavailable"
            return out
        src, row = text
        value = row[0]
        # Where the text is read from: the browser reads it from Source.
        keys = field_found.keys(src.table)
        out["text"] = {"relationship": text_rel.id, "backing": self.backing(src.table, keys[0], src.read) if keys else None,
                       "column": src.roles[1].columns[0]}
        if len(value.encode("utf-8")) > MAX_CELL_BYTES:
            out["reason"] = "value_unavailable"
            return out
        if start is None or end is None or type(start[0]) is not int or type(end[0]) is not int:
            out["reason"] = "out_of_range"
            return out
        s, e, length = start[0], end[0], len(value)
        if s > e:
            out["reason"] = "start_after_end"
            return out
        if not 0 <= s <= e <= length:
            out["reason"] = "out_of_range"
            return out
        utf16 = lambda n: len(value[:n].encode("utf-16-le")) // 2
        out.update(status="available", code_points={"start": s, "end": e, "length": length},
                   utf16={"start": utf16(s), "end": utf16(e), "length": utf16(length)})
        return out

    def backed(self, handle) -> dict:
        """Everything one Source row backs under this reading (§3 `/backed`)."""
        reader = self.reader
        entry = reader.records.get(handle)
        if entry is None:
            raise SourceError("source_record_not_found_in_generation", 404)
        table, values, _ = entry
        pk = reader.pk(self.db, table)
        where, params = match(pk, values)
        things, links = {}, []
        for src in self.objects:
            if src.table != table or not self.verified(src):
                continue
            for row in self.execute(f"SELECT {','.join(map(quote, src.columns))} FROM {quote(table)} "
                                    f"WHERE {where} AND ({src.where})", params + src.params):
                ref = self.ref(src.concept, tuple(row))
                entry = things.setdefault(ref["id"] or repr(row), {"thing": ref, "columns": set()})
                entry["columns"].update(src.read)
        for src in self.links:
            if src.table != table:
                continue
            group = ",".join(map(quote, src.group))
            for row in self.execute(f"SELECT {group} FROM {quote(table)} WHERE {where} AND ({src.where})",
                                    params + src.params):
                exact, exact_params = match(src.group, tuple(row))
                times = self.execute(f"SELECT count(*) FROM {quote(table)} WHERE ({src.where}) AND {exact}",
                                     src.params + exact_params)[0][0]
                links.append(self.link(src, dict(zip(src.group, row)), [tuple(values)], times))
        return {"record_id": handle, "table": table,
                "things": [{"thing": e["thing"], "columns": sorted(e["columns"])} for e in things.values()],
                "links": links}


def parse_identifier(raw) -> tuple:
    """Typed identifier values, as Source's `mode=primary_key` takes a key:
    `[{"storage_class": "integer" | "text", "exact": "..."}]`, in identifier order."""
    if type(raw) is not list or not raw:
        raise SourceError("invalid_identifier")
    values = []
    for component in raw:
        if (type(component) is not dict or set(component) - {"path", "storage_class", "exact"}
                or not {"storage_class", "exact"} <= set(component) or type(component["exact"]) is not str
                or len(component["exact"].encode("utf-8")) > 1024):
            raise SourceError("invalid_identifier")
        kind, value = component["storage_class"], component["exact"]
        if kind == "integer":
            try:
                number = int(value)
            except ValueError as failure:
                raise SourceError("invalid_identifier") from failure
            if str(number) != value or not -(2**63) <= number < 2**63:
                raise SourceError("invalid_identifier")
            values.append(number)
        elif kind == "text":
            values.append(value)
        else:
            raise SourceError("unsupported_identifier_type", 422)
    return tuple(values)


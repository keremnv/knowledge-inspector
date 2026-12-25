"""What Ossie documents say, with no database (docs/OSSIE_DOCUMENTS.md).

Everything here is above the boundary between kinds and what is recorded of
them: it is read from files, whole, once, and nothing in it was checked against
data. `adapters/reading` is the other side, and stays strict: it evaluates a
mapping over a capture, so it must refuse what it cannot evaluate. This module
refuses as little as it can. What it cannot read it says, and shows the rest.

A *set* is what belongs together because the documents say so: an ontology,
the mappings that name it, and the semantic models those name. A model that no
mapping names is a set of its own. Nothing is put together for having a similar
name, and nothing is made up: a concept only a mapping names is marked so.
"""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field
from pathlib import Path

from adapters.reading.reading import (BUILTIN_ENTITY_TYPES, BUILTIN_VALUE_TYPES, SUFFIXES, ReadingLoadError, as_read, canonical,
                                      load_document, origin)

ONTOLOGY, MAPPING, MODEL = "ontology", "mapping", "semantic model"
MAX_FILES = 200
MAX_PROBLEMS = 200

# `DATASET.FIELD` in an expression, either part quoted or not; not a function (`f.x(`), and not inside a string.
NAME = r'(?:"(?:[^"]|"")+"|[A-Za-z_][\w$]*)'
REFERENCE = re.compile(rf"'(?:[^']|'')*'|({NAME}(?:\.{NAME})+)(?![\w$]|\s*\()")
PLAIN_NAME = re.compile(rf"\s*({NAME})\s*")


def text(value) -> str | None:
    return value.strip() if isinstance(value, str) and value.strip() else None


def dicts(value) -> list[dict]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def texts(value) -> list[str]:
    return [item for item in value if isinstance(item, str)] if isinstance(value, list) else []


def unquoted(name: str) -> str:
    return name[1:-1].replace('""', '"') if name.startswith('"') else name


def references(expression: str) -> list[tuple[str, str]]:
    """Every (dataset, field) an expression names, each once. Of `a.b.c`, the last two parts."""
    found = []
    for match in REFERENCE.finditer(expression):
        if match.group(1):
            parts = [unquoted(part) for part in re.findall(NAME, match.group(1))]
            found.append((parts[-2], parts[-1]))
    return list(dict.fromkeys(found))


def notes(value) -> dict | None:
    """`ai_context`: words meant for agents, which people can read too."""
    if text(value):
        return {"instructions": text(value), "synonyms": [], "examples": []}
    if not isinstance(value, dict):
        return None
    said = {"instructions": text(value.get("instructions")), "synonyms": texts(value.get("synonyms")), "examples": texts(value.get("examples"))}
    return said if any(said.values()) else None


# ---- Files ------------------------------------------------------------------------


@dataclass
class Document:
    file: str
    kind: str
    body: dict
    path: Path | None = None
    name: str = ""
    # Written inside another document: what it refers to is there, whatever else has the same name.
    inside: int | None = None

    def __post_init__(self):
        self.name = text(self.body.get("name")) or Path(self.file).name.split(".")[0]


def kind_of(body: dict) -> str | None:
    """By what it holds, as the specification says, and never by its file's name."""
    if isinstance(body.get("concept_mappings"), list):
        return MAPPING
    if isinstance(body.get("concepts", body.get("ontology")), list):
        return ONTOLOGY
    if isinstance(body.get("datasets"), list) or isinstance(body.get("semantic_model"), (list, dict)):
        return MODEL
    return None


def split(path: Path, body: dict) -> list[Document]:
    """The documents in one file: one, but for two older shapes that are still read."""
    kind = kind_of(body)
    if kind == MODEL and "datasets" not in body:
        # Before 0.3: a list of models under one key.
        held = body["semantic_model"]
        return [Document(path.name, MODEL, {"version": body.get("version"), **model}, path) for model in (dicts(held) if isinstance(held, list) else [held])]
    if kind == ONTOLOGY:
        body = as_read(body)
        out = [Document(path.name, ONTOLOGY, body, path)]
        held = []
        # Deprecated: a mapping inside the ontology, with its model inside it.
        for number, inside in enumerate(dicts(body.get("ontology_mappings"))):
            model = inside.get("semantic_model") if isinstance(inside.get("semantic_model"), dict) else {}
            of = Document(path.name, MODEL, model, path) if model else None
            held.append(Document(path.name, MAPPING, {"name": inside.get("name") or f"mapping {number + 1}", "concept_mappings": inside.get("concept_mappings") or [],
                                                      "ontology_ref": {"name": out[0].name}, "semantic_model_ref": {"name": of.name if of else None}}, path))
            held += [of] if of else []
        for document in [*out, *held] if held else []:
            document.inside = id(out[0])
        return [*out, *held]
    return [Document(path.name, kind, body, path)] if kind else []


@dataclass
class Gathered:
    documents: list[Document] = field(default_factory=list)
    problems: list[dict] = field(default_factory=list)


def is_documents(path: Path) -> bool:
    """Whether what was given to open is Ossie's and not a database."""
    if path.is_dir():
        return any(found.is_file() and found.suffix in SUFFIXES for found in path.iterdir())
    return path.is_file() and path.suffix in SUFFIXES


def gather(paths: list[Path]) -> Gathered:
    """Every document in the files and directories given, and in the files a mapping names beside itself."""
    out, seen = Gathered(), set()

    def take(path: Path, asked: bool):
        path = path.resolve()
        if path in seen:
            return
        seen.add(path)
        try:
            body = load_document(path)
        except (ReadingLoadError, OSError, UnicodeDecodeError) as failure:
            out.problems.append({"code": getattr(failure, "code", "file_unreadable"), "at": path.name, "detail": getattr(failure, "detail", None) or str(failure)})
            return
        found = split(path, body)
        if not found and asked:
            out.problems.append({"code": "not_an_ossie_document", "at": path.name, "detail": "it holds no concepts, no concept_mappings and no datasets"})
        out.documents.extend(found)
        for document in found:
            for key in ("ontology_ref", "semantic_model_ref"):
                ref = document.body.get(key) if document.kind == MAPPING else None
                # Only a file beside it, as a mapping is read with a database.
                beside = address(document, key) if isinstance(ref, dict) else None
                if beside and beside.is_relative_to(path.parent) and beside.suffix in SUFFIXES and beside.is_file():
                    take(beside, False)

    for path in paths:
        if path.is_dir():
            files = sorted(found for found in path.iterdir() if found.is_file() and found.suffix in SUFFIXES)
            if len(files) > MAX_FILES:
                out.problems.append({"code": "too_many_files", "at": path.name, "detail": f"the first {MAX_FILES} of {len(files)} were read"})
            for file in files[:MAX_FILES]:
                take(file, False)
        else:
            take(path, True)
    return out


# ---- One set ----------------------------------------------------------------------


class Ontology:
    """A set's ontology as declared: enough to say what a mapping's names refer to."""

    def __init__(self, body: dict | None):
        self.entries: dict[str, dict] = {}
        self.relationships: dict[str, dict[str, dict]] = {}
        for entry in dicts((body or {}).get("ontology")):
            name = text(entry.get("concept"))
            if name and name not in self.entries:
                self.entries[name] = entry
                self.relationships[name] = {}
                for rel in dicts(entry.get("relationships")):
                    if text(rel.get("name")):
                        self.relationships[name].setdefault(text(rel["name"]), rel)

    def type_of(self, name: str) -> str | None:
        if name in BUILTIN_VALUE_TYPES:
            return "ValueType"
        if name in BUILTIN_ENTITY_TYPES:
            return "EntityType"
        entry = self.entries.get(name)
        return None if entry is None else "ValueType" if entry.get("type") == "ValueType" else "EntityType"

    def lineage(self, name: str) -> list[str]:
        """This concept, then its broader ones, nearest first, each once."""
        out, queue = [], [name]
        while queue:
            one = queue.pop(0)
            if one not in out and one in self.entries:
                out.append(one)
                queue += texts(self.entries[one].get("extends"))
        return out

    def find(self, concept: str, name: str) -> tuple[str, dict] | None:
        """The relationship a mapping names, and whose it is: its own, or a broader concept's."""
        if "." in name:
            owner, name = name.split(".", 1)
            if name in self.relationships.get(owner, {}):
                return owner, self.relationships[owner][name]
        return next(((one, self.relationships[one][name]) for one in self.lineage(concept) if name in self.relationships[one]), None)

    def identify_by(self, concept: str) -> list[str]:
        return next((texts(self.entries[one].get("identify_by")) for one in self.lineage(concept) if self.entries[one].get("identify_by")), [])

    def roles(self, owner: str, rel: dict) -> list[dict]:
        return [{"concept": owner, "name": None}, *({"concept": text(role.get("concept")) or "?", "name": text(role.get("name"))} for role in dicts(rel.get("roles")))]


class SetReader:
    def __init__(self, ontology: Document | None, mappings: list[Document], models: list[Document]):
        self.ontology, self.mappings, self.models = ontology, mappings, models
        self.o = Ontology(ontology.body if ontology else None)
        self.problems: list[dict] = []
        self.datasets: list[dict] = []
        self.joins: list[dict] = []
        self.metrics: list[dict] = []
        self.called: dict[tuple[str, str], str] = {}     # (model, dataset) -> its name in this set
        self.fields: dict[str, dict[str, str | None]] = {}  # dataset -> field -> source column
        self.objects: dict[str, list[dict]] = {}         # concept -> where its objects are read from
        self.links: dict[str, list[dict]] = {}           # relationship -> where its links are read from
        self.named: dict[str, str] = {}                  # concepts only a mapping names, and what they must be
        self.named_links: dict[str, list[dict]] = {}     # relationships only a mapping names, and their roles

    def say(self, code: str, at: str, detail: str | None = None):
        said = {"code": code, "at": at, "detail": detail}
        if said not in self.problems and len(self.problems) < MAX_PROBLEMS:
            self.problems.append(said)

    # -- the semantic models ----------------------------------------------------

    def expression(self, value) -> tuple[str | None, str | None]:
        """What is written, and in which dialect when it is not the portable one."""
        if isinstance(value, str):
            return text(value), None
        if isinstance(value, dict):
            if text(value.get("sql")):
                return text(value["sql"]), None
            # Before 0.3 the list was `dialects`.
            for one in dicts(value.get("nonportable_dialects") or value.get("dialects")):
                if text(one.get("expression")):
                    return text(one["expression"]), text(one.get("dialect"))
        return None, None

    def metric(self, entry: dict, model: Document, dataset: str | None) -> dict:
        written, dialect = self.expression(entry.get("expression"))
        known = [self.called[model.name, name] for name, _ in references(written or "") if (model.name, name) in self.called]
        return {"name": text(entry.get("name")) or "?", "display_name": text(entry.get("display_name")), "description": text(entry.get("description")), "expression": written, "dialect": dialect,
                "datatype": text(entry.get("datatype")), "notes": notes(entry.get("ai_context")), "dataset": dataset,
                "datasets": list(dict.fromkeys([dataset] if dataset else known))}

    def read_models(self):
        names = [text(d.get("name")) for m in self.models for d in dicts(m.body.get("datasets"))]
        for model in self.models:
            for entry in dicts(model.body.get("datasets")):
                name = text(entry.get("name"))
                if not name:
                    self.say("dataset_without_name", model.file)
                    continue
                # Two models may each have a dataset of one name. Then each says whose it is.
                self.called[model.name, name] = f"{model.name}.{name}" if names.count(name) > 1 else name
        for model in self.models:
            for entry in dicts(model.body.get("datasets")):
                if text(entry.get("name")):
                    self.dataset(model, entry)
            for entry in dicts(model.body.get("relationships")):
                self.join(model, entry)
            self.metrics += [self.metric(entry, model, None) for entry in dicts(model.body.get("metrics"))]

    def dataset(self, model: Document, entry: dict):
        name = self.called[model.name, text(entry["name"])]
        source, at = entry.get("source"), f"{model.file}: {name}"
        where, query = None, False
        if isinstance(source, str):
            where = text(source)
            query = bool(where and re.search(r"\s", where) and re.match(r"(?is)\s*\(?\s*(select|with)\b", where))
        elif isinstance(source, dict) and source.get("kind") == "table":
            where = ".".join(texts(source.get("identifier"))) or None
        if where is None:
            self.say("dataset_without_source", at)
        fields, columns = [], {}
        for one in dicts(entry.get("fields")):
            called = text(one.get("name"))
            if not called:
                self.say("field_without_name", at)
                continue
            written, dialect = self.expression(one.get("expression"))
            plain = PLAIN_NAME.fullmatch(written or "")
            column = unquoted(plain.group(1)) if plain else None
            columns[called] = column
            dimension, more = one.get("dimension"), one.get("extended_metadata")
            fields.append({"name": called, "display_name": text(one.get("display_name")), "label": text(one.get("label")), "description": text(one.get("description")),
                           "expression": written, "dialect": dialect, "column": column, "datatype": text(one.get("datatype")), "notes": notes(one.get("ai_context")),
                           "is_time": isinstance(dimension, dict) and dimension.get("is_time") is True, "hidden": isinstance(more, dict) and more.get("hidden") is True})
        self.fields[name] = columns
        for key in [texts(entry.get("primary_key")), *map(texts, entry.get("unique_keys") or [])]:
            for one in key:
                if one not in columns:
                    self.say("key_names_no_field", at, one)
        self.datasets.append({"name": name, "model": model.name, "source": where, "query": query, "description": text(entry.get("description")), "notes": notes(entry.get("ai_context")),
                              "primary_key": texts(entry.get("primary_key")), "unique_keys": [texts(key) for key in entry.get("unique_keys") or [] if texts(key)],
                              "fields": fields, "metrics": [self.metric(one, model, name) for one in dicts(entry.get("metrics"))]})

    def join(self, model: Document, entry: dict):
        ends = [text(entry.get(key)) for key in ("from", "to")]
        name = text(entry.get("name")) or " to ".join(str(end) for end in ends)
        found = [self.called.get((model.name, end)) for end in ends if end]
        if len(found) != 2 or None in found:
            self.say("join_names_no_dataset", f"{model.file}: {name}", ", ".join(str(end) for end in ends if (model.name, end) not in self.called))
            return
        self.joins.append({"name": name, "from": found[0], "to": found[1], "from_columns": texts(entry.get("from_columns")), "to_columns": texts(entry.get("to_columns")),
                           "cardinality": text(entry.get("cardinality")) or "ManyToOne", "stated": bool(text(entry.get("cardinality"))), "notes": notes(entry.get("ai_context"))})

    # -- the mappings -----------------------------------------------------------

    def read_mappings(self):
        for mapping in self.mappings:
            ref = mapping.body.get("semantic_model_ref")
            model = text(ref.get("name")) if isinstance(ref, dict) else None
            for number, entry in enumerate(dicts(mapping.body.get("concept_mappings"))):
                concept, at = text(entry.get("concept")), f"{mapping.file}: concept_mappings[{number}]"
                if not concept:
                    self.say("mapping_without_concept", at)
                    continue
                at = f"{mapping.file}: {concept}"
                self.name(concept, "EntityType", at)
                for one in dicts(entry.get("object_mappings")):
                    self.object_mapping(concept, one, model, at)
                for one in dicts(entry.get("link_mappings")):
                    self.link_mapping(concept, one, [], model, at)

    def name(self, concept: str, kind: str, at: str):
        """A mapping's word for a concept. Without the ontology, it is all that is known of it."""
        if self.o.type_of(concept) is None:
            if self.ontology is not None:
                self.say("mapping_names_no_concept", at, concept)
            if self.named.get(concept) != "EntityType":
                self.named[concept] = kind

    def read(self, expression: str, model: str | None, at: str) -> list[tuple[str, str]]:
        """The (dataset, field) pairs an expression reads, by their names in this set."""
        out = []
        for dataset, name in references(expression):
            known = self.called.get((model, dataset)) if model else None
            if known is None:
                known = next((called for (_, given), called in self.called.items() if given == dataset), None)
            if known is None:
                if self.models:
                    self.say("mapping_names_no_dataset", at, dataset)
                known = dataset
            elif name not in self.fields[known]:
                self.say("mapping_names_no_field", at, f"{dataset}.{name}")
            out.append((known, name))
        if not out:
            self.say("expression_names_no_field", at, expression)
        return out

    def leaves(self, om: dict, concept: str, model: str | None, at: str) -> tuple[list[tuple[str, str]], list[str], list[tuple[str, list, list]]]:
        """What an object mapping reads: the fields, the expressions, and which identifying relationship each part is for."""
        written = text(om.get("expression"))
        if written:
            fields = self.read(written, model, at)
            by = self.o.identify_by(concept)
            return fields, [written], [(by[0], fields, [written])] if len(by) == 1 else []
        fields, expressions, parts = [], [], []
        for ref in dicts(om.get("referent_mappings")):
            name = text(ref.get("relationship"))
            if not name:
                self.say("referent_without_relationship", at)
                continue
            found = self.o.find(concept, name)
            target = self.o.roles(*found)[-1]["concept"] if found else "?"
            if found is None and self.ontology is not None:
                self.say("mapping_names_no_relationship", at, f"{concept}.{name.split('.')[-1]}")
            inner, words, _ = self.leaves(ref, target, model, at)
            fields += inner
            expressions += words
            parts.append((name, inner, words))
        return fields, expressions, parts

    def source(self, fields: list[tuple[str, str]], roles: list[dict], expressions: list[str]) -> list[dict]:
        """One entry for each dataset read. Nearly always there is one."""
        tables = list(dict.fromkeys(dataset for dataset, _ in fields))
        of = lambda table, read: list(dict.fromkeys(name for dataset, name in read if dataset == table))
        return [{"table": table, "columns": of(table, fields), "roles": [{"concept": role["concept"], "columns": of(table, role["read"])} for role in roles],
                 "count": None, "expressions": list(dict.fromkeys(expressions))} for table in tables]

    def object_mapping(self, concept: str, om: dict, model: str | None, at: str):
        fields, expressions, parts = self.leaves(om, concept, model, at)
        for table in dict.fromkeys(dataset for dataset, _ in fields):
            self.objects.setdefault(concept, []).append({"table": table, "columns": list(dict.fromkeys(name for dataset, name in fields if dataset == table)),
                                                         "key_kind": "written", "expressions": list(dict.fromkeys(expressions))})
        # What identifies an object is said of it too, from the same row.
        for name, read, words in parts:
            found = self.o.find(concept, name)
            if found:
                roles = [{"concept": concept, "read": fields}, {"concept": self.o.roles(*found)[-1]["concept"], "read": read}]
                self.add_link(f"{found[0]}.{found[1]['name']}", self.source([*fields, *read], roles, words))

    def add_link(self, rid: str, sources: list[dict]):
        known = self.links.setdefault(rid, [])
        known += [source for source in sources if source not in known]

    def link_mapping(self, concept: str, node: dict, path: list[dict], model: str | None, at: str):
        om = node.get("object_mapping") if isinstance(node.get("object_mapping"), dict) else {}
        name = text(node.get("relationship"))
        found = self.o.find(concept, name) if name else None
        declared = self.o.roles(*found) if found else []
        # Which concept stands here: said, or the one whose mapping it is, or what the relationship declares.
        here = text(om.get("concept")) or (concept if not path else declared[len(path)]["concept"] if len(declared) > len(path) else None)
        if here is None:
            self.say("link_mapping_without_concept", at, name)
            return
        self.name(here, "EntityType" if om.get("referent_mappings") or not path else "ValueType", at)
        fields, expressions, _ = self.leaves(om, here, model, at)
        path = [*path, {"concept": here, "read": fields, "expressions": expressions}]
        if name:
            if found is None and self.ontology is not None:
                self.say("mapping_names_no_relationship", at, f"{concept}.{name.split('.')[-1]}")
            elif found and len(declared) != len(path):
                self.say("mapping_role_count", at, f"{found[0]}.{found[1]['name']} joins {len(declared)}; {len(path)} are mapped")
            rid = f"{found[0]}.{found[1]['name']}" if found else f"{concept}.{name.split('.')[-1]}"
            if found is None:
                self.named_links.setdefault(rid, [{"concept": role["concept"], "name": None} for role in path])
            self.add_link(rid, self.source([pair for role in path for pair in role["read"]], path, [word for role in path for word in role["expressions"]]))
        for child in dicts(node.get("children")):
            self.link_mapping(concept, child, path, model, at)

    # -- what is served ---------------------------------------------------------

    def concept(self, name: str, entry: dict | None) -> dict:
        kind = self.o.type_of(name) if entry is not None else self.named[name]
        extends = texts((entry or {}).get("extends"))
        for broader in extends:
            if self.o.type_of(broader) is None:
                self.say("extends_no_concept", f"{self.ontology.file}: {name}", broader)
        entry = entry or {}
        rule = texts(entry.get("derived_by"))
        annotations = entry.get("annotations") if isinstance(entry.get("annotations"), dict) else {}
        own = self.objects.get(name, [])
        return {"kind": "concept", "concept": name, "type": kind, "extends": [one for one in extends if self.o.type_of(one)],
                "subtypes": sorted(one for one, other in self.o.entries.items() if name in texts(other.get("extends"))),
                "description": text(entry.get("description")), "iri": text(entry.get("iri")), "ki": {key: value for key, value in annotations.items() if key.startswith("ki:")},
                "requires": texts(entry.get("requires")), "derived_by": rule, "identify_by": self.o.identify_by(name) if self.o.type_of(name) else [], "named_only": not entry,
                "identifier": {"root": name, "relationships": [], "paths": [], "sources": own} if own else None, "identity": [], "count": None,
                "evaluation": "not_applicable" if kind == "ValueType" else "written" if self.is_mapped(name) or rule else "not_mapped"}

    def is_mapped(self, name: str) -> bool:
        """Its own objects are mapped, or those of a narrower concept, which are its objects too."""
        if name in self.objects:
            return True
        return any(name in self.o.lineage(one) for one in self.objects)

    def relationship(self, rid: str, roles: list[dict], rel: dict) -> dict:
        for role in roles[1:]:
            if rel and self.o.type_of(role["concept"]) is None:
                self.say("role_names_no_concept", f"{self.ontology.file}: {rid}", role["concept"])
        rule, sources = texts(rel.get("derived_by")), self.links.get(rid, [])
        return {"kind": "relationship", "id": rid, "roles": roles, "multiplicity": text(rel.get("multiplicity")), "link_identity": "tuple", "verbalizations": texts(rel.get("verbalizes")),
                "description": text(rel.get("description")), "iri": text(rel.get("iri")), "requires": texts(rel.get("requires")), "derived_by": rule,
                "evaluation": "written" if sources or rule else "not_mapped", "definition": None, "sources": sources, "count": None, "unresolved": None}

    def describe(self) -> dict:
        self.read_models()
        self.read_mappings()
        for document in [self.ontology, *self.mappings, *self.models]:
            version = document.body.get("version") if document else None
            if version is not None and not str(version).startswith("0.3"):
                self.say("another_ossie_version", document.file, f"{version}; it was read as 0.3")
        concepts = [self.concept(name, entry) for name, entry in self.o.entries.items()] + [self.concept(name, None) for name in self.named]
        relationships = [self.relationship(f"{owner}.{name}", self.o.roles(owner, rel), rel) for owner, held in self.o.relationships.items() for name, rel in held.items()]
        relationships += [self.relationship(rid, roles, {}) for rid, roles in self.named_links.items()]
        first = self.ontology or (self.mappings or self.models)[0]
        body = first.body
        annotations = body.get("annotations") if isinstance(body.get("annotations"), dict) else {}
        documents = [document for document in [self.ontology, *self.mappings, *self.models] if document]
        return {"name": first.name, "description": text(body.get("description")), "origin": origin(annotations.get("ki:origin")),
                "ossie_version": str(body["version"]) if body.get("version") is not None else None,
                "digest": self.digest(), "files": [{"file": document.file, "kind": document.kind, "name": document.name} for document in documents], "missing": self.missing(),
                "concepts": concepts, "relationships": relationships, "datasets": self.datasets, "joins": self.joins, "metrics": self.metrics,
                "requires": texts(body.get("requires")) if self.ontology else [], "notes": notes(body.get("ai_context")), "problems": self.problems}

    def digest(self) -> str:
        """The same as a reading's of the same documents (`adapters/reading`), which is how the two are known to be one."""
        mapping = (self.mappings or [None])[0]
        # A reading takes the model from the address its mapping gives, and otherwise the database's own tables.
        there = address(mapping, "semantic_model_ref") if mapping else None
        model = next((model for model in self.models if not mapping or model.path == there), None)
        bodies = [document.body if document else None for document in (self.ontology, mapping, model)]
        return hashlib.sha256(canonical([*bodies, *(document.body for document in self.mappings[1:])])).hexdigest()

    def missing(self) -> list[dict]:
        """What a mapping names that was not among the files."""
        out = []
        for mapping in self.mappings:
            for key, kind, there in (("ontology_ref", ONTOLOGY, [self.ontology] if self.ontology else []), ("semantic_model_ref", MODEL, self.models)):
                ref = mapping.body.get(key)
                name = text(ref.get("name")) if isinstance(ref, dict) else None
                if name and not referred(mapping, key, there):
                    out.append({"kind": kind, "name": name})
        return [one for i, one in enumerate(out) if one not in out[:i]]


def address(mapping: Document, key: str) -> Path | None:
    """The file beside the mapping that it names, when it names one."""
    ref = mapping.body.get(key)
    iri = text(ref.get("iri")) if isinstance(ref, dict) else None
    return (mapping.path.parent / iri).resolve() if iri and "://" not in iri and not iri.startswith("/") and mapping.path else None


def referred(mapping: Document, key: str, among: list[Document]) -> list[Document]:
    """What a mapping refers to: what is written in the same file, or the file it names, or what has the name it gives."""
    ref = mapping.body.get(key)
    if not isinstance(ref, dict):
        return []
    named = [document for document in among if document.name == text(ref.get("name"))]
    if mapping.inside is not None:
        return [document for document in named if document.inside == mapping.inside]
    there = address(mapping, key)
    return [document for document in among if there and document.path == there and document.inside is None] or [document for document in named if document.inside is None] or named


def sets(documents: list[Document]) -> list[dict]:
    of = lambda kind: [document for document in documents if document.kind == kind]
    mappings, models, out, used = of(MAPPING), of(MODEL), [], set()

    def add(ontology: Document | None, with_mappings: list[Document]):
        wanted = {id(model) for mapping in with_mappings for model in referred(mapping, "semantic_model_ref", models)}
        named = [model for model in models if id(model) in wanted]
        used.update(id(document) for document in [*with_mappings, *named])
        out.append(SetReader(ontology, with_mappings, named).describe())

    for ontology in of(ONTOLOGY):
        add(ontology, [mapping for mapping in mappings if any(one is ontology for one in referred(mapping, "ontology_ref", of(ONTOLOGY)))])
    for mapping in mappings:
        if id(mapping) not in used:
            add(None, [mapping])
    for model in models:
        if id(model) not in used:
            out.append(SetReader(None, [], [model]).describe())
    # Two sets of the very same documents are one.
    return [one for i, one in enumerate(out) if one["digest"] not in {other["digest"] for other in out[:i]}]


def read_documents(paths: list[Path]) -> dict:
    """What `/ossie/v1/documents` serves."""
    gathered = gather([Path(path) for path in paths])
    return {"sets": sets(gathered.documents), "problems": gathered.problems}

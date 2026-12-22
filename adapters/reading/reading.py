"""A reading: an Apache Ossie ontology and mapping, loaded and checked.

Reading contract v1 (docs/READING_CONTRACT.md) §1. A reading says what a
store's tables mean; it is given by the operator at startup, never over HTTP.
This module reads the documents and makes every check that does not need the
capture: references between concepts, relationships, roles and fields'
datasets; role types; the supported expression subset; identifiers; the KI
annotations. The checks that need the capture (tables, columns, declared keys)
are the evaluator's (`evaluator.py`).

JSON documents are always readable. YAML documents need PyYAML, which the
installed application does not depend on; without it a YAML reading is a
load error that says so.
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from pathlib import Path

from adapters.source.model import framed

# Ossie's built-in value types (spec 0.3): roles may name them undeclared.
BUILTIN_VALUE_TYPES = {"String", "Integer", "Decimal", "Float", "Double", "Boolean", "Date", "DateTime",
                       "Time", "Timestamp", "Duration", "Binary", "Number"}
# And its most general entity type: a role of it can be played by anything.
BUILTIN_ENTITY_TYPES = {"Any"}
ORIGIN_KINDS = {"producer", "reader", "extraction", "agent", "converted"}
FUNCTIONAL = {"ManyToOne", "OneToOne"}
MULTIPLICITIES = FUNCTIONAL | {"OneToMany", "ManyToMany"}
TEXT_UNITS = {"unicode_code_point"}
MAX_DOCUMENT_BYTES = 8 * 1024 * 1024
SUFFIXES = (".json", ".yaml", ".yml")

EXPRESSION = re.compile(r"^\s*([A-Za-z_]\w*)\.([A-Za-z_]\w*)\s*(?:WHERE\s*\((.*)\))?\s*$", re.S | re.I)
# Condition tokens: a field reference, a string literal, a number, an operator
# or a keyword. Anything else is outside the supported subset.
TOKEN = re.compile(r"\s*(?:(?P<field>[A-Za-z_]\w*\.[A-Za-z_]\w*)|(?P<string>'(?:''|[^'])*')"
                   r"|(?P<number>-?\d+(?:\.\d+)?)|(?P<op>==|<>|<=|>=|<|>)|(?P<word>[A-Za-z_]\w*))")
OPERATORS = {"==": "=", "<>": "<>", "<": "<", "<=": "<=", ">": ">", ">=": ">="}


class ReadingLoadError(Exception):
    """The documents cannot be read at all: the operator's error, at startup."""
    def __init__(self, code: str, detail: str | None = None):
        super().__init__(code if detail is None else f"{code}: {detail}")
        self.code, self.detail = code, detail


def diagnostic(code: str, at: str, detail: str | None = None) -> dict:
    return {"code": code, "at": at, "detail": detail}


def load_document(path: Path) -> dict:
    if not path.is_file():
        raise ReadingLoadError("reading_document_missing", path.name)
    if path.stat().st_size > MAX_DOCUMENT_BYTES:
        raise ReadingLoadError("reading_document_too_large", path.name)
    text = path.read_text(encoding="utf-8")
    if path.suffix == ".json":
        try:
            document = json.loads(text)
        except ValueError as failure:
            raise ReadingLoadError("reading_document_unparsable", f"{path.name}: {failure}") from failure
    else:
        try:
            import yaml
        except ImportError as failure:
            raise ReadingLoadError("reading_yaml_unavailable",
                                   f"{path.name}: install PyYAML, or give the reading as JSON") from failure
        try:
            document = yaml.safe_load(text)
        except yaml.YAMLError as failure:
            raise ReadingLoadError("reading_document_unparsable", f"{path.name}: {failure}") from failure
    if not isinstance(document, dict):
        raise ReadingLoadError("reading_document_not_an_object", path.name)
    try:
        canonical(document)
    except (TypeError, ValueError) as failure:
        # YAML can hold dates and other values JSON cannot: refused, not converted.
        raise ReadingLoadError("reading_document_not_json_compatible", f"{path.name}: {failure}") from failure
    return document


def as_read(ontology: dict) -> dict:
    """Ossie renamed two keys of an ontology document: its list `ontology` became
    `concepts`, and in it each `concept` became `name`. Both spellings are read
    here, at intake, into the older one, which the rest of KI is written in."""
    entries = ontology.get("concepts")
    if "ontology" in ontology or not isinstance(entries, list):
        return ontology
    renamed = [{("concept" if key == "name" else key): value for key, value in entry.items()}
               if isinstance(entry, dict) and "concept" not in entry else entry for entry in entries]
    return {("ontology" if key == "concepts" else key): (renamed if key == "concepts" else value)
            for key, value in ontology.items()}


def canonical(document) -> bytes:
    return json.dumps(document, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
                      allow_nan=False).encode("utf-8")


def locate(path: Path) -> Path:
    """The document to begin with: the path itself, or in a directory the one
    `*.mapping.*`, or, where there is none, the one `*.ontology.*`."""
    if path.is_dir():
        named = {kind: sorted(p for p in path.iterdir() if p.is_file() and p.suffix in SUFFIXES
                              and p.name.rsplit(".", 2)[-2:-1] == [kind]) for kind in ("mapping", "ontology")}
        found = named["mapping"]
        if not found and len(named["ontology"]) == 1:
            return named["ontology"][0]
        if len(found) != 1:
            raise ReadingLoadError("reading_mapping_not_unique",
                                   f"{path.name}: {len(found)} *.mapping documents; give one mapping file")
        return found[0]
    if path.suffix not in SUFFIXES:
        raise ReadingLoadError("reading_document_suffix", path.name)
    return path


def referenced(mapping_path: Path, mapping: dict, key: str, required: bool) -> Path | None:
    ref = mapping.get(key)
    if not isinstance(ref, dict) or not isinstance(ref.get("iri"), str):
        if required:
            raise ReadingLoadError("reading_reference_missing", key)
        return None
    iri = ref["iri"]
    if "://" in iri or iri.startswith("/"):
        raise ReadingLoadError("reading_reference_not_local", f"{key}: only a path beside the mapping is read")
    base = mapping_path.parent.resolve()
    target = (base / iri).resolve()
    if not target.is_relative_to(base) or target.suffix not in SUFFIXES:
        raise ReadingLoadError("reading_reference_not_local", f"{key}: only a path beside the mapping is read")
    if not target.is_file():
        if required:
            raise ReadingLoadError("reading_document_missing", f"{key}: {iri}")
        return None
    return target


# ---- Parsed elements --------------------------------------------------------------


@dataclass(frozen=True)
class Condition:
    """`field op value`, or `field IS [NOT] NULL` (op `IS NULL` / `IS NOT NULL`)."""
    field: str
    op: str
    value: object = None        # a literal (str, int, float) or None
    other: str | None = None    # another field of the same dataset


@dataclass(frozen=True)
class Leaf:
    dataset: str
    field: str
    conditions: tuple[Condition, ...]
    text: str


@dataclass
class Relationship:
    id: str
    concept: str
    name: str
    roles: list[dict]           # role 0 is the declaring concept: {"concept", "name"}
    multiplicity: str | None
    verbalizations: list[str]
    description: str | None
    iri: str | None
    derived_by: object = None

    @property
    def functional(self) -> bool:
        return self.multiplicity in FUNCTIONAL

    @property
    def link_identity(self) -> str:
        return "prefix" if self.functional else "tuple"


@dataclass
class Concept:
    name: str
    type: str
    extends: list[str]
    identify_by: list[str] | None
    relationships: dict[str, Relationship]
    ki: dict
    description: str | None
    iri: str | None
    requires: list
    builtin: bool = False


@dataclass
class ObjectMapping:
    """Things of `concept`: one dataset, the identifier's leaves in identifier order."""
    concept: str
    dataset: str
    leaves: list[Leaf]
    paths: list[str]
    at: str


@dataclass
class RoleMapping:
    concept: str                # the mapped concept (the role's or a subtype)
    kind: str                   # "value" or "entity"
    leaves: list[Leaf]
    paths: list[str]


@dataclass
class LinkPath:
    relationship: Relationship
    dataset: str
    roles: list[RoleMapping]
    at: str


@dataclass
class Reading:
    mapping_path: Path
    ontology: dict
    mapping: dict | None        # None: an ontology on its own
    semantic_model: dict | None
    digest: str
    name: str
    description: str | None
    origin: dict
    ossie_version: str | None
    concepts: dict[str, Concept] = field(default_factory=dict)
    object_mappings: list[ObjectMapping] = field(default_factory=list)
    link_paths: list[LinkPath] = field(default_factory=list)
    diagnostics: list[dict] = field(default_factory=list)

    def reading_id(self, source_namespace: str) -> str:
        return "rd1:" + hashlib.sha256(framed(["ki.reading.v1", source_namespace, self.digest])).hexdigest()

    # -- the concept hierarchy --------------------------------------------------

    def ancestors(self, name: str) -> list[str]:
        """Supertypes, nearest first, each once."""
        out, queue = [], list(self.concepts[name].extends) if name in self.concepts else []
        while queue:
            parent = queue.pop(0)
            if parent in out or parent not in self.concepts:
                continue
            out.append(parent)
            queue.extend(self.concepts[parent].extends)
        return out

    def is_a(self, name: str, ancestor: str) -> bool:
        return name == ancestor or ancestor in self.ancestors(name)

    def descendants(self, name: str) -> list[str]:
        """The concept and its subtypes."""
        return [c for c in self.concepts if self.is_a(c, name)]

    def most_specific(self, names) -> list[str]:
        names = set(names)
        return sorted(n for n in names if not any(o != n and self.is_a(o, n) for o in names))

    def root(self, name: str) -> str | None:
        """The topmost concept, this one or a supertype, that declares
        `identify_by`: things of a concept and of its supertypes share it."""
        found = [c for c in [name, *self.ancestors(name)] if self.concepts[c].identify_by]
        if not found:
            return None
        tops = [c for c in found if not any(o != c and self.is_a(c, o) for o in found)]
        return tops[0] if len(tops) == 1 else None

    def relationship(self, concept: str, name: str) -> Relationship | None:
        """A relationship of the concept or of a supertype; `X.name` qualified
        by any concept is accepted, as the test readings write them."""
        if "." in name:
            qualifier, name = name.split(".", 1)
            if qualifier not in self.concepts:
                return None
        for c in [concept, *self.ancestors(concept)]:
            found = self.concepts[c].relationships.get(name)
            if found is not None:
                return found
        return None

    def relationship_by_id(self, rid: str) -> Relationship | None:
        concept, _, name = rid.partition(".")
        found = self.concepts.get(concept)
        return found.relationships.get(name) if found else None

    def identifier(self, concept: str, seen=()) -> list[tuple] | None:
        """The identifier tree of a concept: (relationship, "value", concept) or
        (relationship, "entity", concept, subtree), in `identify_by` order."""
        root = self.root(concept)
        if root is None or root in seen:
            return None
        tree = []
        for name in self.concepts[root].identify_by:
            rel = self.relationship(root, name)
            if rel is None or len(rel.roles) != 2:
                return None
            target = rel.roles[1]["concept"]
            if self.concepts[target].type == "ValueType":
                tree.append((name, "value", target))
            else:
                sub = self.identifier(target, (*seen, root))
                if sub is None:
                    return None
                tree.append((name, "entity", target, sub))
        return tree

    def flat_paths(self, concept: str) -> list[str]:
        def walk(tree, prefix):
            for entry in tree:
                if entry[1] == "value":
                    yield prefix + entry[0]
                else:
                    yield from walk(entry[3], prefix + entry[0] + ".")
        return list(walk(self.identifier(concept) or [], ""))

    def annotation(self, concept: str, key: str):
        """A `ki:` annotation of the concept or of its nearest supertype that has one."""
        for c in [concept, *self.ancestors(concept)]:
            if key in self.concepts[c].ki:
                return c, self.concepts[c].ki[key]
        return None, None


# ---- Loading ----------------------------------------------------------------------


def is_ontology(document: dict) -> bool:
    return "concept_mappings" not in document and "ontology_ref" not in document \
        and isinstance(document.get("concepts", document.get("ontology")), list)


def load(path: Path) -> Reading:
    """Read one reading. Raises ReadingLoadError when it cannot be read at all;
    a reading that can be read but fails a check is returned with diagnostics.
    An ontology given without a mapping is all definitions: nothing in it is
    connected to a table."""
    mapping_path = locate(Path(path))
    mapping, model = load_document(mapping_path), None
    if is_ontology(mapping):
        ontology, mapping = as_read(mapping), None
    else:
        ontology = as_read(load_document(referenced(mapping_path, mapping, "ontology_ref", required=True)))
        model_path = referenced(mapping_path, mapping, "semantic_model_ref", required=False)
        model = load_document(model_path) if model_path else None
    digest = hashlib.sha256(canonical([ontology, mapping, model])).hexdigest()
    annotations = ontology.get("annotations") if isinstance(ontology.get("annotations"), dict) else {}
    reading = Reading(mapping_path=mapping_path, ontology=ontology, mapping=mapping, semantic_model=model,
                      digest=digest, name=str(ontology.get("name") or mapping_path.stem),
                      description=ontology.get("description") if isinstance(ontology.get("description"), str) else None,
                      origin=origin(annotations.get("ki:origin")),
                      ossie_version=str(ontology["version"]) if "version" in ontology else None)
    Checker(reading).run()
    return reading


def origin(value) -> dict:
    if value is None:
        return {"kind": "unstated", "note": None}
    if not isinstance(value, dict):
        return {"kind": "invalid", "note": None}
    out = {"kind": value.get("kind"), "note": value.get("note") if isinstance(value.get("note"), str) else None}
    if out["kind"] == "converted":
        out.update({k: value.get(k) for k in ("converter", "converter_version", "from_format")})
    return out


class Checker:
    """Builds the reading's concepts, object mappings and link paths, and
    records a diagnostic for every check that fails (contract §1.4)."""

    def __init__(self, reading: Reading):
        self.r = reading
        self.out = reading.diagnostics

    def fail(self, code, at, detail=None):
        self.out.append(diagnostic(code, at, detail))

    def run(self):
        r = self.r
        if r.origin["kind"] not in ORIGIN_KINDS | {"unstated"}:
            self.fail("invalid_origin", "ontology.annotations.ki:origin",
                      "kind is one of " + ", ".join(sorted(ORIGIN_KINDS)))
        for document, label in ((r.ontology, "ontology"), (r.mapping, "mapping")):
            if document is None:
                continue
            version = document.get("version")
            if version is None or not str(version).startswith("0.3"):
                self.fail("unsupported_ossie_version", f"{label}.version", f"{version!r}; spec 0.3 is read")
        self.concepts()
        if self.out:
            return
        self.annotations()
        if r.mapping is not None:
            self.mappings()

    # -- ontology --------------------------------------------------------------

    def concepts(self):
        r = self.r
        entries = r.ontology.get("ontology")
        if not isinstance(entries, list):
            self.fail("invalid_ontology", "ontology.ontology", "a list of concepts is required")
            return
        for name in BUILTIN_VALUE_TYPES:
            r.concepts[name] = Concept(name, "ValueType", [], None, {}, {}, None, None, [], builtin=True)
        for name in BUILTIN_ENTITY_TYPES:
            r.concepts[name] = Concept(name, "EntityType", [], None, {}, {}, None, None, [], builtin=True)
        for i, entry in enumerate(entries):
            at = f"ontology[{i}]"
            if not isinstance(entry, dict) or not isinstance(entry.get("concept"), str):
                self.fail("invalid_concept", at)
                continue
            name = entry["concept"]
            if name in r.concepts and not r.concepts[name].builtin:
                self.fail("duplicate_concept", at, name)
                continue
            kind = entry.get("type")
            if kind not in ("EntityType", "ValueType"):
                self.fail("invalid_concept_type", at, f"{name}: {kind!r}")
                continue
            annotations = entry.get("annotations") if isinstance(entry.get("annotations"), dict) else {}
            identify = entry.get("identify_by")
            if identify is not None and (not isinstance(identify, list) or not identify
                                         or not all(isinstance(x, str) for x in identify)):
                self.fail("invalid_identify_by", at, name)
                identify = None
            r.concepts[name] = Concept(
                name=name, type=kind, extends=[e for e in entry.get("extends") or [] if isinstance(e, str)],
                identify_by=identify, relationships={},
                ki={k: v for k, v in annotations.items() if k.startswith("ki:")},
                description=entry.get("description") if isinstance(entry.get("description"), str) else None,
                iri=entry.get("iri") if isinstance(entry.get("iri"), str) else None,
                requires=list(entry.get("requires") or []))
            for j, rel in enumerate(entry.get("relationships") or []):
                self.relationship_entry(r.concepts[name], rel, f"{at}.relationships[{j}]")
        for name, concept in r.concepts.items():
            for parent in concept.extends:
                if parent not in r.concepts:
                    self.fail("unknown_concept", f"ontology.{name}.extends", parent)
                elif r.concepts[parent].type != concept.type:
                    self.fail("extends_across_types", f"ontology.{name}.extends", parent)
            if name in r.ancestors(name):
                self.fail("cyclic_extends", f"ontology.{name}.extends")
            for rel in concept.relationships.values():
                for role in rel.roles[1:]:
                    if role["concept"] not in r.concepts:
                        self.fail("unknown_concept", f"ontology.{rel.id}.roles", role["concept"])
        if self.out:
            return
        for name, concept in r.concepts.items():
            if concept.type != "EntityType":
                continue
            if concept.identify_by:
                for rname in concept.identify_by:
                    rel = r.relationship(name, rname)
                    if rel is None:
                        self.fail("unknown_relationship", f"ontology.{name}.identify_by", rname)
                    elif len(rel.roles) != 2 or not rel.functional:
                        self.fail("invalid_identifying_relationship", f"ontology.{name}.identify_by",
                                  f"{rel.id}: a binary ManyToOne or OneToOne relationship is required")
            if r.root(name) is None and any(r.concepts[c].identify_by for c in [name, *r.ancestors(name)]):
                self.fail("ambiguous_identifier", f"ontology.{name}", "supertypes declare different identifiers")
        if not self.out:
            for name, concept in r.concepts.items():
                if concept.type == "EntityType" and r.root(name) and r.identifier(name) is None:
                    self.fail("unresolvable_identifier", f"ontology.{name}.identify_by",
                              "an identifier that refers to itself, or through an unidentified concept")

    def relationship_entry(self, concept: Concept, rel, at):
        if not isinstance(rel, dict) or not isinstance(rel.get("name"), str):
            self.fail("invalid_relationship", at)
            return
        name = rel["name"]
        if name in concept.relationships:
            self.fail("duplicate_relationship", at, f"{concept.name}.{name}")
            return
        roles = [{"concept": concept.name, "name": None}]
        for k, role in enumerate(rel.get("roles") or []):
            if not isinstance(role, dict) or not isinstance(role.get("concept"), str):
                self.fail("invalid_role", f"{at}.roles[{k}]")
                return
            roles.append({"concept": role["concept"], "name": role.get("name") if isinstance(role.get("name"), str) else None})
        multiplicity = rel.get("multiplicity")
        if multiplicity is not None and multiplicity not in MULTIPLICITIES:
            self.fail("invalid_multiplicity", at, f"{concept.name}.{name}: {multiplicity!r}")
            multiplicity = None
        verbalizes = rel.get("verbalizes") or []
        concept.relationships[name] = Relationship(
            id=f"{concept.name}.{name}", concept=concept.name, name=name, roles=roles,
            multiplicity=multiplicity, verbalizations=[v for v in verbalizes if isinstance(v, str)],
            description=rel.get("description") if isinstance(rel.get("description"), str) else None,
            iri=rel.get("iri") if isinstance(rel.get("iri"), str) else None,
            derived_by=rel.get("derived_by"))

    # -- KI annotations (§1.5) -------------------------------------------------------

    def annotations(self):
        r = self.r
        for name, concept in r.concepts.items():
            at = f"ontology.{name}.annotations"
            ki = concept.ki
            unknown = set(ki) - {"ki:origin", "ki:label", "ki:part_of", "ki:ordered_list", "ki:text_selector"}
            for key in sorted(unknown):
                self.fail("unknown_ki_annotation", at, key)
            if "ki:origin" in ki:
                self.fail("misplaced_ki_annotation", at, "ki:origin belongs on the ontology")
            if "ki:label" in ki:
                rel = r.relationship(name, ki["ki:label"]) if isinstance(ki["ki:label"], str) else None
                if rel is None or len(rel.roles) != 2:
                    self.fail("invalid_ki_label", at, "names a binary relationship of the concept")
            if "ki:part_of" in ki:
                rel = r.relationship(name, ki["ki:part_of"]) if isinstance(ki["ki:part_of"], str) else None
                if rel is None or rel.multiplicity != "ManyToOne" or len(rel.roles) != 2 \
                        or r.concepts[rel.roles[1]["concept"]].type != "EntityType":
                    self.fail("invalid_ki_part_of", at, "names a ManyToOne relationship to the owner")
            if "ki:ordered_list" in ki:
                value = ki["ki:ordered_list"]
                ident = concept.identify_by or []
                if not isinstance(value, dict) or value.get("owner") not in ident or value.get("position") not in ident:
                    self.fail("invalid_ki_ordered_list", at, "owner and position name identifying relationships")
            if "ki:text_selector" in ki:
                self.text_selector(name, ki["ki:text_selector"], at)

    def text_selector(self, name, value, at):
        r = self.r
        if not isinstance(value, dict):
            self.fail("invalid_ki_text_selector", at)
            return
        for key in ("field", "start", "end"):
            rel = r.relationship(name, value.get(key)) if isinstance(value.get(key), str) else None
            if rel is None or len(rel.roles) != 2 or not rel.functional:
                self.fail("invalid_ki_text_selector", at, f"{key} names a functional binary relationship")
                return
        field_concept = r.relationship(name, value["field"]).roles[1]["concept"]
        text = value.get("text")
        rel = r.relationship(field_concept, text.split(".", 1)[-1]) if isinstance(text, str) else None
        if rel is None or len(rel.roles) != 2:
            self.fail("invalid_ki_text_selector", at, f"text names a relationship of {field_concept}")
        if value.get("unit") not in TEXT_UNITS:
            self.fail("invalid_ki_text_selector", at, "unit is unicode_code_point in v1")
        if value.get("end_exclusive") is not True:
            self.fail("invalid_ki_text_selector", at, "end_exclusive must be true in v1")

    # -- mapping ---------------------------------------------------------------------

    def mappings(self):
        r = self.r
        entries = r.mapping.get("concept_mappings")
        if not isinstance(entries, list):
            self.fail("invalid_mapping", "mapping.concept_mappings", "a list is required")
            return
        for i, cm in enumerate(entries):
            at = f"concept_mappings[{i}]"
            if not isinstance(cm, dict) or cm.get("concept") not in r.concepts:
                self.fail("unknown_concept", at, cm.get("concept") if isinstance(cm, dict) else None)
                continue
            concept = cm["concept"]
            if r.concepts[concept].type != "EntityType":
                self.fail("mapping_of_value_type", at, concept)
                continue
            for j, om in enumerate(cm.get("object_mappings") or []):
                found = self.entity(concept, om, f"{at}.object_mappings[{j}]")
                if found is not None:
                    leaves, paths = found
                    dataset = self.one_dataset(leaves, f"{at}.object_mappings[{j}]")
                    if dataset:
                        r.object_mappings.append(ObjectMapping(concept, dataset, leaves, paths, f"{at}.object_mappings[{j}]"))
            for j, lm in enumerate(cm.get("link_mappings") or []):
                self.link_tree(concept, lm, [], f"{at}.link_mappings[{j}]")

    def expression(self, text, at) -> Leaf | None:
        if not isinstance(text, str):
            self.fail("unsupported_expression", at, "an expression string is required")
            return None
        m = EXPRESSION.match(text)
        if not m:
            self.fail("unsupported_expression", at, "DATASET.FIELD, optionally WHERE ( condition )")
            return None
        dataset, fieldname, where = m.group(1), m.group(2), m.group(3)
        conditions = self.conditions(dataset, where, at) if where is not None else ()
        if conditions is None:
            return None
        return Leaf(dataset, fieldname, conditions, text)

    def conditions(self, dataset, text, at) -> tuple | None:
        tokens, pos = [], 0
        while pos < len(text):
            if not text[pos:].strip():
                break
            m = TOKEN.match(text, pos)
            if not m or m.end() == pos:
                self.fail("unsupported_condition", at, f"unexpected text at {text[pos:pos+20]!r}")
                return None
            kind = m.lastgroup
            tokens.append((kind, m.group(kind)))
            pos = m.end()
        out, i = [], 0

        def operand(token):
            kind, value = token
            if kind == "string":
                return "literal", value[1:-1].replace("''", "'")
            if kind == "number":
                return "literal", float(value) if "." in value else int(value)
            if kind == "field":
                ds, name = value.split(".", 1)
                if ds != dataset:
                    return "error", f"{value}: a condition reads the expression's own dataset"
                return "field", name
            return "error", f"{value!r} is not a field or a literal"

        while True:
            if i >= len(tokens) or tokens[i][0] != "field":
                self.fail("unsupported_condition", at, "a comparison starts with a field")
                return None
            kind, name = operand(tokens[i])
            if kind == "error":
                self.fail("unsupported_condition", at, name)
                return None
            i += 1
            if i < len(tokens) and tokens[i] == ("word", tokens[i][1]) and tokens[i][1].upper() == "IS":
                negated = i + 1 < len(tokens) and tokens[i + 1][0] == "word" and tokens[i + 1][1].upper() == "NOT"
                j = i + (2 if negated else 1)
                if j >= len(tokens) or tokens[j][0] != "word" or tokens[j][1].upper() != "NULL":
                    self.fail("unsupported_condition", at, "IS [NOT] NULL")
                    return None
                out.append(Condition(name, "IS NOT NULL" if negated else "IS NULL"))
                i = j + 1
            elif i < len(tokens) and tokens[i][0] == "op" and i + 1 < len(tokens):
                op = OPERATORS[tokens[i][1]]
                kind2, value = operand(tokens[i + 1])
                if kind2 == "error":
                    self.fail("unsupported_condition", at, value)
                    return None
                out.append(Condition(name, op, value=value if kind2 == "literal" else None,
                                     other=value if kind2 == "field" else None))
                i += 2
            else:
                self.fail("unsupported_condition", at, "a comparison (==, <>, <, <=, >, >=) or IS [NOT] NULL")
                return None
            if i == len(tokens):
                return tuple(out)
            if tokens[i][0] != "word" or tokens[i][1].upper() != "AND":
                self.fail("unsupported_condition", at, "comparisons are joined by AND only")
                return None
            i += 1

    def entity(self, concept, om, at) -> tuple[list[Leaf], list[str]] | None:
        """The leaves of an entity object mapping, in the identifier's order."""
        r = self.r
        tree = r.identifier(concept)
        if tree is None:
            self.fail("entity_without_identifier", at, f"{concept} has no identifier to map")
            return None
        if not isinstance(om, dict) or not isinstance(om.get("referent_mappings"), list):
            self.fail("invalid_object_mapping", at, f"{concept}: referent_mappings are required")
            return None
        leaves, paths = [], []
        ok = self.referents(concept, tree, om["referent_mappings"], at, "", leaves, paths)
        return (leaves, paths) if ok else None

    def referents(self, concept, tree, referents, at, prefix, leaves, paths) -> bool:
        r = self.r
        given = {}
        for k, ref in enumerate(referents):
            if not isinstance(ref, dict) or not isinstance(ref.get("relationship"), str):
                self.fail("invalid_referent_mapping", f"{at}.referent_mappings[{k}]")
                return False
            name = ref["relationship"].split(".", 1)[-1]
            if r.relationship(concept, ref["relationship"]) is None:
                self.fail("unknown_relationship", f"{at}.referent_mappings[{k}]", f"{concept}.{name}")
                return False
            given[name] = (ref, f"{at}.referent_mappings[{k}]")
        wanted = {entry[0] for entry in tree}
        for extra in sorted(set(given) - wanted):
            self.fail("referent_not_in_identifier", given[extra][1], f"{concept}: {extra}")
            return False
        for entry in tree:
            name = entry[0]
            if name not in given:
                self.fail("identifier_not_mapped", at, f"{concept}: {prefix}{name}")
                return False
            ref, ref_at = given[name]
            if entry[1] == "value":
                leaf = self.expression(ref.get("expression"), ref_at)
                if leaf is None:
                    return False
                leaves.append(leaf)
                paths.append(prefix + name)
            else:
                if not isinstance(ref.get("referent_mappings"), list):
                    self.fail("invalid_referent_mapping", ref_at, f"{name} refers to {entry[2]}: referent_mappings are required")
                    return False
                if not self.referents(entry[2], entry[3], ref["referent_mappings"], ref_at, prefix + name + ".", leaves, paths):
                    return False
        return True

    def one_dataset(self, leaves, at) -> str | None:
        datasets = {leaf.dataset for leaf in leaves}
        if len(datasets) != 1:
            self.fail("expressions_span_datasets", at, ", ".join(sorted(datasets)))
            return None
        return datasets.pop()

    def link_tree(self, concept, node, path, at):
        r = self.r
        if not isinstance(node, dict) or not isinstance(node.get("object_mapping"), dict):
            self.fail("invalid_link_mapping", at)
            return
        om = node["object_mapping"]
        mapped = om.get("concept") or (concept if not path else None)
        if mapped not in r.concepts:
            self.fail("unknown_concept", f"{at}.object_mapping", mapped)
            return
        if r.concepts[mapped].type == "ValueType":
            leaf = self.expression(om.get("expression"), f"{at}.object_mapping")
            if leaf is None:
                return
            role = RoleMapping(mapped, "value", [leaf], [""])
        else:
            found = self.entity(mapped, om, f"{at}.object_mapping")
            if found is None:
                return
            role = RoleMapping(mapped, "entity", found[0], found[1])
        path = path + [role]
        if node.get("relationship") is not None:
            rel = r.relationship(concept, node["relationship"]) if isinstance(node["relationship"], str) else None
            if rel is None:
                self.fail("unknown_relationship", at, f"{concept}.{node.get('relationship')}")
            elif len(rel.roles) != len(path):
                self.fail("role_count_mismatch", at, f"{rel.id} has {len(rel.roles)} roles; the path maps {len(path)}")
            else:
                ok = True
                for k, (declared, given) in enumerate(zip(rel.roles, path)):
                    if not r.is_a(given.concept, declared["concept"]):
                        # §1.4.2, which Ossie's validator does not check.
                        self.fail("role_type_mismatch", at,
                                  f"{rel.id} role {k} is played by {declared['concept']}; the mapping puts {given.concept} there")
                        ok = False
                dataset = self.one_dataset([leaf for role_ in path for leaf in role_.leaves], at) if ok else None
                if dataset:
                    r.link_paths.append(LinkPath(rel, dataset, path, at))
        for k, child in enumerate(node.get("children") or []):
            self.link_tree(concept, child, path, f"{at}.children[{k}]")

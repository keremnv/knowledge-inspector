# Ossie files, as written

What KI shows of Ossie files with no database: `ki open FILES`, then `/definitions`. The reader is
`adapters/ossie/documents.py`, the client `src/api/ossie.ts`.

## Two ways to read the same files

| | `/ossie/v1/documents` | `/reading/v1` ([READING_CONTRACT.md](READING_CONTRACT.md)) |
|---|---|---|
| Needs | Any one of the files | An ontology, and for data a mapping and its database |
| Says | What the files say | What is there, read with them |
| When something is wrong | Leaves that out, says so, shows the rest | Refuses the mapping: a wrong one must not answer about data |
| Counts | None. They are null, never 0 | Read from the database |

The definitions page always draws from the first. Where a database is open and was read with the same files, how
many there are of each thing comes from the second. The two are known to be of the same files by their digest.

**What this is worth.** A table or column here is a name in a file. KI does not know whether it is there, or what is
in it, and does not try to. The page says that once, under "its data", and nowhere else. "Comes from" is said where
the files say so, and "read from" where a database was read.

## What opens

- `ki open PATH [PATH …]`: files, or directories of them. JSON always; YAML where PyYAML is installed.
- What a file is, is told by what it holds (`concepts`, `concept_mappings`, `datasets`), not by its name.
- Files belong together only when one names the other: a mapping names its ontology and its semantic model, by
  address or by name. What it names beside itself is read too. Files that name nothing of each other are separate
  sets, one press apart in the bar.
- What a mapping names that is not there is listed as "not here".
- `--reading` over a database takes the same files. Where they cannot read it (a semantic model alone), they are
  shown as written.

## `GET /ossie/v1/documents`

No session and no parameters: it is not of any capture. `{"data": {"database", "sets", "problems"}}`.
`database` is whether one is open beside them. `problems` are files that could not be read at all. Each set:

| | |
|---|---|
| `name`, `description`, `origin`, `ossie_version`, `notes`, `requires` | Of the ontology, or else of the mapping, or the model |
| `digest` | The same as `reading_digest` of a reading of these files |
| `files` | `file`, `kind`, `name` |
| `missing` | `kind`, `name`: what the mapping names that is not there |
| `concepts`, `relationships` | As in the reading contract's catalogue, with every count null. `evaluation` is `written` (a mapping says where, or a rule how), `not_mapped`, or `not_applicable`. And `derived_by`, `requires`, `identify_by`, and `named_only`: a mapping names it and its ontology is not there |
| `datasets` | `source` (and `query`, when that is one), keys, `fields` with their expression as written and, when it is only a column, `column`; the metrics declared inside it |
| `joins` | The model's relationships. `stated` is false when the file leaves the cardinality out, which the format reads as many to one |
| `metrics` | The expression as written, and the datasets it names |
| `problems` | `code`, `at`, `detail`: a reference to something that is not there costs only itself |

## What it does not do

It does not guess. No link is made from two columns having one name, no ontology from a semantic model, and nothing
is matched by similarity. It does not evaluate expressions or rules, which are shown as written; the datasets and
columns named in one are found by reading its names (`dataset.field`), outside quoted text.

Read against the specification at `apache/ossie` `5c13e62` (0.3.0.dev0), its examples, and its older shapes: a list
under `semantic_model`, and mappings kept inside an ontology.

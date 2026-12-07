"""Evaluation walkthrough (step 2 of the ontology draft's Next).

Runs the walk and the hard cases of ../EVALUATION_WALKTHROUGH.md over the test
readings. Reads the stores; writes only scratch copies under WORKDIR. Prints
identities, keys and lengths, never source text.

    python walkthrough.py CTM_STORE WORKDIR
"""
import shutil
import sqlite3
import sys
from pathlib import Path

import yaml

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))  # run with python -I; the evaluator sits beside this file
from ossie_eval import Evaluation, diff  # noqa: E402

CHINOOK_DB = HERE.parent.parent / "examples/chinook/data/Chinook_Sqlite.sqlite"
CHINOOK_MAP = HERE / "chinook/ossie/chinook.mapping.yaml"
CTM_MAP = HERE / "ctm/ossie/ctm.mapping.yaml"
FINDING = "judgment:t22conv:R2:read:NCT00112151:inclusion#inc.0"


def links_from(ev, name, ident, role=0):
    return {k: v for k, v in ev.links[name].items() if k[role] == ident}


def walk_ctm(db):
    ev = Evaluation(CTM_MAP, db).run()
    print("== Walk: the CTM citation, forward")
    finding = ("Finding", (FINDING,))
    print(f"1 {finding} kind=entity (ki:part_of of_judgment) backed by {ev.objects['Finding'][finding]}")
    owner = links_from(ev, "Finding.of_judgment", finding)
    print(f"  part of {[k[1] for k in owner]} via facet Finding.of_judgment, same row")
    items = sorted((k for k in ev.objects["Citation"] if k[1][0] == (FINDING,)), key=lambda k: k[1][1])
    print(f"2 Finding rests on {len(items)} citation(s): list items (holder, position), key shape 2")
    first = items[0]
    print(f"  item {first[1][1]}: {first} backed by {ev.objects['Citation'][first]}")
    cites = links_from(ev, "Citation.cites", first)
    (key, backing), = cites.items()
    span = key[1]
    print(f"3 cites {span}: facet of the citation, same evidence row {backing}; target kind from the mapping")
    print(f"  resolves: {span in ev.objects['Span']} -> span row {ev.objects['Span'].get(span)}")
    (fkey, fback), = links_from(ev, "Span.in_field", span).items()
    field = fkey[1]
    start = next(iter(links_from(ev, "Span.start", span)))[1]
    end = next(iter(links_from(ev, "Span.end", span)))[1]
    print(f"4 span facets from its own row: start={start} end={end} in_field={field} (composite reference)")
    print(f"  field resolves: {field in ev.objects['SourceField']} -> source_field row {ev.objects['SourceField'].get(field)}")
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    (source,), name = field[1]
    text = con.execute("SELECT text FROM source_field WHERE source = ? AND name = ?", (source, name)).fetchone()[0]
    astral = sum(1 for ch in text if ord(ch) > 0xFFFF)
    utf16 = lambda n: n + sum(1 for ch in text[:n] if ord(ch) > 0xFFFF)
    print(f"5 text selector: field length {len(text)} code points, {astral} beyond the BMP; "
          f"bounds ok: {0 <= start <= end <= len(text)}; browser offsets [{utf16(start)}, {utf16(end)})")
    print("== Walk: back from the source field")
    selected = links_from(ev, "Span.in_field", field, role=1)
    print(f"6 field has selected {len(selected)} span(s) in this capture (incoming: a count over these bytes)")
    cited_by = links_from(ev, "Citation.cites", span, role=1)
    print(f"7 span is cited by {len(cited_by)} citation(s); holders: {sorted({k[0][1][0][0] for k in cited_by})[:3]}")
    print(f"  the citation reached forward is among them: {first in {k[0] for k in cited_by}}")


def rename_reading(workdir):
    """Reading B: the same rows, Album.listed_under renamed and reworded."""
    src = CHINOOK_MAP.parent
    dst = workdir / "reading_b"
    dst.mkdir(parents=True, exist_ok=True)
    onto = yaml.safe_load((src / "chinook.ontology.yaml").read_text())
    onto["name"] = "chinook_reading_b"
    onto["annotations"]["ki:origin"] = {"kind": "reader", "note": "A second reader's reading of the same file."}
    album = next(c for c in onto["ontology"] if c.get("concept") == "Album")
    rel = next(r for r in album["relationships"] if r["name"] == "listed_under")
    rel["name"] = "credited_to"
    rel["verbalizes"] = ["{Album} is credited to {Artist}", "{Artist} is credited with {Album}"]
    (dst / "chinook.ontology.yaml").write_text(yaml.safe_dump(onto, sort_keys=False))
    mapping = (src / "chinook.mapping.yaml").read_text()
    mapping = mapping.replace("relationship: listed_under", "relationship: credited_to")
    mapping = mapping.replace("name: chinook_reading\n", "name: chinook_reading_b\n")
    (dst / "chinook.mapping.yaml").write_text(mapping)
    shutil.copy(src / "chinook.semantic_model.yaml", dst)
    return dst / "chinook.mapping.yaml"


def two_readings(workdir):
    print("== Case: two readings name one relation differently")
    a = Evaluation(CHINOOK_MAP, CHINOOK_DB).run()
    b = Evaluation(rename_reading(workdir), CHINOOK_DB).run()
    album = ("Album", (1,))
    (ka, ba), = links_from(a, "Album.listed_under", album).items()
    (kb, bb), = links_from(b, "Album.credited_to", album).items()
    print(f"  {a.reading}: Album.listed_under {ka} backed by {ba}")
    print(f"  {b.reading}: Album.credited_to {kb} backed by {bb}")
    print(f"  same role tuple: {ka == kb}; same backing record and columns: {ba == bb}")


def unresolved(workdir):
    print("== Case: an endpoint that does not resolve")
    db = workdir / "chinook_dangling.sqlite"
    shutil.copyfile(CHINOOK_DB, db)
    con = sqlite3.connect(db)
    con.execute("PRAGMA foreign_keys = OFF")
    con.execute("INSERT INTO InvoiceLine VALUES (99999, 1, 999999, 0.99, 1)")
    con.commit()
    con.close()
    ev = Evaluation(CHINOOK_MAP, db).run()
    for line in [l for l in report_lines(ev) if "unresolved" in l or "no Track" in l]:
        print(" ", line)
    line = ("InvoiceLine", (99999,))
    print(f"  the invoice line itself is a thing: {line in ev.objects['InvoiceLine']}; its other facets stand")


def refreshed(workdir):
    print("== Case: a refreshed capture under the same reading")
    db = workdir / "chinook_refreshed.sqlite"
    shutil.copyfile(CHINOOK_DB, db)
    con = sqlite3.connect(db)
    con.execute("UPDATE Track SET AlbumId = 2 WHERE TrackId = 1")
    con.execute("DELETE FROM PlaylistTrack WHERE PlaylistId = 1 AND TrackId = 3402")
    con.execute("UPDATE Artist SET Name = 'AC-DC' WHERE ArtistId = 1")
    con.execute("DELETE FROM InvoiceLine WHERE InvoiceLineId = 2240")
    con.commit()
    con.close()
    old = Evaluation(CHINOOK_MAP, CHINOOK_DB).run()
    new = Evaluation(CHINOOK_MAP, db).run()
    for name, (gone, came, changed) in diff(old, new).items():
        parts = [f"{label} {items[:2]}" for label, items in (("gone", gone), ("came", came), ("changed", changed)) if items]
        print(f"  {name}: " + "; ".join(parts))
    print(f"  Track 1 is the same thing in both: {('Track', (1,)) in old.objects['Track'] and ('Track', (1,)) in new.objects['Track']}")


def report_lines(ev):
    import io
    buf = io.StringIO()
    ev.report(buf)
    return buf.getvalue().splitlines()


if __name__ == "__main__":
    work = Path(sys.argv[2])
    work.mkdir(parents=True, exist_ok=True)
    walk_ctm(sys.argv[1])
    two_readings(work)
    unresolved(work)
    refreshed(work)

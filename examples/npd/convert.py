"""NPD's published OWL ontology, as an Ossie ontology in JSON.

Done by Ossie's own converter (`apache/ossie-converters`, `owl`), so what KI is
shown is what a real producer's tool writes, its losses included. This script
adds one thing: where it came from, as the reading contract asks of anything
converted (docs/READING_CONTRACT.md, 1.3).

    python3 examples/npd/convert.py npd-v2-ql.owl

Needs `rdflib` and `apache-ossie-owl`; KI needs neither to read the result.
"""
import json
import sys
import tempfile
import warnings
from importlib.metadata import version
from pathlib import Path

import rdflib
from ossie_owl import OwlToOssieConverter
from ossie_ontology.converter.ossie_to_spec.converter import OssieToSpecConverter

HERE = Path(__file__).resolve().parent


def main(owl: Path) -> None:
    graph = rdflib.Graph().parse(owl)
    with tempfile.TemporaryDirectory() as directory, warnings.catch_warnings(record=True) as lost:
        warnings.simplefilter("always")
        turtle = Path(directory) / "npd.ttl"  # The converter reads Turtle; NPD is published as RDF/XML.
        graph.serialize(turtle, format="turtle")
        document = read(OwlToOssieConverter().convert_to_spec(turtle.read_text("utf-8"), name="npd"))
    document["annotations"] = {"ki:origin": {
        "kind": "converted", "converter": "apache-ossie-owl", "converter_version": version("apache-ossie-owl"), "from_format": "OWL",
        "note": "The Norwegian Petroleum Directorate's FactPages, as an ontology (ontop/npd-benchmark, Apache-2.0)."}}
    out = HERE / "ossie" / "npd.ontology.json"
    out.write_text(json.dumps(document, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"{out}: {len(document['concepts'])} concepts")
    for warning in lost:
        print("  not kept:", str(warning.message).split(": http")[0][:160])


def read(spec) -> dict:
    import yaml
    return yaml.safe_load(spec.to_ossie_yaml())


if __name__ == "__main__":
    main(Path(sys.argv[1]))

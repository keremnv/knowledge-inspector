"""Write the Ossie project's own examples as JSON, which KI reads without PyYAML.

    git clone https://github.com/apache/ossie
    python3 examples/ossie/convert.py ossie/examples

Nothing is changed but the notation, and a mapping's references to files, which
then end in `.json`.
"""
import json
import sys
from pathlib import Path

import yaml

HERE = Path(__file__).parent
FILES = {"flights": ["flights.ontology", "flights.mapping", "flights.semantic_model"], "people": ["people.ontology", "people.mapping", "people.semantic_model"],
         "shop": ["tpcds_semantic_model"]}


def main(examples: Path):
    for folder, names in FILES.items():
        for name in names:
            body = yaml.safe_load((examples / f"{name}.yaml").read_text("utf-8"))
            for key in ("ontology_ref", "semantic_model_ref"):
                if "iri" in body.get(key, {}):
                    body[key]["iri"] = body[key]["iri"].replace(".yaml", ".json")
            (HERE / folder / f"{name.replace('_semantic_model', '.semantic_model')}.json").write_text(json.dumps(body, indent=1, ensure_ascii=False) + "\n", "utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))

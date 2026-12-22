# NPD: a large ontology, and nothing else

The Norwegian Petroleum Directorate's FactPages as an ontology: 341 concepts, 120 links between them, 529 properties, ten levels of "is a kind of". No mapping and no database come with it here, which is how an ontology is often handed over. It is KI's test of size, and of saying honestly that nothing leads to data.

```bash
ki open examples/npd/ossie        # from a checkout: python3 bin/ki open examples/npd/ossie
```

## Where it is from

- **Ontology:** `ontology/npd-v2-ql.owl` of [ontop/npd-benchmark](https://github.com/ontop/npd-benchmark) v1.10.1 (`5b1eeb3`), Apache-2.0. SHA-256 `0436de7c28f8fb8a0392dbe808d63d6f1be4dc6da9ee1500ecf0f1952e6e783a`. It is based on the NPD FactPages.
- **Conversion:** Ossie's own OWL converter (`apache/ossie-converters` `fb84844`, with `apache/ossie` `ac32edb`), run by [convert.py](convert.py). The file here is changed from the original by that conversion, and by a note of where it came from. Nothing was edited by hand.

## What the converter did not keep

It says so itself, and KI shows what is left:

- 628 individuals and the 636 values recorded on them;
- 7 of the "is a more particular property" statements it could read, one class that was its own kind, and 29 names changed because they clashed;
- without saying so, what restrictions say about a property's other end: `belongs_to_well` arrives as a link to `Any`, Ossie's most general concept, and not to `Well`. KI reads "belongs to well: anything".

The document also has `Thing`, OWL's own "anything at all", which the converter adds to hold 40 properties that the original gives to nothing in particular. KI leaves it out of the tree and the canvas, and lists those properties with the ontology.

## Whose words these are

Only 211 of the concepts are NPD's own (`npdv2`, `ptl`). The rest are borrowed, and most of what stands at the top of the tree is:

| Words | From | For |
| --- | --- | --- |
| `Entity`, `Continuant`, `Occurrent` and 36 more | Basic Formal Ontology, a philosophical framework | sorting everything into what lasts and what happens |
| `Concept`, `ConceptScheme`, `Collection` | SKOS, a web standard | describing vocabularies themselves |
| `Geometry`, `Point`, `Arc` and about 75 more | OGC and ISO standards | shapes and places on a map |
| `GeologicTimescale` and a handful more | GeoSciML | geological time |

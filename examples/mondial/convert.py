"""Mondial's own ontology, as an Ossie ontology, and the mapping from it to the database.

    python3 examples/mondial/convert.py ontology.ttl

`ontology.ttl` is `data/mondial_rel/ontology.ttl` of RODI at the commit in
prepare.py. Ossie's own OWL converter does the work. Two things are done around
it, and nothing is renamed or left out by hand:

1. **What the ontology says by an inverse is written out before it.** Mondial
   gives `isProvinceOf` only as the inverse of `hasProvince`; the converter drops
   inverses, and with them where the property begins and ends.
2. **What a mapping needs, and OWL did not say, is added after it** (`ADDED`):
   how each thing is told apart, from the database's declared keys.

The mapping is written here by hand, for Knowledge Inspector's demos. The
authors of Mondial had no part in it.
"""
import json
import sys
import warnings
from importlib.metadata import version
from pathlib import Path

HERE = Path(__file__).resolve().parent

# How each thing is told apart: the declared key of its table.
IDENTIFIED = {
    "Country": ["car_code"], "Organization": ["abbrev"], "Continent": ["name"],
    "Province": ["name", "is_province_of"], "City": ["name", "in_province"],
    "River": ["name"], "Lake": ["name"], "Sea": ["name"], "Island": ["name"], "Mountain": ["name"], "Desert": ["name"],
    # No table has a key for these: they are names inside other rows. So they have an identity and no things.
    "Religion": ["name"], "Language": ["name"], "EthnicGroup": ["name"],
    "BelievedBy": ["on_religion", "religion_info_inverse"], "SpokenBy": ["on_language", "language_info_inverse"],
    "EthnicProportion": ["on_ethnic_group", "ethnic_info_inverse"], "Membership": ["of_member", "in_organization"],
}
ONE = "ManyToOne"


def ontology(ttl: Path) -> dict:
    import rdflib
    import yaml
    from ossie_owl import OwlToOssieConverter
    from rdflib import OWL, RDF, RDFS
    graph = rdflib.Graph().parse(ttl, format="turtle")
    for this, _, other in list(graph.triples((None, OWL.inverseOf, None))):
        for one, two in ((this, other), (other, this)):
            for here, there in ((RDFS.domain, RDFS.range), (RDFS.range, RDFS.domain)):
                if graph.value(one, here) is None and graph.value(two, there) is not None:
                    graph.add((one, here, graph.value(two, there)))
            if (two, RDF.type, OWL.InverseFunctionalProperty) in graph:
                graph.add((one, RDF.type, OWL.FunctionalProperty))
    single = {str(one).rsplit("#", 1)[1] for one in graph.subjects(RDF.type, OWL.FunctionalProperty)}
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        document = yaml.safe_load(OwlToOssieConverter().convert_to_spec(graph.serialize(format="turtle"), name="mondial").to_ossie_yaml())
    concepts = {concept["name"]: concept for concept in document["concepts"]}
    # `religionInfo-` is how Mondial writes an inverse; the converter makes `religion_info_2` of it.
    for concept in document["concepts"]:
        for relationship in concept.get("relationships", []):
            if relationship.get("iri", "").endswith("-"):
                base = relationship["name"].rsplit("_", 1)[0]
                relationship["name"] = f"{base}_inverse"
            # "At most one" is lost on a property that also refines another.
            if relationship.get("iri", "").split(":")[-1] in single:
                relationship.setdefault("multiplicity", ONE)
    # ADDED. A city is in at most one province (Mondial states it as a restriction, which the converter drops).
    concepts["City"].setdefault("relationships", []).append({"name": "in_province", "roles": [{"concept": "Province"}], "multiplicity": ONE,
                                                             "verbalizes": ["{City} is in {Province}", "{Province} has {City}"]})
    # ADDED. By Mondial's own definition of EncompassedArea: a large area that is neither a continent nor a sea.
    concepts["Country"]["extends"].append("EncompassedArea")
    for name, identify in IDENTIFIED.items():
        concepts[name]["identify_by"] = identify
    document["annotations"] = {"ki:origin": {
        "kind": "converted", "converter": "apache-ossie-owl", "converter_version": version("apache-ossie-owl"), "from_format": "OWL",
        "note": "Mondial, by Wolfgang May and others, University of Göttingen (CC BY 3.0). How things are told apart was added for this database."}}
    return document


# ---- the mapping: a concept, the table its things are in, and what each column says --------------------------------

def key(concept: str, *columns: str, when: str = "") -> dict:
    """A thing of `concept`, told apart by these columns, in the order its identity needs them."""
    given = [f"{column} WHERE ( {when} )" if when else column for column in columns]

    def referents(name: str) -> list:
        out = []
        for relationship in IDENTIFIED[name]:
            target = {"is_province_of": "Country", "in_province": "Province", "on_religion": "Religion", "on_language": "Language",
                      "on_ethnic_group": "EthnicGroup", "of_member": "Country", "in_organization": "Organization",
                      "religion_info_inverse": "Country", "language_info_inverse": "Country", "ethnic_info_inverse": "Country"}.get(relationship)
            out.append({"relationship": relationship, "referent_mappings": referents(target)} if target
                       else {"relationship": relationship, "expression": given.pop(0)})
        return out
    found = {"concept": concept, "referent_mappings": referents(concept)}
    assert not given, (concept, columns)
    return found


def link(subject: dict, relationship: str, target: dict) -> dict:
    return {"object_mapping": subject, "children": [{"relationship": relationship, "object_mapping": target}]}


def says(kind: str, column: str) -> dict:
    return {"concept": kind, "expression": column}


def mapping() -> dict:
    out: dict[str, dict] = {}

    def things(concept, *columns, when=""):
        out.setdefault(concept, {"concept": concept, "object_mappings": [], "link_mappings": []})["object_mappings"].append(key(concept, *columns, when=when))

    def links(concept, *made):
        out.setdefault(concept, {"concept": concept, "object_mappings": [], "link_mappings": []})["link_mappings"] += made

    def values(concept, table, columns, given):
        links(concept, *(link(key(concept, *(f"{table}.{c}" for c in columns)), relationship, says(kind, f"{table}.{column}"))
                         for relationship, kind, column in given))

    def province(table, name="province"):
        return key("Province", f"{table}.{name}", f"{table}.country")

    def city(table, name="city", in_="province", of="country"):
        return key("City", f"{table}.{name}", f"{table}.{in_}", f"{table}.{of}")

    things("Country", "country.code")
    values("Country", "country", ["code"], [("name", "String", "name"), ("area", "Decimal", "area"), ("population", "NonNegativeInteger", "population")])
    values("Country", "economy", ["country"], [("gdp_total", "Decimal", "gdp"), ("gdp_agri", "Decimal", "agriculture"), ("gdp_ind", "Decimal", "industry"),
                                               ("gdp_serv", "Decimal", "service"), ("inflation", "Decimal", "inflation"), ("unemployment", "Decimal", "unemployment")])
    values("Country", "politics", ["country"], [("government", "String", "government"), ("independence_date", "Date", "independence")])
    values("Country", "population", ["country"], [("population_growth", "Decimal", "population_growth"), ("infant_mortality", "Decimal", "infant_mortality")])
    links("Country",
          link(key("Country", "country.code"), "capital", city("country", "capital", of="code")),
          link(key("Country", "province.country"), "has_province", key("Province", "province.name", "province.country")),
          link(key("Country", "city.country"), "has_city", city("city", "name")),
          link(key("Country", "borders.country1"), "neighbor", key("Country", "borders.country2")),
          link(key("Country", "politics.country"), "dependent_of", key("Country", "politics.dependent")),
          link(key("Country", "encompasses.country"), "encompassed", key("Continent", "encompasses.continent")),
          link(key("Country", "ismember.country"), "is_member", key("Organization", "ismember.organization")),
          link(key("Country", "religion.country"), "believe_in_religion", key("Religion", "religion.name")),
          link(key("Country", "language.country"), "speak_language", key("Language", "language.name")),
          link(key("Country", "ethnicgroup.country"), "belong_to_ethnic_group", key("EthnicGroup", "ethnicgroup.name")))
    things("Continent", "continent.name")
    values("Continent", "continent", ["name"], [("area", "Decimal", "area")])
    things("Province", "province.name", "province.country")
    values("Province", "province", ["name", "country"], [("area", "Decimal", "area"), ("population", "NonNegativeInteger", "population")])
    links("Province", link(key("Province", "province.name", "province.country"), "capital", city("province", "capital", "capprov")))
    things("City", "city.name", "city.province", "city.country")
    values("City", "city", ["name", "province", "country"], [("population", "NonNegativeInteger", "population"), ("latitude", "Decimal", "latitude"),
                                                             ("longitude", "Decimal", "longitude"), ("elevation", "Decimal", "elevation")])
    links("City", *(link(city("located"), "located_at", key(water, f"located.{water.lower()}")) for water in ("River", "Lake", "Sea")),
          link(city("locatedon"), "located_on_island", key("Island", "locatedon.island")))
    things("Organization", "organization.abbreviation")
    values("Organization", "organization", ["abbreviation"], [("name", "String", "name"), ("established", "Date", "established")])
    links("Organization", link(key("Organization", "organization.abbreviation"), "has_headq", city("organization")))
    things("Membership", "ismember.country", "ismember.organization")
    values("Membership", "ismember", ["country", "organization"], [("type", "String", "type")])
    for concept, table, about in (("BelievedBy", "religion", "Religion"), ("SpokenBy", "language", "Language"), ("EthnicProportion", "ethnicgroup", "EthnicGroup")):
        things(concept, f"{table}.name", f"{table}.country")
        values(concept, table, ["name", "country"], [("percent", "Decimal", "percentage")])

    things("River", "river.name")
    values("River", "river", ["name"], [("length", "Decimal", "length")])
    links("River", *(link(key("River", "river.name"), "flows_into", key(water, f"river.{water.lower()}")) for water in ("River", "Lake", "Sea")),
          link(key("River", "riverthrough.river"), "flows_through", key("Lake", "riverthrough.lake")))
    things("Lake", "lake.name")
    values("Lake", "lake", ["name"], [("area", "Decimal", "area"), ("depth", "Decimal", "depth"), ("elevation", "Decimal", "elevation"), ("type", "String", "type")])
    links("Lake", link(key("Lake", "lake.name"), "flows_into", key("River", "lake.river")))
    things("Sea", "sea.name")
    values("Sea", "sea", ["name"], [("depth", "Decimal", "depth")])
    links("Sea", link(key("Sea", "mergeswith.sea1"), "merges_with", key("Sea", "mergeswith.sea2")))
    things("Island", "island.name")
    values("Island", "island", ["name"], [("area", "Decimal", "area"), ("elevation", "Decimal", "elevation"), ("type", "String", "type")])
    links("Island", *(link(key("Island", "islandin.island"), "located_in_water", key(water, f"islandin.{water.lower()}")) for water in ("River", "Lake", "Sea")))
    things("Mountain", "mountain.name")
    things("Volcano", "mountain.name", when="mountain.type == 'volcano'")
    values("Mountain", "mountain", ["name"], [("elevation", "Decimal", "elevation"), ("type", "String", "type")])
    links("Mountain", link(key("Mountain", "mountainonisland.mountain"), "located_on_island", key("Island", "mountainonisland.island")))
    things("Desert", "desert.name")
    values("Desert", "desert", ["name"], [("area", "Decimal", "area")])
    for concept in ("River", "Lake", "Sea", "Island", "Mountain", "Desert"):
        table = f"geo_{concept.lower()}"
        links(concept, link(key(concept, f"{table}.{concept.lower()}"), "located_in", province(table)))
    return {"version": "0.3.0.dev0", "name": "mondial_mapping", "ontology_ref": {"name": "mondial", "iri": "./mondial.ontology.json"},
            "semantic_model_ref": {"name": "mondial"}, "concept_mappings": list(out.values())}


if __name__ == "__main__":
    IDENTIFIED["Volcano"] = IDENTIFIED["Mountain"]  # Only to write its key: in the ontology a volcano is told apart as the mountain it is.
    if len(sys.argv) > 1:
        volcano = IDENTIFIED.pop("Volcano")
        made = ontology(Path(sys.argv[1]))
        IDENTIFIED["Volcano"] = volcano
        (HERE / "ossie" / "mondial.ontology.json").write_text(json.dumps(made, ensure_ascii=False, indent=1) + "\n", "utf-8")
    (HERE / "ossie" / "mondial.mapping.json").write_text(json.dumps(mapping(), ensure_ascii=False, indent=1) + "\n", "utf-8")

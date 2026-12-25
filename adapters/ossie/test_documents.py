"""What is read from Ossie files with no database, and what is said of the rest."""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from adapters.ossie.documents import read_documents, references
from adapters.reading.reading import load

EXAMPLES = Path(__file__).resolve().parents[2] / "examples"
FLIGHTS = EXAMPLES / "ossie" / "flights"


def one(*paths) -> dict:
    read = read_documents(list(paths))
    assert len(read["sets"]) == 1, [found["name"] for found in read["sets"]]
    return read["sets"][0]


def by(items, key="concept"):
    return {item[key]: item for item in items}


class Written(unittest.TestCase):
    """Documents written for a test, in a directory of their own."""

    def setUp(self):
        self.temporary = TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.at = Path(self.temporary.name)

    def write(self, name, body) -> Path:
        path = self.at / name
        path.write_text(body if isinstance(body, str) else json.dumps(body), "utf-8")
        return path


class Examples(unittest.TestCase):
    def test_the_three_together_say_where_each_type_comes_from(self):
        flights = one(FLIGHTS)
        self.assertEqual([file["kind"] for file in flights["files"]], ["ontology", "mapping", "semantic model"])
        self.assertEqual((flights["missing"], flights["problems"]), ([], []))
        runway = by(flights["concepts"])["Runway"]
        self.assertEqual(runway["evaluation"], "written")
        self.assertEqual(runway["identify_by"], ["designator", "airport"])
        self.assertEqual(runway["identifier"]["sources"][0]["table"], "RUNWAY")
        self.assertEqual(runway["identifier"]["sources"][0]["columns"], ["designator", "airport_code"])
        length = by(flights["relationships"], "id")["Runway.length"]
        self.assertEqual(length["sources"][0]["roles"][1], {"concept": "RunwayLength", "columns": ["length"]})
        # Nothing was counted, and nothing says 0.
        self.assertTrue(all(item["count"] is None for item in [*flights["concepts"], *flights["relationships"]]))

    def test_any_one_of_the_three_opens(self):
        ontology = one(FLIGHTS / "flights.ontology.json")
        self.assertEqual(len(ontology["concepts"]), 44)
        self.assertNotIn("written", {item["evaluation"] for item in ontology["concepts"]})
        model = one(FLIGHTS / "flights.semantic_model.json")
        self.assertEqual((len(model["datasets"]), model["concepts"]), (6, []))
        # A mapping names the other two beside it, as it does with a database.
        self.assertEqual(len(one(FLIGHTS / "flights.mapping.json")["files"]), 3)

    def test_a_rule_stands_where_a_mapping_would(self):
        people = one(EXAMPLES / "ossie" / "people")
        derived = [item for item in people["relationships"] if item["derived_by"]]
        self.assertTrue(derived)
        self.assertTrue(all(item["evaluation"] == "written" and not item["sources"] for item in derived))

    def test_a_semantic_model_alone_has_tables_joins_and_metrics(self):
        shop = one(EXAMPLES / "ossie" / "shop")
        sales = by(shop["datasets"], "name")["store_sales"]
        self.assertEqual((sales["source"], sales["query"], sales["primary_key"]), ("tpcds.public.store_sales", False, ["ss_item_sk", "ss_ticket_number"]))
        self.assertEqual(shop["joins"][0]["from_columns"], ["ss_sold_date_sk"])
        self.assertEqual(shop["metrics"][0]["datasets"], ["store_sales"])
        self.assertIn("sales transactions", sales["notes"]["synonyms"])

    def test_a_set_is_known_to_be_the_reading_of_the_same_documents(self):
        for name in ("chinook", "mondial"):
            with self.subTest(name):
                self.assertEqual(one(EXAMPLES / name / "ossie")["digest"], load(EXAMPLES / name / "ossie").digest)

    def test_what_a_mapping_reads_is_what_the_evaluator_would(self):
        reading, served = load(EXAMPLES / "mondial" / "ossie"), one(EXAMPLES / "mondial" / "ossie")
        links = by(served["relationships"], "id")
        for path in reading.link_paths:
            sources = [source for source in links[path.relationship.id]["sources"] if source["table"] == path.dataset]
            wanted = [{"concept": role.concept, "columns": list(dict.fromkeys(leaf.field for leaf in role.leaves))} for role in path.roles]
            self.assertIn(wanted, [source["roles"] for source in sources], path.relationship.id)


class Incomplete(Written):
    ONTOLOGY = {"version": "0.3.0.dev0", "name": "shop", "concepts": [
        {"name": "Order", "type": "EntityType", "identify_by": ["nr"], "relationships": [
            {"name": "nr", "roles": [{"concept": "Integer"}], "multiplicity": "OneToOne", "verbalizes": ["{Order} has {Integer}"]},
            {"name": "by", "roles": [{"concept": "Buyer"}], "verbalizes": ["{Order} is by {Buyer}"]}]},
        {"name": "Buyer", "type": "EntityType", "extends": ["Person"], "relationships": []}]}
    MAPPING = {"version": "0.3.0.dev0", "name": "map", "ontology_ref": {"name": "shop"}, "semantic_model_ref": {"name": "db"}, "concept_mappings": [
        {"concept": "Order", "object_mappings": [{"expression": "orders.id"}], "link_mappings": [
            {"object_mapping": {"expression": "orders.id"}, "children": [{"relationship": "by", "object_mapping": {"concept": "Buyer", "expression": "orders.buyer"}}]}]}]}

    def test_a_mapping_whose_ontology_is_not_there_still_says_what_it_says(self):
        found = one(self.write("m.json", self.MAPPING))
        self.assertEqual(found["missing"], [{"kind": "ontology", "name": "shop"}, {"kind": "semantic model", "name": "db"}])
        self.assertTrue(all(item["named_only"] for item in found["concepts"]))
        link = by(found["relationships"], "id")["Order.by"]
        self.assertEqual([role["concept"] for role in link["roles"]], ["Order", "Buyer"])
        self.assertEqual(link["sources"][0]["columns"], ["id", "buyer"])

    def test_one_wrong_reference_costs_only_itself(self):
        self.write("o.json", self.ONTOLOGY)
        self.write("m.json", self.MAPPING)
        self.write("s.json", {"version": "0.3.0.dev0", "name": "db", "datasets": [{"name": "orders", "source": "public.orders", "fields": [{"name": "id", "expression": {"sql": "id"}}]}],
                              "relationships": [{"name": "gone", "from": "orders", "to": "people", "from_columns": ["b"], "to_columns": ["id"]}]})
        found = one(self.at)
        self.assertEqual({problem["code"] for problem in found["problems"]}, {"extends_no_concept", "mapping_names_no_field", "join_names_no_dataset"})
        self.assertEqual(by(found["concepts"])["Order"]["evaluation"], "written")
        self.assertEqual(by(found["concepts"])["Buyer"]["extends"], [])

    def test_a_file_that_cannot_be_read_does_not_hide_the_others(self):
        self.write("o.json", self.ONTOLOGY)
        self.write("broken.json", "{")
        self.write("settings.json", {"compilerOptions": {}})
        read = read_documents([self.at])
        self.assertEqual([found["name"] for found in read["sets"]], ["shop"])
        # In a directory anything may lie about. Only what could not be read at all is worth saying.
        self.assertEqual([problem["at"] for problem in read["problems"]], ["broken.json"])
        self.assertEqual(read_documents([self.at / "settings.json"])["problems"][0]["code"], "not_an_ossie_document")

    def test_files_are_put_together_only_when_one_names_the_other(self):
        self.write("o.json", self.ONTOLOGY)
        self.write("s.json", {"name": "shop", "datasets": [{"name": "orders", "source": "orders"}]})
        self.assertEqual([[file["kind"] for file in found["files"]] for found in read_documents([self.at])["sets"]], [["ontology"], ["semantic model"]])

    def test_the_older_shapes_are_read(self):
        found = one(self.write("old.json", {"version": "0.1.1", "semantic_model": [{"name": "a", "datasets": [{"name": "t", "source": "t", "fields": [
            {"name": "x", "expression": {"dialects": [{"dialect": "ANSI_SQL", "expression": "x"}]}}]}]}]}))
        self.assertEqual(found["datasets"][0]["fields"][0]["column"], "x")
        self.assertEqual([problem["code"] for problem in found["problems"]], ["another_ossie_version"])

    def test_a_mapping_inside_an_ontology_is_that_ontologys(self):
        inside = {"name": "in", "semantic_model": {"name": "db", "datasets": [{"name": "orders", "source": "orders", "fields": [{"name": "id", "expression": "id"}]}]},
                  "concept_mappings": [{"concept": "Order", "object_mappings": [{"expression": "orders.id"}]}]}
        self.write("a.json", {**self.ONTOLOGY, "ontology_mappings": [inside]})
        self.write("b.json", self.ONTOLOGY)
        found = read_documents([self.at])["sets"]
        self.assertEqual([len(item["files"]) for item in found], [3, 1])


class Expressions(unittest.TestCase):
    def test_what_an_expression_reads(self):
        for written, found in {
            "ORDERS.ID": [("ORDERS", "ID")],
            "EMPLOYEE.MANAGER_ID WHERE (EMPLOYEE.MANAGER_ID IS NOT NULL)": [("EMPLOYEE", "MANAGER_ID")],
            "SUM(sales.price) / COUNT(DISTINCT sales.customer)": [("sales", "price"), ("sales", "customer")],
            "concat(\"My Data\".\"First name\", ' of a.b ')": [("My Data", "First name")],
            "util.fn(t.c)": [("t", "c")],
            "1 + 1": [],
        }.items():
            with self.subTest(written):
                self.assertEqual(references(written), found)


if __name__ == "__main__":
    unittest.main()

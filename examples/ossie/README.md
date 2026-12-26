# Ossie files with no database

The Ossie project's own examples, to open KI on files alone:

```sh
python3 bin/ki open examples/ossie/flights     # an ontology, its mapping and its semantic model
python3 bin/ki open examples/ossie/people      # the same, smaller, with a rule and a filter
python3 bin/ki open examples/ossie/shop        # a semantic model alone: tables, joins and metrics
```

Any one of the files opens by itself too, or several named one after another.

From [apache/ossie](https://github.com/apache/ossie) at `5c13e62`, under the Apache License 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Copyright the Apache Software
Foundation. **Changed:** written as JSON instead of YAML, and a mapping's references end in `.json` (`convert.py`). KI is not part of that project.

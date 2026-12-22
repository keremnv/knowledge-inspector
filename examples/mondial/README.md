# Mondial: an ontology over its own database

The world's countries, cities, rivers, seas and mountains, as a university has kept them since 1998: 49 concepts over 38 tables and 26,904 rows. It is KI's example of an ontology written by someone else, for people to use, with real data under it.

```bash
python3 examples/mondial/prepare.py       # downloads 6 MB, builds a 2 MB database
ki open examples/mondial/data/mondial.sqlite --reading examples/mondial/ossie
```

Then open `/definitions`. From a checkout, `ki` is `python3 bin/ki`.

## Where it is from

- **Mondial**, by Wolfgang May and others, University of Göttingen: <https://www.dbis.informatik.uni-goettingen.de/Mondial/>. Licence: [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). They ask to be cited as: Wolfgang May, *Information Extraction and Integration with Florid: The Mondial Case Study*, Technical Report 131, Universität Freiburg, Institut für Informatik, 1999.
  The page gives the licence in one sentence, for Mondial as a whole. It does not say which files, or name an author for the ontology; RODI's copies carry no terms of their own. That is why the data is downloaded and not kept here.
- **The files used** are those in the [RODI benchmark](https://github.com/chrpin/rodi) at `64ae74b`, folder `data/mondial_rel`: `dump.sql` (SHA-256 `323668e8…`, checked by [prepare.py](prepare.py)) and `ontology.ttl` (SHA-256 `dc9a7a74…`). The figures in them are some years old.
- The database is built on your machine and is not in Git. The two Ossie documents are.

## What was changed

**The database.** The same tables, rows and declared keys, in SQLite. The dump's CHECK rules are left out.

**The ontology** was converted from OWL by Ossie's own tool (`apache-ossie-owl` 0.1.0), run by [convert.py](convert.py). No concept was renamed or left out. Around the converter:

- what Mondial says only by an inverse is written out first, because the converter drops inverses;
- "at most one" is put back where the converter lost it;
- **added, because Ossie needs it and OWL did not say:** how each thing is told apart, from the database's declared keys;
- **added:** a city is in a province (Mondial says it as a restriction, which the converter drops), and a country is an `EncompassedArea` (which follows from Mondial's own definition of that word).

**The mapping** is written by hand in `convert.py`, for this example. The authors of Mondial had no part in it.

## What is not connected, and why

KI says "not connected" for 13 concepts. Three different things are behind it:

- `Religion`, `Language` and `EthnicGroup` have no table with a key. They are names inside other rows, so nothing says which ones there are. Links to them are read, and lead to a name that KI cannot find as a thing.
- `Border`, `Encompassed`, `Estuary`, `Source` and the like do have data. This mapping reads it as links or not at all, not as things.
- `Measurement` and `AnthropoGeographicalThing` only stand over others that are not connected.

## What it is good for looking at

Mondial states its links once, between broad kinds: water flows into water, a geographical thing is located in an area. What is recorded is narrower: 6 kinds of thing are located in provinces, rivers flow into seas, lakes and other rivers. `/definitions` draws what is recorded, and says the broad one when you put `Water` itself on the canvas.

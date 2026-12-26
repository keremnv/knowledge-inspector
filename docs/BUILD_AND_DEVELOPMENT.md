# Build and develop

Run from the project root. Python 3.11+, SQLite 3.37+, Node.js 22.12+ and npm are required to build. The installed application needs Python and SQLite, but no Node.js.

```bash
python3 scripts/build_release.py
python3 scripts/test_installed_wheel.py -v
```

The release builder installs the locked frontend dependencies, builds and verifies the Source bundle, then writes a wheel in `release/`. Test the installed wheel with Chinook:

```bash
python3 examples/chinook/prepare.py --view-copy
python3 -m venv /tmp/ki-test-venv
/tmp/ki-test-venv/bin/pip install --no-deps release/knowledge_inspector-0.1.0-py3-none-any.whl
KI_EXECUTABLE=/tmp/ki-test-venv/bin/ki npx playwright test -c playwright.app.config.ts --workers 1
```

Use `-c playwright.app.config.ts` if using the Playwright command directly. The Source browser suite uses `npx playwright test -c playwright.source.config.ts`; it runs a development frontend and includes real SQLite and mocked HTTP tests. See [engineering evidence](ENGINEERING_EVIDENCE.md) for known failures and scope.

## Running the tests

Python, from the project root (the root `conftest.py` lets folders that each have their own `server.py` be collected in one run):

```bash
python3 -m pytest -q                      # every Python test in the tree
python3 -m pytest -q adapters/source      # the Source read API only
```

Browser tests, with Playwright and a local Chromium:

```bash
npx playwright test                                   # everything (Source and the development pages)
npx playwright test -c playwright.source.config.ts    # Source only
npx playwright test -c playwright.app.config.ts       # the installed application
KI_TEST_WORKERS=2 npx playwright test                 # fewer parallel browsers, when memory is short
```

Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use a system Chrome. Each worker is a browser and, for live tests, a Python source server (about 0.9 GB at peak); the default is two to four workers, depending on free memory. Tests that need pinned Chinook skip themselves until `python3 examples/chinook/prepare.py --view-copy` has run, and the one over Mondial until `python3 examples/mondial/prepare.py` has.

## Checks

```bash
npx tsc --noEmit                          # types
python3 scripts/check_architecture.py     # the boundaries of docs/ARCHITECTURE.md
python3 scripts/check_field_laws.py       # stylesheet sizes, weights and durations come from their scales
```

## Development pages and flags

With the development server (`npm run dev`), `/source` is the workspace. Four more pages are for development. The installed application serves the first two:

| Page | For |
| --- | --- |
| `/controls` | Every panel control in every state, light and dark. `/controls#copy` records every sentence the interface says, what it became and why. `/controls#marks` draws every mark and line of the visual language, to press, drag and open |
| `/definitions` | The definition canvas: what Ossie files define, opened alone (`bin/ki open examples/ossie/flights`, or any of the examples in [examples/ossie](../examples/ossie/README.md)) or over a database with `--reading`. Try `bin/ki open examples/chinook/data/Chinook_Sqlite.sqlite --reading examples/chinook/ossie`; a real ontology over its own database (`python3 examples/mondial/prepare.py`, then `bin/ki open examples/mondial/data/mondial.sqlite --reading examples/mondial/ossie`); or a large one with no database, `bin/ki open examples/npd/ossie` |
| `/sqlite` | A plain, structural table view with its own small server (`adapters/sqlite/server.py`), for looking at components and data on their own |
| `/icon-preview` | The browser tab's icon |

Five features are finished or in progress and hidden for now. Turn one on in a browser as its tests do, for example `localStorage.setItem("ki.source.keepAll", "on")`:

| Flag | Feature |
| --- | --- |
| `ki.source.preciseLookup` | Precise lookup: one column, match case, exact primary key |
| `ki.source.keepAll` | Keep all, while it is reworked |
| `ki.source.folding` | An item that only links two others stands on the line between them (`/definitions`, and the marks page) |
| `ki.source.grooves` | Light on a disc as on a record, faint and gentle (`/definitions`) |
| `ki.source.readingLevel` | The reading level, while its interface is redesigned |

Everything the application keeps in the browser is listed at the top of `src/storage.ts`.

## Continuous integration

GitHub Actions runs two Linux jobs with Python 3.13 and Node.js 22.

- **source** checks the boundaries and field laws, builds the frontend and the wheel, runs the Python suites and the installed-wheel checks, and exercises the installed application in Chromium.
- **browser** runs every browser test, in two halves side by side. The whole suite takes about 12 minutes on two cores.

The Chinook fixture is downloaded and checked against its pinned digest. The wheel is used only inside the runner: the workflow does not upload it or any compiled assets. A failed browser test uploads its trace.

These jobs cover one environment, not the full Python/SQLite or operating-system support range. macOS and Windows remain untested, and bounded reads can report that their query budget was exceeded. One timing-sensitive test (the incoming-reference page time limit) skips itself on hosts too slow to finish a million-row count in 0.1 s, so a hosted runner may report it as skipped. A passing workflow does not clear the separate third-party notice work required before distributing a binary wheel.

## Performance benchmarks

`benchmarks/run_all.sh WHEEL` measures a locally built wheel (distribution size, startup, interactions, working-set growth, Python probes) into `benchmarks/results/`, taking about 15 minutes on an otherwise idle machine. Methodology, results and limits are in the [performance report](PERFORMANCE.md#reproducing); it is not part of CI.

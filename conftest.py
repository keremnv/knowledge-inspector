"""Let the whole tree's Python tests be collected and run in one run.

Several folders each have their own top-level helper modules (adapters/sqlite,
adapters/world and examples/expedition each have a `server.py`), and each test
puts its own folder first on `sys.path` and imports them by bare name
(`from server import ...`), some again inside a test (`import server as plane`).
Python caches a module by name, so the first test collected decided what
`server` meant for every test after it, and the rest failed.

So each test module gets the helpers it named, at import and when its tests run:
- before a test module is imported, the repository's own top-level helper
  modules (not packages such as `adapters.source`, not test modules, not
  third-party or standard modules) are forgotten, so it imports its own;
- once it is imported, the helpers it ended with and its `sys.path` are kept;
- before each of its tests runs, those are put back, so an import inside the
  test finds the same module objects the test module was imported with.
"""
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent
_IMPORTED: dict[str, tuple[dict[str, object], list[str]]] = {}


def _local_helper(name: str, module) -> bool:
    if "." in name or name.startswith(("test_", "conftest")):
        return False
    path = getattr(module, "__file__", None)
    if not path:
        return False
    file = Path(path).resolve()
    # A top-level module of this repository, outside any virtual environment or dependency folder.
    return ROOT in file.parents and not any(part in {".venv", "venv", "node_modules", "site-packages"} for part in file.parts)


def _forget_helpers() -> None:
    for name, module in list(sys.modules.items()):
        if _local_helper(name, module):
            del sys.modules[name]


def pytest_collectstart(collector):
    if isinstance(collector, pytest.Module):
        _forget_helpers()


def pytest_collectreport(report):
    # A test module has just been imported: keep what it imported and the path it imported from.
    if report.fspath and report.fspath.endswith(".py") and report.passed:
        helpers = {name: module for name, module in sys.modules.items() if _local_helper(name, module)}
        _IMPORTED[str(Path(report.fspath).resolve())] = (helpers, list(sys.path))


def pytest_runtest_setup(item):
    imported = _IMPORTED.get(str(Path(item.path).resolve()))
    if not imported:
        return
    helpers, path = imported
    _forget_helpers()
    sys.modules.update(helpers)
    sys.path[:] = path

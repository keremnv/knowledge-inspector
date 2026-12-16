#!/usr/bin/env python3
"""The field laws, checked: in the application's stylesheets a size, a weight or
a duration comes only from its scale.

- `font-size` is `var(--type-<step>)` (src/styles/type.ts), or relative to the
  text it sits in (`em`, `%`, a keyword): a glyph drawn at 0.8em of its line is
  not a step of its own.
- `font-weight` is `var(--weight-<step>)` (src/styles/type.ts), or a keyword.
- A transition or animation duration or delay is `var(--motion-...)`
  (src/styles/motion.ts), or zero.

A declaration that must break a law says why in the comment just before it, or on
its own line: `/* field-laws: allow: <reason> */`. Pages outside the
application's own design (below) are not checked, and say so here.

    python3 scripts/check_field_laws.py      # exit 1 and a list on any breach
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src"

# Not the application's design: each its own page with its own fixed sizes.
OUTSIDE = {
    "src/sqlite/SQLiteTablesPage.css": "the structural SQLite page (/sqlite), a separate page in pixels",
    "src/panels/IconPreview.css": "the icon preview (/icons), a development page",
}

ALLOW = "field-laws: allow:"
DECLARATION = re.compile(r"(?<![\w-])(font-size|font-weight|transition|transition-duration|transition-delay|"
                         r"animation|animation-duration|animation-delay)\s*:\s*([^;}]*)")
VARIABLE = re.compile(r"var\(\s*--[\w-]+\s*(?:,\s*(?:[^()]|\([^()]*\))*)?\)")
LENGTH = re.compile(r"(?<![\w.-])(\d*\.?\d+)(rem|px|pt|pc|vw|vh|ch|ex)\b")
WEIGHT = re.compile(r"(?<![\w.-])\d{3}(?![\w.])")
TIME = re.compile(r"(?<![\w.-])(\d*\.?\d+)(ms|s)\b")


def strip_variables(value: str) -> str:
    """The value with every `var(...)` (fallbacks included) taken out: a fallback
    repeats the scale's value for a page loaded without it, and is not a choice."""
    previous = None
    while previous != value:
        previous, value = value, VARIABLE.sub(" ", value)
    return value


def breaches(path: Path) -> list[str]:
    text = path.read_text(encoding="utf-8")
    found: list[str] = []
    # Comments out of the way, offsets kept, so a law named in prose is not a declaration.
    plain = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S)
    for match in DECLARATION.finditer(plain):
        prop, value = match.group(1), strip_variables(match.group(2))
        if prop == "font-size":
            bad = LENGTH.search(value)
        elif prop == "font-weight":
            bad = WEIGHT.search(value)
        else:
            bad = next((t for t in TIME.finditer(value) if float(t.group(1)) != 0), None)
        if not bad:
            continue
        line_start = text.rfind("\n", 0, match.start()) + 1
        line_end = text.find("\n", match.end())
        before = text[:line_start].rstrip()
        same_line = text[line_start:line_end if line_end >= 0 else None]
        if ALLOW in same_line or (before.endswith("*/") and ALLOW in before[before.rfind("/*"):]):
            continue
        number = text.count("\n", 0, match.start()) + 1
        found.append(f"{path.relative_to(ROOT)}:{number}: {prop}: {match.group(2).strip()}")
    return found


def main() -> int:
    found: list[str] = []
    for path in sorted(SOURCE.rglob("*.css")):
        if str(path.relative_to(ROOT)) in OUTSIDE:
            continue
        found += breaches(path)
    if found:
        print("A size, weight or duration not from its scale (src/styles/type.ts, src/styles/motion.ts);")
        print(f"use the scale, or say why in /* {ALLOW} <reason> */ just before it:")
        print("\n".join(f"  {item}" for item in found))
        return 1
    print("field laws hold: every size, weight and duration in the application's stylesheets is from its scale")
    return 0


if __name__ == "__main__":
    sys.exit(main())

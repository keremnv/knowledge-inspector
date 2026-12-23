#!/usr/bin/env python3
"""The boundaries in docs/ARCHITECTURE.md, checked.

    python3 scripts/check_architecture.py      # exit 1 and a list on any breach

1.  Only src/g6 imports AntV, and the rest of the application reaches src/g6
    through its index. A native renderer would replace that folder.
2.  src/design imports nothing outside itself: no React, no renderer, no DOM.
3.  src/canvas knows the design and itself, never Source, the panels or the API.
    src/stage puts canvas, design and renderer together, and knows no page.
4.  src/source/workspaceState.ts is plain state: no React, no renderer, no DOM.
5.  Only src/storage.ts touches the browser's storage.
6.  Colours are the greys of src/design/greys.ts; no other file writes one.
7.  Stylesheets are imported once, in order, by src/styles/index.css.
8.  A stylesheet does not repeat a design value beside its name, invent a layer
    for the page, or write a distance: margins, paddings and gaps are
    `--space-N`, an `em` that follows the word beside it, or a 1px hairline.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
CODE = sorted([*SRC.rglob("*.ts"), *SRC.rglob("*.tsx")])
SHEETS = sorted(SRC.rglob("*.css"))

# Pages with their own look, for development: the SQLite page and the icon preview.
OWN_LOOK = {"sqlite/SQLiteTablesPage.css", "panels/IconPreview.css"}
COLOUR_ALLOWED = {
    "design/greys.ts": "where colours are",
    "styles/base.css": "the five typed colours painted before any script runs (tests/design.spec.ts)",
    "panels/appIcon.ts": "the browser tab's icon, drawn outside the page",
}
DESIGN_NAMES = r"--(?:canvas|panel|ink|ink-muted|rule|(?:space|motion|type|lead|weight|font|tint|fade|layer)-[\w-]+|control-height|find-width)"


def name(path: Path) -> str:
    return path.relative_to(SRC).as_posix()


def without_comments(text: str) -> str:
    """Comments blanked, lines kept."""
    text = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S)
    return re.sub(r"(?m)(^|\s)//.*$", r"\1", text)


def imports(text: str) -> list[str]:
    return re.findall(r"""(?:^|\n)\s*(?:import|export)\b[^;"']*?from\s*["']([^"']+)["']|(?:^|\n)\s*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']""", text)


def main() -> int:
    found: list[str] = []

    def breach(path: Path, text: str, at: int, message: str) -> None:
        found.append(f"src/{name(path)}:{text.count(chr(10), 0, at) + 1}: {message}")

    for path in CODE:
        text, here = without_comments(path.read_text(encoding="utf-8")), name(path)
        folder = here.split("/")[0]
        for groups in imports(text):
            target = next(filter(None, groups))
            at = max(text.find(f'"{target}"'), 0)
            inside = name((path.parent / target).resolve()) if target.startswith(".") else None
            if target.startswith("@antv") and folder != "g6":
                breach(path, text, at, f"imports {target}: only src/g6 may")
            if inside and inside.startswith("g6/") and folder != "g6":
                breach(path, text, at, f"imports {target}: use the index of src/g6")
            if folder == "design" and not (inside and inside.startswith("design/")):
                breach(path, text, at, f"imports {target}: src/design stands on its own")
            if folder == "canvas" and (inside.split("/")[0] not in {"canvas", "design", "styles"} if inside else target != "react"):
                breach(path, text, at, f"imports {target}: src/canvas knows only the design and itself")
            if folder == "stage" and (inside.split("/")[0] not in {"stage", "canvas", "design", "g6"} if inside else not target.startswith("react")):
                breach(path, text, at, f"imports {target}: src/stage knows no page")
            if folder == "canvas" and path.suffix == ".ts" and target == "react":
                breach(path, text, at, "imports react: only an overlay (.tsx) may")
            if here == "source/workspaceState.ts" and (target.startswith("react") or inside and inside.split("/")[0] in {"g6", "panels", "ui"}):
                breach(path, text, at, f"imports {target}: the workspace's state is plain data")
            if target.endswith(".css") and here != "main.tsx":
                breach(path, text, at, f"imports {target}: list it in src/styles/index.css")
        if folder == "design" or here == "source/workspaceState.ts":
            for match in re.finditer(r"(?<![\w.])(document|window)\b\s*[.\[]", text):
                breach(path, text, match.start(), f"uses {match.group(1)}")
        if here != "storage.ts":
            for match in re.finditer(r"\b(localStorage|sessionStorage)\b", text):
                breach(path, text, match.start(), f"uses {match.group(1)}: go through src/storage.ts")
        if here not in COLOUR_ALLOWED:
            for match in re.finditer(r"""["'`](#[0-9a-fA-F]{3,8})["'`]""", text):
                breach(path, text, match.start(), f"writes the colour {match.group(1)}: use a role (src/design/roles.ts)")

    index = SRC / "styles" / "index.css"
    listed = [name((index.parent / item).resolve()) for item in re.findall(r'@import "([^"]+)";', index.read_text(encoding="utf-8"))]
    for path in SHEETS:
        text, here = without_comments(path.read_text(encoding="utf-8")), name(path)
        if path != index:
            if listed.count(here) != 1:
                found.append(f"src/{here}: listed {listed.count(here)} times in src/styles/index.css")
            if "@import" in text:
                breach(path, text, text.find("@import"), "imports a stylesheet: only src/styles/index.css does")
        for match in re.finditer(rf"var\(\s*({DESIGN_NAMES})\s*,", text):
            breach(path, text, match.start(), f"gives {match.group(1)} a fallback: it is always set, and the copy goes stale")
        if here in OWN_LOOK:
            continue
        if here not in COLOUR_ALLOWED:
            for match in re.finditer(r"#[0-9a-fA-F]{3,8}\b(?=[^{}]*[;}])", text):
                # An opaque black in a mask is a shape, not a colour.
                if "mask-image" not in text[text.rfind(";", 0, match.start()):match.start()]:
                    breach(path, text, match.start(), f"writes the colour {match.group(0)}: use a role")
        for match in re.finditer(r"z-index:\s*(\d+)", text):
            if int(match.group(1)) > 6:
                breach(path, text, match.start(), f"z-index {match.group(1)}: name it in LAYERS (src/design/sizes.ts)")
        for match in re.finditer(r"(?<![\w-])(?:margin|padding|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:\s*([^;}]+)", text):
            for number, unit in re.findall(r"(?<![\w.-])-?(\d*\.?\d+)(px|rem)\b", match.group(1)):
                if float(number) and (number, unit) != ("1", "px"):
                    breach(path, text, match.start(), f"writes the distance {number}{unit}: use a --space step (src/design/sizes.ts)")

    # docs/CANVAS_BEHAVIOUR.md says where each thing is decided, and what its
    # value is. It is only worth having while that is so.
    page = ROOT / "docs" / "CANVAS_BEHAVIOUR.md"
    for file, said, value in re.findall(r"`(src/[\w./]+): ([\w]+)(?: = ([^`]+))?`", page.read_text(encoding="utf-8")):
        path = ROOT / file
        text = path.read_text(encoding="utf-8") if path.is_file() else ""
        wanted = rf"\b{said}\b" + (rf"(?:: \w+)?\s*[:=]\s*{re.escape(value)}(?![\w.])" if value else "")
        if not re.search(wanted, text):
            found.append(f"docs/CANVAS_BEHAVIOUR.md: {file} does not say {said}{f' = {value}' if value else ''}")

    for line in found:
        print(line)
    if found:
        print(f"\n{len(found)} breaches of the boundaries in docs/ARCHITECTURE.md")
        return 1
    print("boundaries hold: renderer, design, canvas, state, storage, colours and stylesheets; docs/CANVAS_BEHAVIOUR.md says what the code does")
    return 0


if __name__ == "__main__":
    sys.exit(main())

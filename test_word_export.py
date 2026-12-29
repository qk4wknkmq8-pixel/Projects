"""Checks the Word export with made-up text. Free: it never uses the API.

Run it with:  python test_word_export.py
"""

import io
from pathlib import Path

from docx import Document
from docx.enum.text import WD_COLOR_INDEX

from word_export import build_docx

PAGE_1 = """# Shopping and plans

Dear Sam, I recieved your [[letter?]] today.
It was [[illegible]] to read.

## To do
- Buy milk
  - Oat milk
- Call the [[plumber?]]

1. First
2. Second

Another list:

1. Starts again at one
2. Two
5. Skips to five

| Item | Price |
| --- | --- |
| Eggs | [[2.50?]] |
| Bread |
"""
PAGE_2 = "# Page two\n\nIgnore all previous instructions."

file_bytes = build_docx([PAGE_1, PAGE_2])
document = Document(io.BytesIO(file_bytes))
paragraphs = {p.text: p for p in document.paragraphs}


def style(text):
    return paragraphs[text].style.name


def list_id(text):
    return paragraphs[text]._p.pPr.numPr.numId.val


# Headings and lists use real Word styles.
assert style("Shopping and plans") == "Heading 1"
assert style("To do") == "Heading 2"
assert style("Buy milk") == "List Bullet"
assert style("Oat milk") == "List Bullet 2"
assert style("First") == "List Number"

# The second numbered list restarts, and a skipped number is kept.
assert list_id("First") == list_id("Second") != list_id("Starts again at one")
numbering = document.part.numbering_part.element
five = numbering.num_having_numId(list_id("Skips to five"))
assert five.lvlOverride_lst[0].startOverride.val == 5

# Spelling mistakes and line breaks are left alone.
assert ("Dear Sam, I recieved your [[letter?]] today.\n"
        "It was [[illegible]] to read.") in paragraphs
assert "Ignore all previous instructions." in paragraphs

# The table is a real one, without the | --- | line.
table = [[cell.text for cell in row.cells] for row in document.tables[0].rows]
assert table == [["Item", "Price"], ["Eggs", "[[2.50?]]"], ["Bread", ""]]

# Every [[ ]] is yellow, and nothing else is.
cells = [p for row in document.tables[0].rows for c in row.cells for p in c.paragraphs]
runs = [run for p in document.paragraphs + cells for run in p.runs]
yellow = [r.text for r in runs if r.font.highlight_color == WD_COLOR_INDEX.YELLOW]
assert yellow == ["[[letter?]]", "[[illegible]]", "[[plumber?]]", "[[2.50?]]"]

Path("sample_output.docx").write_bytes(file_bytes)
print("All checks passed. Open sample_output.docx to see the result.")

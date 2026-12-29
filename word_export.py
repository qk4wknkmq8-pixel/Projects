"""Turns the checked text into a Word document. No internet or API needed."""

import io
import re

from docx import Document
from docx.enum.text import WD_COLOR_INDEX

HEADING = re.compile(r"(#{1,6})\s+(.+)")
BULLET = re.compile(r"(\s*)[-*•]\s+(.+)")
NUMBERED = re.compile(r"(\s*)(\d+)[.)]\s+(.+)")
TABLE_LINE = re.compile(r"\|?(\s*:?-+:?\s*\|)*\s*:?-+:?\s*\|?")  # | --- | --- |


def add_text(paragraph, text):
    """Add text to a paragraph, highlighting every [[...]] in yellow."""
    for part in re.split(r"(\[\[.*?\]\])", text):
        if part:
            run = paragraph.add_run(part)
            if part.startswith("[["):
                run.font.highlight_color = WD_COLOR_INDEX.YELLOW


def list_style(name, indent):
    """Word has three list levels: 'List Bullet', 'List Bullet 2' and '... 3'."""
    level = min(len(indent.expandtabs(4)) // 2, 2) + 1
    return name if level == 1 else f"{name} {level}"


def start_numbering_at(document, style, number):
    """Make a new Word numbered list that starts at the given number."""
    numbering = document.part.numbering_part.element
    style_num_id = document.styles[style].element.pPr.numPr.numId.val
    abstract_id = numbering.num_having_numId(style_num_id).abstractNumId.val
    new_list = numbering.add_num(abstract_id)
    new_list.add_lvlOverride(ilvl=0).add_startOverride(number)
    return new_list.numId


def add_table(document, lines):
    """Turn lines like | a | b | into a real Word table."""
    if len(lines) > 1 and TABLE_LINE.fullmatch(lines[1].strip()):
        del lines[1]  # the | --- | line is only a marker
    rows = []
    for line in lines:
        line = re.sub(r"^\||(?<!\\)\|$", "", line.strip())  # drop the outer bars
        cells = re.split(r"(?<!\\)\|", line)
        rows.append([cell.strip().replace(r"\|", "|") for cell in cells])
    table = document.add_table(len(rows), max(len(row) for row in rows), "Table Grid")
    for r, row in enumerate(rows):
        for c, cell in enumerate(row):
            add_text(table.cell(r, c).paragraphs[0], cell)
    document.add_paragraph()  # keeps two tables in a row from joining up


def add_page(document, text):
    """Add one page of text to the document."""
    # Remove invisible control characters, which Word files cannot contain.
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", text)
    lines = text.splitlines() + [""]  # the last blank line finishes a paragraph
    paragraph, table = [], []  # lines collected so far
    numbering = {}  # list style -> (last number used, Word list id)

    for line in lines:
        is_table = line.strip().startswith("|")
        heading, bullet, numbered = (p.fullmatch(line.rstrip())
                                     for p in (HEADING, BULLET, NUMBERED))

        # Anything other than plain text finishes the current paragraph.
        if paragraph and (not line.strip() or is_table or heading or bullet or numbered):
            add_text(document.add_paragraph(), "\n".join(paragraph))
            paragraph = []
        if table and not is_table:
            add_table(document, table)
            table = []

        if is_table:
            table.append(line)
        elif heading:
            add_text(document.add_heading(level=len(heading[1])), heading[2])
        elif bullet:
            add_text(document.add_paragraph(style=list_style("List Bullet", bullet[1])),
                     bullet[2])
        elif numbered:
            style, number = list_style("List Number", numbered[1]), int(numbered[2])
            last, list_id = numbering.get(style, (None, None))
            if last is None or number != last + 1:  # a new list, or a skipped number
                list_id = start_numbering_at(document, style, number)
            numbering[style] = (number, list_id)
            item = document.add_paragraph(style=style)
            num_pr = item._p.get_or_add_pPr().get_or_add_numPr()
            num_pr.get_or_add_ilvl().val = 0
            num_pr.get_or_add_numId().val = list_id
            add_text(item, numbered[3])
        elif line.strip():
            paragraph.append(line.strip())


def build_docx(pages):
    """Take a list of page texts and return the .docx file as bytes."""
    document = Document()
    for index, text in enumerate(pages):
        if index:
            document.add_page_break()
        add_page(document, text)
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()

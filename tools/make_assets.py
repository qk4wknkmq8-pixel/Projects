"""Draws every picture in the assets folder.

You don't need this to play. Run it only if you want to change the artwork:
    pip install cairosvg
    python tools/make_assets.py
"""

import math
from pathlib import Path

import cairosvg

ASSETS = Path(__file__).resolve().parent.parent / "assets"

RED, BLACK, NAVY, GOLD = "#c4232b", "#1b1b1f", "#22386b", "#e2b33c"
SKIN, HAIR, LINE = "#f3cfa8", "#6b4423", "#2a2020"
SERIF = "font-family='DejaVu Serif, Georgia, serif' font-weight='bold'"

# Each suit is drawn about 1 unit wide, centred on (0, 0).
SUIT_SHAPES = {
    "hearts": "<path d='M0,.5 C-.2,.25 -.5,.05 -.5,-.2 C-.5,-.42 -.35,-.5 -.24,-.5 "
              "C-.1,-.5 0,-.4 0,-.27 C0,-.4 .1,-.5 .24,-.5 C.35,-.5 .5,-.42 .5,-.2 "
              "C.5,.05 .2,.25 0,.5Z'/>",
    "diamonds": "<path d='M0,-.54 Q.16,-.22 .4,0 Q.16,.22 0,.54 Q-.16,.22 -.4,0 "
                "Q-.16,-.22 0,-.54Z'/>",
    "spades": "<path d='M0,-.52 C.2,-.25 .5,-.07 .5,.15 C.5,.33 .37,.4 .25,.4 "
              "C.15,.4 .07,.35 .03,.27 C.04,.4 .08,.46 .16,.5 L-.16,.5 "
              "C-.08,.46 -.04,.4 -.03,.27 C-.07,.35 -.15,.4 -.25,.4 "
              "C-.37,.4 -.5,.33 -.5,.15 C-.5,-.07 -.2,-.25 0,-.52Z'/>",
    "clubs": "<circle cx='0' cy='-.26' r='.24'/><circle cx='-.26' cy='.1' r='.24'/>"
             "<circle cx='.26' cy='.1' r='.24'/><circle cx='0' cy='0' r='.14'/>"
             "<path d='M-.03,0 C-.03,.3 -.06,.44 -.16,.5 L.16,.5 "
             "C.06,.44 .03,.3 .03,0Z'/>",
}

LEFT, MID, RIGHT = 32, 50, 68
PIPS = {
    "2": [(MID, 28), (MID, 112)],
    "3": [(MID, 28), (MID, 70), (MID, 112)],
    "4": [(LEFT, 28), (RIGHT, 28), (LEFT, 112), (RIGHT, 112)],
    "6": [(x, y) for x in (LEFT, RIGHT) for y in (28, 70, 112)],
    "8": [(x, y) for x in (LEFT, RIGHT) for y in (28, 70, 112)] + [(MID, 49), (MID, 91)],
    "9": [(x, y) for x in (LEFT, RIGHT) for y in (28, 56, 84, 112)] + [(MID, 70)],
    "10": [(x, y) for x in (LEFT, RIGHT) for y in (28, 56, 84, 112)] + [(MID, 42), (MID, 98)],
}
PIPS["5"] = PIPS["4"] + [(MID, 70)]
PIPS["7"] = PIPS["6"] + [(MID, 49)]

CHIP_COLOURS = {1: "#8d99a6", 5: "#c4232b", 10: "#2459a8",
                25: "#1f7a43", 100: "#202024", 500: "#6d3596"}


def save(name, width, height, body):
    path = ASSETS / f"{name}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    svg = (f"<svg xmlns='http://www.w3.org/2000/svg' width='{width}' "
           f"height='{height}' viewBox='0 0 {width} {height}'>{body}</svg>")
    cairosvg.svg2png(bytestring=svg.encode(), write_to=str(path))


# ------------------------------------------------------------------- cards

def suit(name, x, y, size, colour=None, flip=False):
    colour = colour or (RED if name in ("hearts", "diamonds") else BLACK)
    turn = "rotate(180)" if flip else ""
    return (f"<g transform='translate({x},{y}) {turn} scale({size})' "
            f"fill='{colour}'>{SUIT_SHAPES[name]}</g>")


def both_ends(half):
    """Draw something at the top, and again upside down at the bottom."""
    return half + f"<g transform='rotate(180 50 70)'>{half}</g>"


def card_paper():
    return ("<rect x='.5' y='.5' width='99' height='139' rx='8' fill='#fffdf8' "
            "stroke='#8f8a80'/>")


def corner(rank, suit_name):
    colour = RED if suit_name in ("hearts", "diamonds") else BLACK
    text = rank if rank == "10" else rank[0].upper()
    squeeze = "textLength='15' lengthAdjust='spacingAndGlyphs'" if rank == "10" else ""
    size = 14 if rank == "10" else 17
    return (f"<text x='11.5' y='19' font-size='{size}' text-anchor='middle' {squeeze} "
            f"fill='{colour}' {SERIF}>{text}</text>" + suit(suit_name, 11.5, 28, 11))


def court_figure(rank, suit_name):
    is_red = suit_name in ("hearts", "diamonds")
    main, trim = (RED, NAVY) if is_red else (NAVY, RED)
    ink = f"stroke='{LINE}' stroke-width='.8' stroke-linejoin='round'"

    robe = (f"<path d='M24,70 L24,60 C28,51 38,48 42,46 L58,46 C62,48 72,51 76,60 "
            f"L76,70Z' fill='{main}' {ink}/>"
            f"<path d='M28,70 L31,55 M35,70 L37,51 M65,70 L63,51 M72,70 L69,55' "
            f"stroke='{GOLD}' stroke-width='1.6'/>"
            f"<path d='M43,46 L57,46 L60,70 L40,70Z' fill='{GOLD}' {ink}/>"
            f"<path d='M50,52 L54,58 L50,64 L46,58Z' fill='{trim}'/>"
            f"<path d='M40,45 Q50,54 60,45 L61,49 Q50,59 39,49Z' fill='#fff' {ink}/>")
    face = (f"<ellipse cx='50' cy='34' rx='8' ry='10' fill='{SKIN}' {ink}/>"
            f"<circle cx='47' cy='33' r='1' fill='{LINE}'/>"
            f"<circle cx='53' cy='33' r='1' fill='{LINE}'/>"
            f"<path d='M50,34 L49,37.5 L50.5,37.5' fill='none' stroke='{LINE}' "
            f"stroke-width='.7'/>")
    mouth = f"<path d='M48,40 Q50,41.5 52,40' fill='none' stroke='{RED}' stroke-width='1.1'/>"

    if rank == "king":
        hair = f"<path d='M40,25 L60,25 L62,42 L38,42Z' fill='{HAIR}' {ink}/>"
        front = (f"<path d='M42,36 Q46,39 50,38 Q54,39 58,36 Q59,47 50,52 Q41,47 42,36Z' "
                 f"fill='{HAIR}' {ink}/>" + mouth +
                 f"<path d='M40,26 L38,16 L44.5,20 L50,14 L55.5,20 L62,16 L60,26Z' "
                 f"fill='{GOLD}' {ink}/><circle cx='50' cy='22.5' r='1.7' fill='{trim}'/>")
        prop = (f"<path d='M69.5,24 L71,20 L72.5,24 L72.5,50 L69.5,50Z' fill='#d9dee4' {ink}/>"
                f"<rect x='66' y='50' width='10' height='2.6' fill='{GOLD}' {ink}/>"
                f"<rect x='69.6' y='52.6' width='2.8' height='8' fill='{HAIR}' {ink}/>")
    elif rank == "queen":
        hair = (f"<path d='M50,21 C36,21 38,36 35,49 Q42,53 45,46 L55,46 "
                f"Q58,53 65,49 C62,36 64,21 50,21Z' fill='#b5762a' {ink}/>")
        front = mouth + (f"<path d='M42,27 Q50,20 58,27' fill='none' stroke='#b5762a' "
                         f"stroke-width='4'/>"
                         f"<path d='M42,23 L41,16 L46,19 L50,14 L54,19 L59,16 L58,23 "
                         f"Q50,20 42,23Z' fill='{GOLD}' {ink}/>")
        petals = "".join(
            f"<circle cx='{70 + 3 * math.cos(a):.1f}' cy='{42 + 3 * math.sin(a):.1f}' "
            f"r='2.4' fill='{trim if is_red else RED}'/>"
            for a in (i * math.tau / 5 for i in range(5)))
        prop = (f"<path d='M70,42 Q71,52 68,60' fill='none' stroke='#2f7d43' "
                f"stroke-width='1.6'/>{petals}<circle cx='70' cy='42' r='2' fill='{GOLD}'/>")
    else:
        hair = f"<path d='M41,24 L59,24 L61,43 Q56,45 55,40 L45,40 Q44,45 39,43Z' fill='#c98f35' {ink}/>"
        front = mouth + (f"<path d='M39,27 Q38,17 50,17 Q62,17 61,27 Q50,22 39,27Z' "
                         f"fill='{trim}' {ink}/>"
                         f"<path d='M58,20 Q66,12 73,18 Q66,18 60,24Z' fill='{GOLD}' {ink}/>")
        prop = (f"<path d='M70.5,30 L70.5,62' stroke='{HAIR}' stroke-width='2.2'/>"
                f"<path d='M70.5,24 L74,33 L70.5,37 L67,33Z' fill='#d9dee4' {ink}/>")
    return robe + hair + face + front + prop + suit(suit_name, 31, 24, 12)


def card_face(rank, suit_name):
    body = card_paper() + both_ends(corner(rank, suit_name))
    if rank == "ace":
        return body + suit(suit_name, 50, 70, 50)
    if rank in ("jack", "queen", "king"):
        frame = ("<rect x='22' y='11' width='56' height='118' fill='#fdf3da' "
                 f"stroke='{NAVY}' stroke-width='1'/>")
        belt = f"<rect x='24' y='68.4' width='52' height='3.2' fill='{GOLD}' stroke='{LINE}' stroke-width='.6'/>"
        return body + frame + both_ends(court_figure(rank, suit_name)) + belt
    return body + "".join(suit(suit_name, x, y, 19, flip=y > 70) for x, y in PIPS[rank])


def card_back():
    lattice = "".join(
        f"<path d='M{x},{y - 6} L{x + 5},{y} L{x},{y + 6} L{x - 5},{y}Z'/>"
        for row, y in enumerate(range(17, 128, 6))
        for x in range(15 if row % 2 == 0 else 20, 89, 10))
    return (card_paper() +
            "<rect x='7' y='7' width='86' height='126' rx='4' fill='#8e1b25'/>"
            f"<g fill='none' stroke='#e7b9a8' stroke-width='.7'>{lattice}</g>"
            "<rect x='7' y='7' width='86' height='126' rx='4' fill='none' "
            "stroke='#8e1b25' stroke-width='4'/>"
            "<circle cx='50' cy='70' r='17' fill='#8e1b25' stroke='#f3d9c9' stroke-width='1.5'/>"
            + suit("spades", 50, 69, 18, "#f3d9c9"))


# ------------------------------------------------------------------- chips

def chip(value):
    """A chip 100 units across, centred on (50, 50)."""
    colour = CHIP_COLOURS[value]
    edge = "".join(
        f"<path d='M43,2.6 A48,48 0 0 1 57,2.6 L55,15 A36,36 0 0 0 45,15Z' "
        f"fill='#f7f3ea' transform='rotate({angle} 50 50)'/>"
        for angle in range(0, 360, 45))
    size = {1: 34, 2: 30, 3: 23}[len(str(value))]
    return (f"<ellipse cx='50' cy='52' rx='48' ry='47.5' fill='#000' opacity='.45'/>"
            f"<circle cx='50' cy='50' r='47.5' fill='{colour}' stroke='#000' stroke-opacity='.4' stroke-width='1'/>"
            f"{edge}<circle cx='50' cy='50' r='35' fill='{colour}' stroke='#f7f3ea' "
            f"stroke-width='1.5' stroke-dasharray='4 3'/>"
            f"<circle cx='50' cy='50' r='29' fill='#f7f3ea'/>"
            f"<text x='50' y='{50 + size * .36}' font-size='{size}' text-anchor='middle' "
            f"fill='{colour}' {SERIF}>{value}</text>")


# ------------------------------------------------------------------- table

GRADIENTS = """<defs>
<radialGradient id='felt' gradientUnits='userSpaceOnUse' cx='550' cy='240' r='620'>
<stop offset='0' stop-color='#1f8a57'/><stop offset='.6' stop-color='#136440'/>
<stop offset='1' stop-color='#0a3b26'/></radialGradient>
<linearGradient id='wood' x1='0' y1='0' x2='0' y2='1'>
<stop offset='0' stop-color='#5d3218'/><stop offset='1' stop-color='#8a5027'/></linearGradient>
<linearGradient id='gold' x1='0' y1='0' x2='0' y2='1'>
<stop offset='0' stop-color='#f5dc97'/><stop offset='1' stop-color='#c8963a'/></linearGradient>
<linearGradient id='goldlight' x1='0' y1='0' x2='0' y2='1'>
<stop offset='0' stop-color='#fff0c0'/><stop offset='1' stop-color='#dfb257'/></linearGradient>
</defs>"""

TABLE_EDGE = ("M32,-20 L1068,-20 L1068,170 C1068,450 840,590 550,590 "
              "C260,590 32,450 32,170Z")

# Letters that need less room than the rest, as a share of the usual spacing.
NARROW = {" ": .6, "I": .6, "J": .65, "s": .8}


def arc_text(text, radius, size, colour, spacing):
    """Lettering that curves along the table, like a real layout."""
    centre_x, centre_y = 550, -520
    widths = [spacing * NARROW.get(letter, 1) for letter in text]
    letters = []
    position = -sum(widths) / 2
    for letter, width in zip(text, widths):
        angle = -(position + width / 2) / radius
        position += width
        x = centre_x - radius * math.sin(angle)
        y = centre_y + radius * math.cos(angle)
        letters.append(f"<text transform='translate({x:.1f},{y:.1f}) "
                       f"rotate({math.degrees(angle):.2f})' font-size='{size}' "
                       f"text-anchor='middle' fill='{colour}' {SERIF}>{letter}</text>")
    return "".join(letters)


def dealer_tray():
    colours = list(CHIP_COLOURS.values())
    body = "<rect x='385' y='-10' width='330' height='50' rx='8' fill='#24140b' stroke='#b88a3d' stroke-width='2'/>"
    for column, colour in enumerate(colours):
        x = 399 + column * 51
        for i in range(8):
            shade = "#f7f3ea" if i % 4 == 2 else colour
            body += (f"<rect x='{x + i * 5.6:.1f}' y='3' width='4.8' height='29' rx='1.5' "
                     f"fill='{shade}' stroke='#000' stroke-opacity='.45' stroke-width='.5'/>")
    return body


def card_shoe():
    return ("<g transform='rotate(8 950 85)'>"
            "<rect x='890' y='22' width='128' height='150' rx='12' fill='#1c1614' "
            "stroke='#4b3b33' stroke-width='3'/>"
            f"<g transform='translate(904,28)'>{card_back()}</g>"
            "<path d='M890,120 L1018,120 L1018,160 Q1018,172 1006,172 L902,172 "
            "Q890,172 890,160Z' fill='#2a201c' stroke='#4b3b33' stroke-width='2'/></g>")


def table():
    return (GRADIENTS + "<rect width='1100' height='720' fill='#17100d'/>"
            f"<path d='{TABLE_EDGE}' fill='#000' opacity='.5' transform='translate(0,10)'/>"
            f"<path d='{TABLE_EDGE}' fill='url(#felt)' stroke='url(#wood)' stroke-width='30'/>"
            f"<path d='{TABLE_EDGE}' fill='none' stroke='#b88a3d' stroke-width='2' "
            "transform='translate(550,0) scale(.965,.965) translate(-550,0)'/>"
            + dealer_tray() + card_shoe()
            + arc_text("BLACKJACK PAYS 3 TO 2", 782, 27, "#e8c263", 24)
            + arc_text("DEALER MUST STAND ON ALL 17s", 812, 14, "#d3e6d6", 15) +
            "<circle cx='550' cy='522' r='42' fill='#000' fill-opacity='.15' stroke='#e8c263' stroke-width='3'/>"
            "<circle cx='550' cy='522' r='36' fill='none' stroke='#e8c263' stroke-width='1'/>"
            f"<text x='550' y='528' font-size='16' text-anchor='middle' fill='#e8c263' {SERIF}>BET</text>")


def lobby():
    fan = "".join(
        f"<g transform='translate(290,285) rotate({angle}) translate(-55,-195) scale(1.1)'>"
        f"{card_face(rank, suit_name)}</g>"
        for angle, rank, suit_name in ((-27, "10", "diamonds"), (-9, "jack", "clubs"),
                                       (9, "queen", "hearts"), (27, "ace", "spades")))
    return (GRADIENTS + "<rect width='1100' height='720' fill='#17100d'/>"
            "<rect x='10' y='10' width='1080' height='700' rx='22' fill='url(#felt)' "
            "stroke='url(#wood)' stroke-width='20'/>"
            "<rect x='25' y='25' width='1050' height='670' rx='12' fill='none' "
            "stroke='#b88a3d' stroke-width='2'/>" + fan +
            "<rect x='600' y='105' width='450' height='500' rx='16' fill='#1a100b' "
            "fill-opacity='.82' stroke='#b88a3d' stroke-width='2'/>")


def button(fill, stroke):
    return (GRADIENTS + f"<rect x='1' y='1' width='122' height='38' rx='19' "
            f"fill='{fill}' stroke='{stroke}' stroke-width='1.5'/>")


def main():
    for rank in [*PIPS, "jack", "queen", "king", "ace"]:
        for suit_name in SUIT_SHAPES:
            save(f"cards/{rank}_{suit_name}", 100, 140, card_face(rank, suit_name))
    save("cards/back", 100, 140, card_back())

    for value in CHIP_COLOURS:
        for style, size, opacity in (("", 68, 1), ("_off", 68, .3), ("_small", 54, 1)):
            save(f"chips/{value}{style}", size, size,
                 f"<g transform='scale({size / 100})' opacity='{opacity}'>{chip(value)}</g>")

    save("ui/table", 1100, 720, table())
    save("ui/lobby", 1100, 720, lobby())
    save("ui/button", 124, 40, button("url(#gold)", "#8a6420"))
    save("ui/button_hover", 124, 40, button("url(#goldlight)", "#8a6420"))
    save("ui/button_off", 124, 40, button("#3a2f28", "#54463c"))
    save("ui/badge", 46, 46, "<circle cx='23' cy='23' r='21' fill='#1a100b' "
         "stroke='#e8c263' stroke-width='2'/>")
    save("ui/banner", 640, 104, "<rect x='1.5' y='1.5' width='637' height='101' rx='24' "
         "fill='#1a100b' stroke='#e8c263' stroke-width='2'/>")


if __name__ == "__main__":
    main()

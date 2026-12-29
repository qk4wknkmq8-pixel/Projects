"""Sizes, colours and fonts shared by every screen."""

WIDTH, HEIGHT = 1100, 720
CENTRE_X = WIDTH // 2

CARD_WIDTH, CARD_HEIGHT = 100, 140

CHIP_VALUES = [1, 5, 10, 25, 100, 500]

BACKGROUND = "#17100d"
CREAM = "#f6efdc"
GOLD = "#e3bd62"
MUTED = "#b9aa8d"
INK = "#2a1a08"
DISABLED = "#8b8174"

TITLE_FONT = ("Georgia", 44, "bold")
HEADING_FONT = ("Georgia", 22, "bold")
BANNER_FONT = ("Georgia", 24, "bold")
BODY_FONT = ("Helvetica", 14)
BOLD_FONT = ("Helvetica", 14, "bold")
SMALL_FONT = ("Helvetica", 12)


def money(amount):
    return f"£{amount:,}"

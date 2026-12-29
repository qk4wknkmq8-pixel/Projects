"""Loads the pictures in the assets folder."""

import tkinter as tk
from pathlib import Path

ASSETS = Path(__file__).resolve().parent.parent / "assets"


class Images:
    """Loads each picture once and keeps it, because tkinter shows a blank
    space if Python throws the image object away."""

    def __init__(self):
        self._loaded = {}

    def get(self, name):
        if name not in self._loaded:
            self._loaded[name] = tk.PhotoImage(file=str(ASSETS / f"{name}.png"))
        return self._loaded[name]

    def card(self, card):
        return self.get(f"cards/{card.rank}_{card.suit}".lower())

    def card_back(self):
        return self.get("cards/back")

    def chip(self, value, style=""):
        """style is "" for the rack, "_off" for faded, "_small" for a bet."""
        return self.get(f"chips/{value}{style}")

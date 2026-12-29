"""The first screen: enter a name and see the leaderboard."""

import tkinter as tk

from game.player import STARTING_CHIPS
from gui import theme
from gui.widgets import CanvasButton


class StartScreen(tk.Canvas):
    MAX_NAME = 14
    ROWS = 8
    LEFT_X = 290                             # centre of the left-hand side
    RANK_X, NAME_X, SCORE_X = 640, 680, 1010  # leaderboard columns

    def __init__(self, parent, images, leaderboard, on_play, last_run=None):
        super().__init__(parent, width=theme.WIDTH, height=theme.HEIGHT,
                         bg=theme.BACKGROUND, highlightthickness=0)
        self.images = images
        self.leaderboard = leaderboard
        self.on_play = on_play
        self.last_run = last_run  # the Player who has just finished, if any

        self.create_image(0, 0, anchor="nw", image=images.get("ui/lobby"))
        self._build_name_form()
        self._build_leaderboard()

    def _build_name_form(self):
        self.create_text(self.LEFT_X, 330, text="Blackjack", fill=theme.CREAM,
                         font=theme.TITLE_FONT)
        self.create_text(self.LEFT_X, 392, text=self._intro_text(), width=440,
                         justify="center", fill=theme.CREAM, font=theme.BODY_FONT)

        self.create_text(self.LEFT_X, 452, text="Your name", fill=theme.GOLD,
                         font=theme.BOLD_FONT)
        limit = (self.register(lambda text: len(text) <= self.MAX_NAME), "%P")
        self.name_entry = tk.Entry(self, width=18, justify="center", relief="flat",
                                   bg=theme.CREAM, fg=theme.INK,
                                   insertbackground=theme.INK,
                                   font=("Helvetica", 18), validate="key",
                                   validatecommand=limit)
        self.create_window(self.LEFT_X, 488, window=self.name_entry, height=40)
        if self.last_run:
            self.name_entry.insert(0, self.last_run.name)
        self.name_entry.bind("<Return>", lambda event: self.play())
        self.name_entry.focus_set()

        self.play_button = CanvasButton(self, self.images, self.LEFT_X, 546,
                                        "Play", self.play)
        self.error_text = self.create_text(self.LEFT_X, 588, fill="#ffb4a2",
                                           font=theme.BODY_FONT)

    def _intro_text(self):
        run = self.last_run
        if run is None:
            return (f"You start with {theme.money(STARTING_CHIPS)}. "
                    "How high can you take it?")
        ending = (f"cashed out with {theme.money(run.chips)}" if run.chips
                  else "ran out of chips")
        rank = self.leaderboard.rank_of(run.name)
        return (f"You {ending}. Your best this run was {theme.money(run.best)}.\n"
                f"You're number {rank} on the leaderboard.")

    def _build_leaderboard(self):
        self.create_text(825, 150, text="Leaderboard", fill=theme.GOLD,
                         font=theme.HEADING_FONT)
        self.create_text(825, 184, fill=theme.MUTED, font=theme.SMALL_FONT,
                         text=f"Most money reached from {theme.money(STARTING_CHIPS)}")

        ranking = self.leaderboard.ranking()[:self.ROWS]
        if not ranking:
            self.create_text(825, 350, text="No scores yet. Be the first!",
                             fill=theme.CREAM, font=theme.BODY_FONT)

        current = self.last_run.name.casefold() if self.last_run else None
        for i, (name, best) in enumerate(ranking):
            y = 234 + i * 44
            colour = theme.GOLD if name.casefold() == current else theme.CREAM
            style = {"fill": colour, "font": theme.BOLD_FONT}
            self.create_text(self.RANK_X, y, anchor="w", text=i + 1, **style)
            self.create_text(self.NAME_X, y, anchor="w", text=name, **style)
            self.create_text(self.SCORE_X, y, anchor="e", text=theme.money(best), **style)

    def play(self):
        name = " ".join(self.name_entry.get().split())
        if name:
            self.on_play(name)
        else:
            self.itemconfig(self.error_text, text="Enter your name to play")

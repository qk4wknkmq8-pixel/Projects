"""The main window. It swaps between the start screen and the table."""

import tkinter as tk

from game.leaderboard import Leaderboard
from game.player import Player
from gui import theme
from gui.images import Images
from gui.start_screen import StartScreen
from gui.table_screen import TableScreen


class BlackjackApp(tk.Tk):
    def __init__(self, leaderboard=None):
        super().__init__()
        self.title("Blackjack")
        self.configure(bg=theme.BACKGROUND)
        self.resizable(False, False)

        self.images = Images()
        self.leaderboard = leaderboard or Leaderboard()
        self.screen = None
        self.show_start()

    def show_start(self, last_run=None):
        self._show(StartScreen(self, self.images, self.leaderboard,
                               on_play=self.start_run, last_run=last_run))

    def start_run(self, name):
        self._show(TableScreen(self, self.images, Player(name), self.leaderboard,
                               on_finish=self.show_start))

    def _show(self, screen):
        if self.screen:
            self.screen.destroy()
        self.screen = screen
        self.screen.pack()

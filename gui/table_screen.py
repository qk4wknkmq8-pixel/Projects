"""The blackjack table: turns clicks into moves and shows what happened."""

import tkinter as tk

from game.round import Phase, Round
from gui import theme
from gui.table_view import Banner, BetView, HandView
from gui.widgets import CanvasButton, ChipButton


class TableScreen(tk.Canvas):
    DEAL_MS = 320      # pause between cards
    DEALER_MS = 750    # pause before each dealer move

    def __init__(self, parent, images, player, leaderboard, on_finish):
        super().__init__(parent, width=theme.WIDTH, height=theme.HEIGHT,
                         bg=theme.BACKGROUND, highlightthickness=0)
        self.images = images
        self.player = player
        self.leaderboard = leaderboard
        self.on_finish = on_finish

        self.round = None        # None while the player is betting
        self.busy = False        # True while cards are moving

        self.create_image(0, 0, anchor="nw", image=images.get("ui/table"))
        self.dealer_hand = HandView(self, images, top=56)
        self.player_hand = HandView(self, images, top=314)
        self.bet_view = BetView(self, images)
        self.banner = Banner(self, images)
        self._build_info()
        self._build_chips()
        self._build_buttons()
        self._bind_keys()
        self.refresh()

    # ---- setup

    def _build_info(self):
        self.create_text(34, 630, anchor="w", text=self.player.name,
                         fill=theme.CREAM, font=theme.BOLD_FONT)
        self.chips_text = self.create_text(34, 660, anchor="w", fill=theme.GOLD,
                                           font=theme.HEADING_FONT)
        self.best_text = self.create_text(34, 690, anchor="w", fill=theme.MUTED,
                                          font=theme.SMALL_FONT)

    def _build_chips(self):
        self.chip_buttons = [
            ChipButton(self, self.images, 332 + i * 76, 662, value, self.place_chip)
            for i, value in enumerate(theme.CHIP_VALUES)
        ]

    def _build_buttons(self):
        left, right, upper, lower = 878, 1012, 638, 686

        def button(x, y, text, command):
            return CanvasButton(self, self.images, x, y, text, command)

        self.deal_button = button(left, upper, "Deal", self.deal)
        self.clear_button = button(right, upper, "Clear bet", self.clear_bet)
        self.rebet_button = button(left, lower, "Same bet", self.repeat_bet)
        self.cash_out_button = button(right, lower, "Cash out", self.finish_run)

        self.hit_button = button(left, upper, "Hit", self.hit)
        self.stand_button = button(right, upper, "Stand", self.stand)
        self.double_button = button(left, lower, "Double", self.double)

    def _bind_keys(self):
        keys = {"h": self.hit_button, "s": self.stand_button,
                "d": self.double_button, "Return": self.deal_button}
        for key, button in keys.items():
            self.bind(f"<{key}>", lambda event, b=button: b.press())
            if len(key) == 1:  # still works with caps lock on
                self.bind(f"<{key.upper()}>", lambda event, b=button: b.press())
        self.focus_set()

    # ---- betting

    def place_chip(self, value):
        self._clear_table()
        self.player.add_to_bet(value)
        self.refresh()

    def repeat_bet(self):
        self._clear_table()
        self.player.clear_bet()
        self.player.add_to_bet(self.player.last_bet)
        self.refresh()

    def clear_bet(self):
        self.player.clear_bet()
        self.refresh()

    def _clear_table(self):
        self.dealer_hand.clear()
        self.player_hand.clear()
        self.banner.hide()

    # ---- playing

    def deal(self):
        self.player.lock_bet()
        self.round = Round()
        self.busy = True
        self.refresh()

        mine, dealers = self.round.player.cards, self.round.dealer.cards
        self._deal_cards([
            (self.player_hand, mine[0], True),
            (self.dealer_hand, dealers[0], True),
            (self.player_hand, mine[1], True),
            (self.dealer_hand, dealers[1], False),
        ])

    def _deal_cards(self, waiting):
        """Deal the first waiting card, then come back for the next one."""
        if not waiting:
            self.busy = False
            self.player_hand.show_score(self.round.player.value)
            self.dealer_hand.show_score(self.round.dealer.cards[0].value)
            self._next_step()
            return
        hand_view, card, face_up = waiting[0]
        hand_view.add_card(card, face_up)
        self.after(self.DEAL_MS, self._deal_cards, waiting[1:])

    def hit(self):
        self.round.hit()
        self._show_new_player_card()

    def double(self):
        self.player.double_bet()
        self.round.double()
        self._show_new_player_card()

    def stand(self):
        self.round.stand()
        self._next_step()

    def _show_new_player_card(self):
        self.player_hand.add_card(self.round.player.cards[-1])
        self.player_hand.show_score(self.round.player.value)
        self._next_step()

    def _next_step(self):
        """Carry on from whichever phase the round has reached."""
        self.refresh()
        if self.round.phase is Phase.DEALER:
            self.after(self.DEALER_MS, self._dealer_turn, True)
        elif self.round.phase is Phase.OVER:
            self.after(self.DEAL_MS, self._end_round)

    def _reveal_dealer(self):
        self.dealer_hand.reveal(1, self.round.dealer.cards[1])
        self.dealer_hand.show_score(self.round.dealer.value)

    def _dealer_turn(self, first=False):
        if first:
            self._reveal_dealer()
            self.after(self.DEALER_MS, self._dealer_turn)
        elif self.round.dealer_step():
            self.dealer_hand.add_card(self.round.dealer.cards[-1])
            self.dealer_hand.show_score(self.round.dealer.value)
            self.after(self.DEALER_MS, self._dealer_turn)
        else:
            self._end_round()

    def _end_round(self):
        self._reveal_dealer()
        bet = self.player.bet
        payout = self.round.payout(bet)
        profit = payout - bet
        message = self.round.message
        if profit > 0:
            message += f"  +{theme.money(profit)}"

        self.player.settle(payout)
        self.leaderboard.record(self.player.name, self.player.best)
        self.round = None

        if self.player.is_broke:
            message += "\nYou're out of chips"
        self.banner.show(message)
        self.refresh()

    def finish_run(self):
        self.player.clear_bet()
        self.leaderboard.record(self.player.name, self.player.best)
        self.on_finish(self.player)

    # ---- display

    def refresh(self):
        """Make the text, chips and buttons match the state of the game."""
        player = self.player
        self.itemconfig(self.chips_text, text=f"Chips  {theme.money(player.chips)}")
        self.itemconfig(self.best_text, text=f"Best this run  {theme.money(player.best)}")
        self.bet_view.show(player.bet)

        betting = self.round is None
        for chip in self.chip_buttons:
            chip.set_enabled(betting and chip.value <= player.chips)

        for button in (self.deal_button, self.clear_button,
                       self.rebet_button, self.cash_out_button):
            button.set_visible(betting)
        self.deal_button.set_enabled(player.bet > 0)
        self.clear_button.set_enabled(player.bet > 0)
        self.rebet_button.set_enabled(
            0 < player.last_bet <= player.chips + player.bet)

        for button in (self.hit_button, self.stand_button, self.double_button):
            button.set_visible(not betting)
        my_turn = (not betting and not self.busy
                   and self.round.phase is Phase.PLAYER)
        self.hit_button.set_enabled(my_turn)
        self.stand_button.set_enabled(my_turn)
        self.double_button.set_enabled(
            my_turn and self.round.can_double and player.chips >= player.bet)

        cash_out_text = "Finish" if player.is_broke else "Cash out"
        self.itemconfig(self.cash_out_button.label, text=cash_out_text)

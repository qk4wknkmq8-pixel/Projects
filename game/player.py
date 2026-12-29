"""The player's money during one run."""

STARTING_CHIPS = 100


class Player:
    """One run: starts at £100 and ends when the chips are gone or cashed out."""

    def __init__(self, name):
        self.name = name
        self.chips = STARTING_CHIPS
        self.best = STARTING_CHIPS  # the most held at any point in this run
        self.bet = 0
        self.last_bet = 0

    @property
    def is_broke(self):
        return self.chips == 0 and self.bet == 0

    def add_to_bet(self, amount):
        if amount > self.chips:
            raise ValueError("Not enough chips")
        self.chips -= amount
        self.bet += amount

    def clear_bet(self):
        self.chips += self.bet
        self.bet = 0

    def lock_bet(self):
        """Remember the opening bet so that it can be repeated next round."""
        self.last_bet = self.bet

    def double_bet(self):
        self.add_to_bet(self.bet)

    def settle(self, payout):
        self.chips += payout
        self.bet = 0
        self.best = max(self.best, self.chips)

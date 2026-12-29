from enum import Enum, auto
from game.cards import Deck, Hand

DEALER_STANDS_ON = 17

class Phase(Enum):
    PLAYER = auto()
    DEALER = auto()
    OVER = auto()

class Outcome(Enum):
    BLACKJACK = auto()
    WIN = auto()
    PUSH = auto()
    LOSE = auto()

class Round:
    def __init__(self, deck=None):
        self.deck = deck or Deck()
        self.player = Hand()
        self.dealer = Hand()
        for _ in range(2):
            self.player.add(self.deck.deal())
            self.dealer.add(self.deck.deal())
        has_blackjack = self.player.is_blackjack or self.dealer.is_blackjack
        self.phase = Phase.OVER if has_blackjack else Phase.PLAYER

    @property
    def can_double(self):
        return self.phase is Phase.PLAYER and len(self.player.cards) == 2

    def hit(self):
        self.player.add(self.deck.deal())
        if self.player.is_bust:
            self.phase = Phase.OVER
        elif self.player.value == 21:
            self.phase = Phase.DEALER

    def stand(self):
        self.phase = Phase.DEALER

    def double(self):
        self.hit()
        if self.phase is Phase.PLAYER:
            self.stand()

    def dealer_step(self):
        if self.dealer.value < DEALER_STANDS_ON:
            self.dealer.add(self.deck.deal())
            return True
        self.phase = Phase.OVER
        return False

    @property
    def outcome(self):
        player, dealer = self.player, self.dealer
        if player.is_bust:
            return Outcome.LOSE
        if player.is_blackjack and not dealer.is_blackjack:
            return Outcome.BLACKJACK
        if dealer.is_blackjack and not player.is_blackjack:
            return Outcome.LOSE
        if dealer.is_bust or player.value > dealer.value:
            return Outcome.WIN
        if player.value == dealer.value:
            return Outcome.PUSH
        return Outcome.LOSE

    @property
    def message(self):
        if self.player.is_bust:
            return "Bust! Dealer wins"
        if self.outcome is Outcome.BLACKJACK:
            return "Blackjack!"
        if self.outcome is Outcome.PUSH:
            return "Push. Bet returned"
        if self.outcome is Outcome.LOSE:
            return "Dealer has blackjack" if self.dealer.is_blackjack else "Dealer wins"
        return "Dealer busts. You win!" if self.dealer.is_bust else "You win!"

    def payout(self, bet):
        return {
            Outcome.BLACKJACK: bet + bet * 3 // 2,  
            Outcome.WIN: bet * 2,
            Outcome.PUSH: bet,
            Outcome.LOSE: 0,
        }[self.outcome]

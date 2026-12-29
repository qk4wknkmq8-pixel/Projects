"""Draws what is on the felt: cards, scores, the bet and the result banner."""

from gui import theme


class HandView:
    """One hand of cards on the table, with its score beside it."""

    OVERLAP = 42          # how far each card sits from the one before
    SCORE_GAP = 36        # distance from the first card to the score badge
    SHOE = (905, 40)      # new cards slide out from here
    FRAMES, FRAME_MS = 14, 16

    def __init__(self, canvas, images, top):
        self.canvas = canvas
        self.images = images
        self.top = top
        self.items = []
        self.badge = canvas.create_image(0, 0, image=images.get("ui/badge"),
                                         state="hidden")
        self.score = canvas.create_text(0, 0, fill=theme.CREAM,
                                        font=theme.BOLD_FONT, state="hidden")

    def add_card(self, card, face_up=True):
        picture = self.images.card(card) if face_up else self.images.card_back()
        self.items.append(self.canvas.create_image(*self.SHOE, image=picture,
                                                   anchor="nw"))
        self._slide_into_place()

    def reveal(self, index, card):
        self.canvas.itemconfig(self.items[index], image=self.images.card(card))

    def show_score(self, value):
        x, y = self._left() - self.SCORE_GAP, self.top + theme.CARD_HEIGHT / 2
        self.canvas.coords(self.badge, x, y)
        self.canvas.coords(self.score, x, y)
        self.canvas.itemconfig(self.badge, state="normal")
        self.canvas.itemconfig(self.score, text=value, state="normal")

    def clear(self):
        self.canvas.delete(*self.items)
        self.items = []
        self.canvas.itemconfig(self.badge, state="hidden")
        self.canvas.itemconfig(self.score, state="hidden")

    def _left(self):
        width = theme.CARD_WIDTH + self.OVERLAP * (len(self.items) - 1)
        return theme.CENTRE_X - width / 2

    def _slide_into_place(self):
        """Move every card so that the hand stays centred."""
        moves = []
        for i, item in enumerate(self.items):
            x, y = self.canvas.coords(item)
            target = self._left() + i * self.OVERLAP
            moves.append((item, (target - x) / self.FRAMES, (self.top - y) / self.FRAMES))
        self._slide_frame(moves, self.FRAMES)

    def _slide_frame(self, moves, frames_left):
        if frames_left == 0:
            return
        for item, dx, dy in moves:
            self.canvas.move(item, dx, dy)
        self.canvas.after(self.FRAME_MS, self._slide_frame, moves, frames_left - 1)


class BetView:
    """The stack of chips in the betting circle."""

    X, Y = theme.CENTRE_X, 522
    THICKNESS = 5
    MAX_CHIPS = 8  # a taller stack would cover the player's cards

    def __init__(self, canvas, images):
        self.canvas = canvas
        self.images = images
        self.items = []
        self.label = canvas.create_text(self.X + 58, self.Y, anchor="w",
                                        fill=theme.CREAM, font=theme.HEADING_FONT)

    def show(self, amount):
        self.canvas.delete(*self.items)
        self.items = [
            self.canvas.create_image(self.X, self.Y - i * self.THICKNESS,
                                     image=self.images.chip(value, "_small"))
            for i, value in enumerate(self._chips_for(amount)[:self.MAX_CHIPS])
        ]
        self.canvas.itemconfig(self.label, text=theme.money(amount) if amount else "")

    @staticmethod
    def _chips_for(amount):
        """Split an amount into chips, largest first."""
        chips = []
        for value in reversed(theme.CHIP_VALUES):
            count, amount = divmod(amount, value)
            chips += [value] * count
        return chips


class Banner:
    """The result, shown across the middle of the table."""

    Y = 254

    def __init__(self, canvas, images):
        self.canvas = canvas
        self.image = canvas.create_image(theme.CENTRE_X, self.Y,
                                         image=images.get("ui/banner"), state="hidden")
        self.text = canvas.create_text(theme.CENTRE_X, self.Y, fill=theme.CREAM,
                                       font=theme.BANNER_FONT, justify="center",
                                       state="hidden")

    def show(self, text):
        self.canvas.itemconfig(self.text, text=text)
        for item in (self.image, self.text):
            self.canvas.itemconfig(item, state="normal")
            self.canvas.tag_raise(item)

    def hide(self):
        for item in (self.image, self.text):
            self.canvas.itemconfig(item, state="hidden")

"""Clickable things drawn on a canvas."""

from gui import theme


class CanvasButton:
    """A picture button. It looks the same on Windows, Mac and Linux."""

    def __init__(self, canvas, images, x, y, text, command):
        self.canvas = canvas
        self.images = images
        self.command = command
        self.enabled = True
        self.visible = True

        self.image = canvas.create_image(x, y, image=images.get("ui/button"))
        self.label = canvas.create_text(x, y - 1, text=text, fill=theme.INK,
                                        font=theme.BOLD_FONT)
        for item in (self.image, self.label):
            canvas.tag_bind(item, "<Button-1>", lambda event: self.press())
            canvas.tag_bind(item, "<Enter>", lambda event: self._hover(True))
            canvas.tag_bind(item, "<Leave>", lambda event: self._hover(False))

    def press(self):
        if self.enabled and self.visible:
            self.command()

    def set_enabled(self, enabled):
        self.enabled = enabled
        picture = "ui/button" if enabled else "ui/button_off"
        self.canvas.itemconfig(self.image, image=self.images.get(picture))
        self.canvas.itemconfig(self.label,
                               fill=theme.INK if enabled else theme.DISABLED)

    def set_visible(self, visible):
        self.visible = visible
        state = "normal" if visible else "hidden"
        self.canvas.itemconfig(self.image, state=state)
        self.canvas.itemconfig(self.label, state=state)

    def _hover(self, inside):
        if self.enabled:
            picture = "ui/button_hover" if inside else "ui/button"
            self.canvas.itemconfig(self.image, image=self.images.get(picture))


class ChipButton:
    """A chip in the player's rack. Click it to add its value to the bet."""

    def __init__(self, canvas, images, x, y, value, command):
        self.canvas = canvas
        self.images = images
        self.value = value
        self.command = command
        self.enabled = True

        self.image = canvas.create_image(x, y, image=images.chip(value))
        canvas.tag_bind(self.image, "<Button-1>", lambda event: self.press())

    def press(self):
        if self.enabled:
            self.command(self.value)

    def set_enabled(self, enabled):
        self.enabled = enabled
        style = "" if enabled else "_off"
        self.canvas.itemconfig(self.image, image=self.images.chip(self.value, style))

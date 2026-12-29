"""Best run for each player, saved to a JSON file."""

import json
from pathlib import Path

DEFAULT_PATH = Path(__file__).resolve().parent.parent / "leaderboard.json"


class Leaderboard:
    def __init__(self, path=DEFAULT_PATH):
        self.path = Path(path)
        self.scores = self._load()  # {name: best amount}

    def _load(self):
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
            return {str(name): int(best) for name, best in data.items()}
        except (OSError, ValueError, TypeError, AttributeError):
            return {}  # no file yet, or it can't be read

    def _save(self):
        text = json.dumps(self.scores, indent=2, ensure_ascii=False)
        self.path.write_text(text, encoding="utf-8")

    def _find(self, name):
        """Match names without caring about capitals: "Sam" is also "sam"."""
        for saved in self.scores:
            if saved.casefold() == name.casefold():
                return saved
        return None

    def record(self, name, amount):
        """Save the amount if it beats this player's previous best."""
        saved = self._find(name)
        if saved is None:
            self.scores[name] = amount
        elif amount > self.scores[saved]:
            self.scores[saved] = amount
        else:
            return
        self._save()

    def ranking(self):
        """[(name, best), ...] with the highest first."""
        return sorted(self.scores.items(), key=lambda item: item[1], reverse=True)

    def rank_of(self, name):
        saved = self._find(name)
        names = [entry[0] for entry in self.ranking()]
        return names.index(saved) + 1 if saved else None

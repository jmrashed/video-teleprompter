"""A style mistake the browser tests cannot see: it needs a real mouse."""
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Effects(unittest.TestCase):
    def test_top_buttons_keep_their_hover_colour(self):
        css = (ROOT / "assets/css/teleprompter.css").read_text(encoding="utf-8")
        # a later background on .github button beats button:hover, so a hover rule must follow it
        last = list(re.finditer(r"\.github a, \.github button \{[^}]*background", css))[-1]
        self.assertIn(".github button:hover", css[last.end():])


if __name__ == "__main__":
    unittest.main()

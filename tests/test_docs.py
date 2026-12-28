"""The help page at docs/ must not have dead links."""
import pathlib
import re
import unittest

PAGE = pathlib.Path(__file__).resolve().parent.parent / "docs" / "index.html"


class DocsPage(unittest.TestCase):
    def test_links_resolve(self):
        html = PAGE.read_text(encoding="utf-8")
        ids = set(re.findall(r'\bid="([^"]+)"', html))
        for target in re.findall(r'(?:href|src|srcset|url\()="([^"]+)"', html):
            if target.startswith("#"):
                self.assertIn(target[1:], ids)
            elif not target.startswith("http"):
                self.assertTrue((PAGE.parent / target).exists(), target)


if __name__ == "__main__":
    unittest.main()

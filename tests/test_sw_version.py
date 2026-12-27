"""Checks for scripts/check_sw_version.py. Run: python -m unittest discover tests"""
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
from check_sw_version import stale  # noqa: E402


def sw(version):
    return f'const VERSION = "{version}";\nconst FILES = ["./", "index.html", "assets/js/a.js"];\n'


class SwVersion(unittest.TestCase):
    def test_changed_app_file_needs_a_new_version(self):
        changed = ["assets/js/a.js", "README.md"]
        self.assertEqual(stale(changed, sw("1"), sw("1")), ["assets/js/a.js"])
        self.assertEqual(stale(changed, sw("1"), sw("2")), [])
        self.assertEqual(stale(["README.md"], sw("1"), sw("1")), [])


if __name__ == "__main__":
    unittest.main()

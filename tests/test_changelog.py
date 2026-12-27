"""Checks for scripts/changelog.py. Run: python -m unittest discover tests"""
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
from changelog import NEEDS_ENTRY, add, has_entry, release  # noqa: E402


class Changelog(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = pathlib.Path(temp.name)

    def test_each_user_gets_a_file_and_release_folds_them(self):
        log = self.root / "CHANGELOG.md"
        log.write_text("# Changelog\n\n## Unreleased\n\n- Old\n\n- Old\n\n## 1.0.0\n\n- First\n", encoding="utf-8")
        add("Ann's\nchange", "ann", "feat/x", self.root)
        add("Bob's change", "bob", "feat/x", self.root)
        release("1.1.0", self.root)
        self.assertEqual(log.read_text(encoding="utf-8"),
                         "# Changelog\n\n## Unreleased\n\n## 1.1.0\n\n- Ann's change (@ann)\n"
                         "- Bob's change (@bob)\n- Old\n\n## 1.0.0\n\n- First\n")
        self.assertEqual(list((self.root / "changelog.d").iterdir()), [])

    def test_entry_must_be_your_own(self):
        add("Mine", "Ann", "fix/y", self.root)
        files = ["changelog.d/Ann/fix-y.md"]
        self.assertTrue(has_entry(files, "ann", self.root))
        self.assertFalse(has_entry(files, "bob", self.root))

    def test_release_refuses_text_it_would_drop(self):
        log = self.root / "CHANGELOG.md"
        log.write_text("## Unreleased\n", encoding="utf-8")
        path = add("First line", "ann", "feat/x", self.root)
        path.write_text("- First line\n  wrapped\n* star\n", encoding="utf-8")
        with self.assertRaises(SystemExit):
            release("2.0.0", self.root)
        self.assertEqual(log.read_text(encoding="utf-8"), "## Unreleased\n")
        self.assertTrue(path.exists())

    def test_which_titles_need_an_entry(self):
        for title in ("feat: a", "fix(recorder): a", "chore!: a"):
            self.assertTrue(NEEDS_ENTRY.match(title), title)
        for title in ("docs: a", "chore(ci): a", "Merge branch 'main'"):
            self.assertFalse(NEEDS_ENTRY.match(title), title)


if __name__ == "__main__":
    unittest.main()

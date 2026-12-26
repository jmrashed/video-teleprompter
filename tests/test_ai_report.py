"""Checks for scripts/ai_report.py. Run: python -m unittest discover tests"""
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
from ai_report import classify, report, unique_merges  # noqa: E402

TEMPLATE = """**AI involvement** (tick one)

- [{none}] **None**: I wrote this without AI tools
- [{assisted}] **Assisted**: I wrote it, and AI suggested or completed parts I kept
- [{agent}] **Agent**: an AI agent wrote most of it, and I directed and checked it

Agent and model: {model}<!-- for example: Claude Code (Claude Opus 5.5). Leave empty for None. -->
"""


def body(tick=None, model=""):
    marks = {level: "x" if level == tick else " " for level in ("none", "assisted", "agent")}
    return TEMPLATE.format(model=model, **marks)


def pr(number=1, text="", labels=(), author="someone", bot=False, commits=(("Fix it", "Someone"),), lines=10):
    return {
        "number": number, "title": f"PR {number}", "body": text, "additions": lines, "deletions": 0,
        "headRefName": f"branch-{number}", "mergedAt": "2026-12-26T00:00:00Z",
        "author": {"__typename": "Bot" if bot else "User", "login": author},
        "labels": {"nodes": [{"name": name} for name in labels]},
        "commits": {"nodes": [{"commit": {"oid": f"{number}-{i}", "message": message, "author": {"name": name}}}
                              for i, (message, name) in enumerate(commits)]},
    }


class Classify(unittest.TestCase):
    def test_ticked_box(self):
        self.assertEqual(classify(pr(text=body("none"))), ("none", None))
        self.assertEqual(classify(pr(text=body("assisted", "GitHub Copilot"))), ("assisted", "GitHub Copilot"))
        self.assertEqual(classify(pr(text=body("agent", "Codex (gpt-5-codex)"))), ("agent", "Codex (gpt-5-codex)"))

    def test_label_wins_over_box(self):
        self.assertEqual(classify(pr(text=body("none"), labels=["ai: agent"]))[0], "agent")

    def test_unknown_label_is_ignored(self):
        self.assertEqual(classify(pr(text=body("assisted", "Cursor"), labels=["ai: maybe"]))[0], "assisted")

    def test_two_ticks_are_not_a_choice(self):
        text = body("none").replace("- [ ] **Agent**", "- [x] **Agent**")
        self.assertEqual(classify(pr(text=text))[0], "undisclosed")

    def test_example_in_comment_is_not_a_signature(self):
        self.assertEqual(classify(pr(text=body()))[0], "undisclosed")

    def test_ai_bot_author_is_agent(self):
        self.assertEqual(classify(pr(author="Copilot", bot=True)), ("agent", "GitHub Copilot"))

    def test_other_bot(self):
        self.assertEqual(classify(pr(author="dependabot", bot=True)), ("bot", None))

    def test_commit_signatures(self):
        trailer = pr(commits=[("fix: x\n\nAssisted-by: Claude Code (claude-opus-5-5)", "Someone")])
        self.assertEqual(classify(trailer), ("ai-unknown", "Claude Code"))
        coauthor = pr(commits=[("fix: x\n\nCo-authored-by: Cursor Agent <cursoragent@cursor.com>", "Someone")])
        self.assertEqual(classify(coauthor), ("ai-unknown", "Cursor"))
        aider = pr(commits=[("fix: x", "Someone (aider)")])
        self.assertEqual(classify(aider), ("ai-unknown", "Aider"))

    def test_unknown_trailer_keeps_its_text(self):
        self.assertEqual(classify(pr(commits=[("x\n\nAssisted-by: HomeBrewBot 2", "S")])), ("ai-unknown", "HomeBrewBot 2"))

    def test_human_coauthor_is_not_ai(self):
        self.assertEqual(classify(pr(commits=[("x\n\nCo-authored-by: Sam <sam@example.com>", "S")]))[0], "undisclosed")
        for name in ("Jules Smith <j@example.com>", "Devin Ray <d@example.com>"):
            self.assertEqual(classify(pr(commits=[(f"x\n\nCo-authored-by: {name}", "S")]))[0], "undisclosed")

    def test_description_phrase(self):
        self.assertEqual(classify(pr(text="I used an AI assistant (Claude) to write this.")), ("ai-unknown", "Claude Code"))
        self.assertEqual(classify(pr(text="Done using an LLM.")), ("ai-unknown", "Unnamed AI tool"))
        self.assertEqual(classify(pr(text="I used Copilot for the tests.")), ("ai-unknown", "GitHub Copilot"))
        self.assertEqual(classify(pr(text="Works without any setup."))[0], "undisclosed")


class Report(unittest.TestCase):
    def test_pull_request_merged_through_another_counts_once(self):
        first = pr(1, commits=[("a", "S")])
        second = pr(2, commits=[("a", "S"), ("b", "S")])
        second["commits"]["nodes"][0]["commit"]["oid"] = "1-0"
        self.assertEqual([p["number"] for p in unique_merges([first, second])], [2])

    def test_shares(self):
        text = report("o/r", [pr(1, body("none"), lines=30), pr(2, body("agent", "Codex"), lines=10)])
        self.assertIn("| None (human only) | 1 | 50% | 30 | 75% |", text)
        self.assertIn("| Agent | 1 | 50% | 10 | 25% |", text)
        self.assertIn("| Codex | 1 | 10 |", text)

    def test_agent_rows_group_by_family_and_rows_show_branch(self):
        text = report("o/r", [pr(1, body("agent", "Claude Code (Claude Opus 5.5)"), lines=5),
                              pr(2, body("agent", "claude code (claude-fable-5-1)"), lines=7)])
        self.assertIn("| Claude Code | 2 | 12 |", text)
        self.assertNotIn("| Claude Code (Claude Opus 5.5) | 1 |", text)
        self.assertIn("| #2 PR 2 | `branch-2` | someone | 2026-12-26 | Agent | claude code (claude-fable-5-1) | 7 |", text)

    def test_empty_repository(self):
        self.assertIn("0 merged pull requests", report("o/r", []))


if __name__ == "__main__":
    unittest.main()

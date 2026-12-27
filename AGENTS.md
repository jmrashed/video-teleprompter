# Instructions for AI coding agents

This file is for AI agents working in this repository. People should read [CONTRIBUTING.md](CONTRIBUTING.md).

## The project

A teleprompter that runs in the browser. Plain HTML, CSS and JavaScript: no frameworks, no build step,
no dependencies. The page must keep working when `index.html` is opened by double-click.

| Path | What it holds |
|---|---|
| `index.html` | Buttons and page layout |
| `assets/css/teleprompter.css` | Colours, fonts, sizes |
| `assets/js/teleprompter.js` | Scrolling, controls, loading scripts |
| `assets/js/recorder.js` | Camera preview and video recording |
| `tests/tests.js` | Browser tests, run by `tests/run_tests.py` |

## Rules

- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for branch names, commit messages and pull request titles.
  Titles are checked: `type(scope): summary`.
- Run `python tests/run_tests.py` before you finish. Every line must say `PASS`.
- Add a check to `tests/tests.js` when you fix a bug or add behaviour.
- Before you commit a `feat` or `fix`, run `python scripts/changelog.py add "..."` and commit the file.
  Do not edit `CHANGELOG.md`. See [changelog.d/README.md](changelog.d/README.md).
- One change per pull request. Do not merge or force-push; a person reviews and merges.

## Keep the contributors list current

Whenever you commit, open a pull request or merge one, check that everyone who wrote code is in the table
under **Contributors** in [README.md](README.md), and add any missing person in the same change:

```
gh api repos/jmrashed/video-teleprompter/contributors --jq '.[] | select(.type == "User") | .login'
gh pr list --state merged --limit 100 --json author --jq '.[].author.login'
```

List people only, never bots or AI tools.

## Disclose your work

This project tracks how much of its work AI agents do. See [docs/AI_CONTRIBUTIONS.md](docs/AI_CONTRIBUTIONS.md).

1. End every commit you write with a trailer naming yourself and your model:

   ```
   Assisted-by: <agent> (<model>)
   ```

   For example `Assisted-by: Claude Code (claude-opus-5-5)` or `Assisted-by: Codex (gpt-5-codex)`.
   Do not add a `Co-authored-by:` line for yourself or any AI tool, even if your tool does so by default:
   GitHub then lists the tool as a contributor. `Assisted-by:` is the disclosure.
2. When you open or fill in a pull request, keep the **AI involvement** section of the template.
   Tick **Agent** if you wrote most of the change, otherwise **Assisted**, and fill in **Agent and model**.
   Never tick **None**.

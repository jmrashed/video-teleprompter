# Contributing

Bug reports, ideas and pull requests are welcome. Pick an issue labelled
[good first issue](https://github.com/jmrashed/video-teleprompter/labels/good%20first%20issue) or
[help wanted](https://github.com/jmrashed/video-teleprompter/labels/help%20wanted), and comment on it
so nobody else starts the same work. For anything bigger than a small fix, open an issue first.

## Run it

Open `index.html`. There is nothing to build or install.

## Test it

```
python tests/run_tests.py
python -m unittest discover tests
```

The first runs the page in a browser and needs Python 3 and Chrome or Edge; set `BROWSER` to the browser's path
if it is not found. The second checks the AI report script.
Add a check to `tests/tests.js` when you fix a bug or add behaviour.

End-to-end tests with real clicks, in real Chrome and Edge windows, are optional and run separately.
Run them before a release, or when you change the floating window or recording:

```
pip install playwright
python tests/e2e/run_e2e.py
```

When changing any app-shell file listed in sw.js, bump its VERSION in the same change so a
new worker precaches the new release and removes the old scoped cache.

## Ground rules

- Plain HTML, CSS and JavaScript. No frameworks, no build step, no dependencies.
- The page must keep working when opened by double-click.
- Files, HTML ids and CSS classes use `kebab-case`. JavaScript uses `camelCase`.
- One change per pull request. Say what you tested and in which browser.
- AI tools and coding agents are welcome. Say how much they did: see [AI contributions](docs/AI_CONTRIBUTIONS.md).
- Be kind. See the [Code of Conduct](CODE_OF_CONDUCT.md).

## Workflow

### 1. Fork and clone

```bash
gh repo fork jmrashed/video-teleprompter --clone
cd video-teleprompter
```

This sets `origin` to your fork and `upstream` to this repository.

### 2. Create a branch

Start from a fresh `main` and name the branch `type/short-description`, lower case, words joined by hyphens.
Add the issue number when there is one.

```bash
git checkout main
git pull upstream main
git checkout -b fix/mp4-audio-codec-14
```

| Type | Use for |
|---|---|
| `feat/` | A new feature |
| `fix/` | A bug fix |
| `docs/` | README, guides, comments |
| `test/` | Tests only |
| `chore/` | CI, tooling, housekeeping |

### 3. Commit

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.
The summary is in the imperative mood, under 72 characters, with no full stop. The scope is optional:
`recorder`, `teleprompter`, `css`, `tests`, `ci`, `docs`.

```
feat(teleprompter): add Mirror button to the dock
fix(recorder): prefer AAC audio when saving MP4
docs: explain the branch and commit conventions
test: cover text cleanup and the file-type check
chore(ci): build the release zip on a version tag
```

Add a body when the summary cannot explain *why*, and end with `Closes #14` when the change finishes an issue.
If AI helped write the commit, add an `Assisted-by: <agent> (<model>)` trailer, as
[AI contributions](docs/AI_CONTRIBUTIONS.md) shows.
A breaking change gets `!` after the type, for example `feat!: drop .json config files`.
Keep one logical change per commit; small commits are easier to review and revert.

### 4. Before you push

- Run `python tests/run_tests.py` and make sure every line says `PASS`.
- Add a check to `tests/tests.js` when you fix a bug or add behaviour.
- Open `index.html` by double-click and confirm the page still works without a web server.
- Rebase on `upstream/main` before your first push if it moved: `git fetch upstream && git rebase upstream/main`.
  After review has started, use `git merge upstream/main` instead, so reviewers keep their comments.

### 5. Open a pull request

```bash
git push -u origin fix/mp4-audio-codec-14
gh pr create --web
```

- Title it like a commit: `fix(recorder): prefer AAC audio when saving MP4`. A check on the pull request enforces this.
- Fill in the template: what changed and why, which browser and device you tested in, and how much AI did.
  A check on the pull request requires the AI involvement box.
- One change per pull request. Unrelated fixes go in their own pull request.
- Link the issue with `Closes #14` in the description.
- For `feat`, `fix` and breaking changes, add a [changelog fragment](changelog.d/README.md) with
  `python scripts/changelog.py add "..."`. Do not edit `CHANGELOG.md` itself.
- Reply to every review comment and push follow-up commits. Do not force-push once review has started.

Pull requests are squash-merged, so the pull request title becomes the commit on `main`.
Releases are tagged `vMAJOR.MINOR.PATCH` and listed in [CHANGELOG.md](CHANGELOG.md).

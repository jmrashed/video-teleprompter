# Changelog fragments

Do not edit `CHANGELOG.md` in a pull request. Each contributor writes to their own file,
so two pull requests never change the same lines:

```bash
python scripts/changelog.py add "What people using the app will notice"
git add changelog.d
```

This writes `changelog.d/<github-username>/<branch>.md`. The username comes from
`git config github.user`, or from the GitHub CLI if that is not set.

`feat`, `fix` and breaking (`!`) changes need an entry. A check on the pull request enforces this;
a maintainer can add the `no-changelog` label when there is nothing to tell users.
To be reminded before you commit, run this once in your clone:

```bash
git config core.hooksPath .githooks
```

At release time a maintainer runs `python scripts/changelog.py release 1.2.0`, which moves every
entry into `CHANGELOG.md` with its author, then commits the result before tagging.

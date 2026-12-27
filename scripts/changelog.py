"""Changelog fragments: one file per contributor and branch, so pull requests do not conflict.

python scripts/changelog.py add "Line for users"    write to changelog.d/<github-user>/<branch>.md
python scripts/changelog.py release 1.2.0           fold the fragments into CHANGELOG.md
python scripts/changelog.py check ...               used by the commit hook and the pull request check
"""
import argparse
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEEDS_ENTRY = re.compile(r"^(feat|fix)(\([a-z-]+\))?!?: |^[a-z]+(\([a-z-]+\))?!: ")


def run(*command):
    try:
        done = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    except OSError:
        return ""
    return done.stdout.strip() if done.returncode == 0 else ""


def github_user():
    user = run("git", "config", "github.user") or run("gh", "api", "user", "--jq", ".login")
    if not re.fullmatch(r"[A-Za-z0-9-]+", user):
        sys.exit("GitHub username unknown. Run: git config github.user <your-username>")
    return user


def add(text, user, branch, root=ROOT):
    path = root / "changelog.d" / user / (re.sub(r"[^A-Za-z0-9._-]+", "-", branch) + ".md")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8", newline="\n") as file:
        file.write(f"- {' '.join(text.split())}\n")
    return path


def has_entry(files, user, root=ROOT):
    prefix = f"changelog.d/{user}/".lower()
    return any(name.lower().startswith(prefix) and name.endswith(".md")
               and re.search(r"^- \S", (root / name).read_text(encoding="utf-8"), re.M)
               for name in files)


def stray_lines(path):
    """Lines a release would drop: every non-blank line must be its own '- ' bullet."""
    return [line for line in path.read_text(encoding="utf-8").splitlines()
            if line.strip() and not re.match(r"- \S", line)]


def reject_stray_lines(paths):
    bad = [f"  {path.parent.name}/{path.name}: {line.strip()}" for path in paths for line in stray_lines(path)]
    if bad:
        sys.exit("Start every changelog line with '- ' and keep each entry on one line:\n" + "\n".join(bad))


def release(version, root=ROOT):
    """Move the Unreleased lines and every fragment under a new version heading."""
    changelog = root / "CHANGELOG.md"
    head, found, rest = changelog.read_text(encoding="utf-8").partition("## Unreleased\n")
    if not found:
        sys.exit("CHANGELOG.md has no '## Unreleased' heading.")
    pending, mark, older = rest.partition("\n## ")
    fragments = sorted((root / "changelog.d").glob("*/*.md"))
    reject_stray_lines(fragments)  # before anything is written or deleted
    lines = [f"{line.rstrip()} (@{path.parent.name})"
             for path in fragments for line in path.read_text(encoding="utf-8").splitlines()
             if line.startswith("- ")]
    lines += [line for line in pending.splitlines() if line.strip()]
    if not lines:
        sys.exit("Nothing to release.")
    changelog.write_text(f"{head}{found}\n## {version}\n\n" + "\n".join(dict.fromkeys(lines)) + "\n" + mark + older,
                         encoding="utf-8", newline="\n")
    for path in fragments:
        path.unlink()
        if not any(path.parent.iterdir()):
            path.parent.rmdir()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("add").add_argument("text")
    commands.add_parser("release").add_argument("version")
    check = commands.add_parser("check")
    check.add_argument("--message-file", help="commit message (commit hook)")
    check.add_argument("--title", help="pull request title")
    check.add_argument("--user")
    check.add_argument("--base")
    args = parser.parse_args()

    if args.command == "add":
        branch = run("git", "branch", "--show-current")
        if branch in ("", "main"):
            sys.exit("Create a branch first.")
        print(add(args.text, github_user(), branch).relative_to(ROOT).as_posix())
    elif args.command == "release":
        release(args.version)
    else:
        title = args.title
        if args.message_file:
            title = pathlib.Path(args.message_file).read_text(encoding="utf-8")
        if not NEEDS_ENTRY.match(title or ""):
            return
        user = args.user or github_user()
        base = args.base or next((ref for ref in ("upstream/main", "origin/main")
                                  if run("git", "rev-parse", "--verify", "-q", ref)), "main")
        diff = ("git", "diff", "--name-only", "--diff-filter=ACMR")
        files = run(*diff, f"{base}...HEAD").splitlines()
        if args.message_file:
            files += run(*diff, "--cached").splitlines()
        reject_stray_lines([ROOT / name for name in files
                            if re.fullmatch(r"changelog\.d/[^/]+/[^/]+\.md", name) and (ROOT / name).is_file()])
        if not has_entry(files, user):
            sys.exit(f"No changelog entry in changelog.d/{user}/. Run:\n"
                     '  python scripts/changelog.py add "What people using the app will notice"\n'
                     "then git add the file.")


if __name__ == "__main__":
    main()

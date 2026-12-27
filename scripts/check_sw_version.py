"""Fail a pull request that changes a precached file without changing VERSION in sw.js.

python scripts/check_sw_version.py origin/main
"""
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout


def version(source):
    return re.search(r'const VERSION = "([^"]+)"', source)[1]


def stale(changed, old, new):
    """Precached files that changed while the version stayed the same."""
    listed = set(re.findall(r'"([^"]+)"', new.split("const FILES = [")[1].split("]")[0]))
    return sorted(listed & set(changed)) if version(old) == version(new) else []


if __name__ == "__main__":
    base = sys.argv[1]
    files = stale(git("diff", "--name-only", f"{base}...HEAD").splitlines(),
                  git("show", f"{base}:sw.js"), (ROOT / "sw.js").read_text(encoding="utf-8"))
    if files:
        sys.exit("Bump VERSION in sw.js, or returning visitors keep the old copy of:\n  " + "\n  ".join(files))

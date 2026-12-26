"""Report how much of the merged work came from people and how much from AI agents.

Prints Markdown. See docs/AI_CONTRIBUTIONS.md for how each pull request is classified.
Needs a GitHub token in GH_TOKEN or GITHUB_TOKEN, or a signed-in GitHub CLI.
"""
import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request

LEVELS = {
    "none": "None (human only)",
    "assisted": "Assisted",
    "agent": "Agent",
    "ai-unknown": "AI, level unknown",
    "bot": "Bot",
    "undisclosed": "Not disclosed",
}

# Matched case-insensitively against trailers, commit authors and pull request text.
AGENT_SIGNATURES = {
    "Claude Code": r"claude|anthropic",
    "GitHub Copilot": r"copilot",
    "Cursor": r"cursor",
    "Codex": r"codex|chatgpt|openai",
    "Gemini": r"gemini",
    "Aider": r"aider",
    "Devin": r"devin-ai|devin\[bot\]|cognition",
    "Jules": r"google-labs-jules|jules\[bot\]",
    "Windsurf": r"windsurf|codeium",
}
AI_BOT_LOGINS = {"copilot", "copilot-swe-agent", "devin-ai-integration", "google-labs-jules"}
AI_PHRASE = re.compile(r"\b(?:used|using|with the help of|written with|generated with)\b[^.\n]{0,40}?"
                       r"\b(?:AI|LLM|Claude|Copilot|ChatGPT|Cursor|Codex|Gemini|Aider|Devin|Jules|Windsurf)\b", re.I)

QUERY = """
query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: MERGED, first: 50, after: $cursor, orderBy: {field: CREATED_AT, direction: ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title mergedAt additions deletions body headRefName
        author { __typename login }
        labels(first: 20) { nodes { name } }
        commits(first: 100) { nodes { commit { oid message author { name } } } }
      }
    }
  }
}"""


def token():
    found = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if not found and shutil.which("gh"):
        found = subprocess.run(["gh", "auth", "token"], capture_output=True, text=True).stdout.strip()
    if not found:
        sys.exit("No GitHub token. Set GH_TOKEN or sign in with `gh auth login`.")
    return found


def default_repo():
    if os.environ.get("GITHUB_REPOSITORY"):
        return os.environ["GITHUB_REPOSITORY"]
    for remote in ("upstream", "origin"):
        url = subprocess.run(["git", "remote", "get-url", remote], capture_output=True, text=True).stdout
        match = re.search(r"github\.com[:/]([^/]+/[^/]+?)(?:\.git)?$", url.strip())
        if match:
            return match.group(1)
    sys.exit("Cannot tell which repository to report on. Pass --repo owner/name.")


def merged_pull_requests(repo, auth):
    owner, name = repo.split("/")
    cursor = None
    while True:
        request = urllib.request.Request(
            "https://api.github.com/graphql",
            data=json.dumps({"query": QUERY, "variables": {"owner": owner, "name": name, "cursor": cursor}}).encode(),
            headers={"Authorization": f"bearer {auth}", "Content-Type": "application/json"},
        )
        with urllib.request.urlopen(request) as response:
            reply = json.load(response)
        if reply.get("errors"):
            sys.exit("GitHub API error: " + "; ".join(error["message"] for error in reply["errors"]))
        page = reply["data"]["repository"]["pullRequests"]
        yield from page["nodes"]
        if not page["pageInfo"]["hasNextPage"]:
            return
        cursor = page["pageInfo"]["endCursor"]


def agent_named_in(text):
    return next((agent for agent, pattern in AGENT_SIGNATURES.items() if re.search(pattern, text, re.I)), None)


def ai_signatures(pr, body):
    """Agents that commit trailers, commit authors or the description say took part."""
    found = []
    for node in pr["commits"]["nodes"]:
        commit = node["commit"]
        for value in re.findall(r"^Assisted-by:(.+)$", commit["message"], re.M | re.I):
            found.append(agent_named_in(value) or value.strip())
        for value in re.findall(r"^Co-authored-by:(.+)$", commit["message"], re.M | re.I):
            found.append(agent_named_in(value))
        if commit["author"]["name"].endswith("(aider)"):
            found.append("Aider")
    phrase = AI_PHRASE.search(body)
    if phrase:
        line = body[phrase.start():].split("\n", 1)[0]
        found.append(agent_named_in(line) or "Unnamed AI tool")
    return [agent for agent in found if agent]


def classify(pr):
    """Return (level, agent) for one merged pull request."""
    body = re.sub(r"<!--.*?-->", "", pr["body"] or "", flags=re.S)
    named = re.search(r"^Agent and model:(.*)$", body, re.M | re.I)
    named = named.group(1).strip() if named else ""
    labels = [label["name"] for label in pr["labels"]["nodes"]]
    author = pr["author"] or {"__typename": "User", "login": "ghost"}

    level = next((label[4:] for label in labels if label.startswith("ai: ") and label[4:] in LEVELS), None)
    if not level:
        ticked = [lvl for lvl in ("none", "assisted", "agent")
                  if re.search(rf"^\s*- \[x\] \*\*{lvl}\*\*", body, re.M | re.I)]
        level = ticked[0] if len(ticked) == 1 else None
    if level:
        return level, (named or None) if level != "none" else None
    if author["__typename"] == "Bot" and author["login"].lower().removesuffix("[bot]") in AI_BOT_LOGINS:
        return "agent", agent_named_in(author["login"]) or author["login"]
    signatures = ai_signatures(pr, body)
    if signatures:
        return "ai-unknown", ", ".join(sorted(set(signatures)))
    if author["__typename"] == "Bot":
        return "bot", None
    return "undisclosed", None


def share(part, whole):
    return f"{100 * part / whole:.0f}%" if whole else "-"


def unique_merges(prs):
    """Drop pull requests whose commits all landed through a later one, which GitHub also marks merged."""
    commits = {pr["number"]: {node["commit"]["oid"] for node in pr["commits"]["nodes"]} for pr in prs}
    return [pr for pr in prs if not any(
        later["number"] > pr["number"] and commits[pr["number"]] <= commits[later["number"]] for later in prs)]


def report(repo, prs):
    rows = []
    for pr in unique_merges(prs):
        level, agent = classify(pr)
        rows.append((pr, level, agent, pr["additions"] + pr["deletions"]))
    total_prs, total_lines = len(rows), sum(row[3] for row in rows)

    out = [f"# AI contribution report: {repo}", "",
           f"{total_prs} merged pull requests, {total_lines} lines changed, as of {datetime.date.today()}.",
           "How each pull request is classified: docs/AI_CONTRIBUTIONS.md.", "",
           "| Involvement | Pull requests | Share | Lines changed | Share |", "|---|---:|---:|---:|---:|"]
    for level, label in LEVELS.items():
        mine = [row for row in rows if row[1] == level]
        if mine:
            lines = sum(row[3] for row in mine)
            out.append(f"| {label} | {len(mine)} | {share(len(mine), total_prs)} | {lines} | {share(lines, total_lines)} |")

    agents = {}
    for _, level, agent, lines in rows:
        if agent:
            family = agent_named_in(agent) or agent
            count, total = agents.get(family, (0, 0))
            agents[family] = (count + 1, total + lines)
    if agents:
        out += ["", "| Agent | Pull requests | Lines changed |", "|---|---:|---:|"]
        out += [f"| {agent} | {count} | {lines} |" for agent, (count, lines) in sorted(agents.items())]

    out += ["", "| Pull request | Branch | Author | Merged | Involvement | Agent and model | Lines |", "|---|---|---|---|---|---|---:|"]
    for pr, level, agent, lines in rows:
        title = pr["title"].replace("|", "\\|")
        author = (pr["author"] or {}).get("login", "ghost")
        out.append(f"| #{pr['number']} {title} | `{pr.get('headRefName', '')}` | {author} | {(pr.get('mergedAt') or '')[:10]} "
                   f"| {LEVELS[level]} | {agent or ''} | {lines} |")
    return "\n".join(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo", help="owner/name; default: this checkout's upstream or origin remote")
    args = parser.parse_args()
    repo = args.repo or default_repo()
    print(report(repo, list(merged_pull_requests(repo, token()))))


if __name__ == "__main__":
    main()

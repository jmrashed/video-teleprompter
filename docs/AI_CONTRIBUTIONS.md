# AI contributions

You may use any AI tool or coding agent to contribute: Claude Code, GitHub Copilot, Cursor, Codex,
Gemini, Aider, Windsurf or anything else. We only ask you to say so.

We track this to understand how the project is built: how much comes from people, how much from
AI agents, and how that changes over time. It is not used to judge or rank anyone. Whatever you used,
you are responsible for every line you submit, so read and test it before you open a pull request.

## Levels

Every pull request picks one level.

| Level | Meaning | Examples |
|---|---|---|
| **None** | You wrote it without AI tools. | Hand-written fix; spell-check and grammar tools do not count |
| **Assisted** | You wrote it, and AI suggested or completed parts that you kept. | Copilot completions, code pasted from a chat, an AI-written test you edited |
| **Agent** | An AI agent wrote most of it. You directed it and checked the result. | Claude Code, Codex, Cursor agent or Copilot agent making the change from your prompt |

If you are unsure, pick the higher level.

## How to disclose

1. **In the pull request.** Tick one box under **AI involvement** in the template. For Assisted or Agent,
   fill in **Agent and model**, for example `Claude Code (Claude Opus 5.5)` or `GitHub Copilot`.
2. **In the commits.** End each commit that AI helped write with a trailer:

   ```
   fix(recorder): prefer AAC audio when saving MP4

   Assisted-by: Claude Code (claude-opus-5-5)
   Closes #14
   ```

   Remove any `Co-authored-by:` line that names an AI tool, or GitHub lists the tool as a contributor.
3. **Agents read the rules themselves.** [AGENTS.md](../AGENTS.md) tells coding agents to add the trailer
   and tick the box. Most agents read it automatically; [CLAUDE.md](../CLAUDE.md) and [GEMINI.md](../GEMINI.md)
   point Claude Code and Gemini CLI to it.

## How it is tracked

- **On every pull request**, the [AI disclosure](../.github/workflows/ai-disclosure.yml) check reads the
  template. It fails until exactly one level is ticked and, for Assisted or Agent, the agent is named.
  Editing the description runs it again.
- **The report** counts merged pull requests and changed lines (additions plus deletions) for each level
  and each agent. Run it from the Actions tab (**AI report**, also run on the first day of each month,
  shown in the run summary), or locally with [GitHub CLI](https://cli.github.com/) signed in:

  ```
  python scripts/ai_report.py
  ```

  The latest generated copy, with one row per merged branch, is
  [AI_CONTRIBUTION_REPORT.md](AI_CONTRIBUTION_REPORT.md).

The report decides each pull request's level from the first of these that it finds:

1. An `ai: none`, `ai: assisted` or `ai: agent` label, which maintainers can add by hand.
2. The ticked box in the description.
3. An AI agent's account as the pull request author, such as `Copilot`.
4. AI signatures in the commits or description: an `Assisted-by:` trailer, a `Co-authored-by:` line from a
   known agent, an author name ending in `(aider)`, or a phrase like "Generated with Claude Code".
   These show that AI was involved, not how much, so they count as **AI, level unknown**.
5. Otherwise a bot author, such as Dependabot, counts as **Bot**, and anything else as **Not disclosed**.

## Reading the numbers

- Lines changed measure size, not effort. A one-line fix can take a day.
- An Assisted pull request counts all its lines as Assisted, even if AI wrote only a few of them.
- Pull requests from before this policy show as **Not disclosed** unless a signature is found.

## For maintainers

- To correct a level, edit the tick in the pull request description, or add an `ai: …` label, which the report prefers.
- To fill in an older pull request, add the right `ai: …` label by hand. The report prefers labels.
- Add new agent signatures to `AGENT_SIGNATURES` in [scripts/ai_report.py](../scripts/ai_report.py).

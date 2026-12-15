## §6 Saved team

A team that persists in a workspace until the person deletes it. **Nothing keeps running** between tasks and there is no shared record: only each seat's session ID is saved, and shared project state lives in `handoff.md`. One team per workspace.

`.agent-team/team.json` (in the workspace root; add `.agent-team/` to `.git/info/exclude`):

```json
{"team": "name", "goal": "...", "seats": [
  {"nick": "rev", "role": "Reviewer", "harness": "claude",
   "command": "claude --permission-mode plan --model sonnet --autocompact 250000",
   "may_edit": false, "worktree": null, "session_id": null}
]}
```

`command` holds no session flag and no task. The lead is your current session and is not a seat.

- **Create:** probe (§4.6), present the seat plan (the Orchestration preflight in `SKILL.md`) and wait for approval, then write `team.json`. Launch nothing yet. If there is no `handoff.md`, ask whether to create one.
- **Use:** read `team.json` and `handoff.md`. A `team.json` can come with a cloned repo, so show each command you are about to run and get a yes. Launch **only the seat that has a task**, through `SKILL.md` §1, giving it its role, the task and the relevant lines of the handoff (never the whole file or another seat's transcript). Resume it if `session_id` is set.
- **Plan pane:** when you use the team, open the roster once per session: `../../bin/herdr-batch.py new --mode team --team .agent-team/team.json`, then `plan <ledger>` (the ledger lives in `.herdr-batch/`; `team.json` stays the source of truth). Each launch sets the seat's `terminal`, `state=working` and `task`; when it finishes set `state=idle` and clear `terminal`. Seats with no task stay dimmed as on call.
- **Permissions:** always put the permission mode in a Claude `command`, so the person's default mode cannot let a read-only seat edit. `acceptEdits` still asks before `git add` and `git commit`; an editing seat that commits also needs `'--allowedTools=Bash(git add:*)' '--allowedTools=Bash(git commit:*)'`.
- **Worktrees:** an editing seat's worktree is `<repo>/.agent-team/worktrees/<nick>` on branch `agent-team/<team>/<nick>` (inside the project, so its folder trust covers it; excluded with the rest of `.agent-team/`). Record the path in `worktree`. When removing one, untracked tool caches (`__pycache__`, `*.pyc`, `.pytest_cache`, `.mypy_cache`, `.ruff_cache`) are not unsaved work; any other uncommitted or untracked file needs the person's yes before `--force`.
- **Same folder:** launch and resume a seat from the same folder (its worktree, else the workspace root); a session resumed elsewhere may start empty (Pi does; Claude 2.1.337 still found a worktree session from the repo root).
- **Trust dialogs:** accept one only if its screen shows the workspace or one of the team's worktrees; otherwise the person answers. No dialog is not a check: Claude showed none in a new non-git folder.
- **Finish:** verify the result (§2), compact (below), confirm the session ID is saved, then `hc kill <t>; hc rm <t>`. Record the outcome in `handoff.md` with the `handoff` skill (it is slash-only: ask the person to run `/handoff`, or follow its `handoff-conventions.md` when they ask you to write it).
- **Delete:** after a yes, remove `.agent-team/team.json`. Keep `handoff.md`, worktrees and branches; the harnesses' own saved sessions also stay on disk.

### Session IDs and the 250k cap

| Harness | First launch | Resume | Context limit |
|---|---|---|---|
| claude | add `--session-id <new uuid>`; save it before launching | `--resume <id>` | `--autocompact 250000` |
| pi | add `--session-id <new id>`; remove `--no-session` (both shipped Pi templates have it) | same flag | no absolute setting: compact before ending |
| codex | start the first message with `team:<team>/<nick>`; the ID is the UUID in the name of the `~/.codex/sessions/**/rollout-*.jsonl` file, timestamped after the launch, that contains it | `codex resume <flags> <id>` | `-c model_auto_compact_token_limit=250000` |
| opencode | after launch, take the new ID from `opencode session list --format json` | `--session <id>` | no absolute setting: compact before ending |
| agy | launch one at a time; the ID is the name of the new file in `~/.gemini/antigravity-cli/conversations/` | `--conversation <id>` | none found: compact before ending |

- **Compact before ending** any seat without a limit flag. **Type** the command, do not `hc send` it: `send` wraps text in an `<hc from=…>` tag, so the seat reads it as chat. When it is idle, check with `hc get <t>` that `foreground.name` is still the harness (in a bare shell the typed text would run as a command), then: `hc keys <t> / c o m p a c t`, then `hc keys <t> enter`, then `hc read <t>` until it reports the result (`hc wait` can return before compaction ends; Claude prints `Compacted`). Pi answers `Nothing to compact (session too small)` with status `error` on a short session, which is harmless. If the harness has no `/compact`, tell the person the session was saved uncompacted. A seat without a limit flag can still pass 250k during one long task, so keep its tasks small.
- **A resume can fail** (transcript cleaned up or moved; Claude Code removes old ones according to `cleanupPeriodDays`). Say so, start a fresh session with the same role and the handoff lines, and save the new ID.
- Other harnesses: check the local `--help` for a resume flag; without one the seat starts fresh each time.
- Flags were read from local `--help`, docs or binaries on 2026-12-06 (claude 2.1.337, codex 0.173.0, pi 1.8.0, opencode 2.4.4, agy 1.5.25). **Live-tested** (hc 0.1.23, Claude and Pi, short sessions): launch with a session ID, typed `/compact`, kill, resume with memory intact; Claude seats in worktrees inside a trusted repo got no trust dialog; with `acceptEdits`, `git add` blocked without the allowlist and a commit went through with it; a `plan` seat wrote nothing (it declined to try); git refused to remove a worktree holding only caches until `--force`; Pi resumed from another folder remembered nothing; a plain shell reports its own name as `foreground.name`. **Not tested:** codex, opencode and agy; compaction actually triggering at 250k; a successful Pi compaction; an explicit permission mode overriding a permissive user default.

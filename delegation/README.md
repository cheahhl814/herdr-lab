# herdr-lab-delegation

**Skill name**: `herdr-lab-delegation` · **Version**: 0.40.0 · **Type**: agent skill (workflow-only)

The delegation core of the [herdr-lab](https://github.com/cheahhl814/herdr-lab) family: the planning and verification rules for delegating to other coding agents in the Herdr desktop app — who to launch (how many harnesses, which harness, which model), how to verify, merge and recover. The `hc` launch mechanics are in [`herdr-lab-desktop`](../desktop/README.md).

> This is a **sub-skill**. It has its own frontmatter, its own trigger set, and can be symlinked on its own — it does not need the `herdr-lab` router to be loaded. The router is a thin dispatcher; the workflow lives here.

**Workflow-only** — this skill orders steps and defines checkpoints; it never invents a CLI flag missing from `docs-corpus/` or the live `--help`.

## When it fires

Triggers (from the SKILL.md frontmatter):

```text
- user mentions Herdr by name
- delegate a task to another coding agent
- run agents in parallel / multiple agents at once
- run sudo or another privileged command safely
- check another agent's quota/usage
```

Plain "ask another agent X" is a **one-shot delegation** (§1). A critique / exchange request ("have them respond to each other", "devil's advocate") belongs to the sibling sub-skill [`herdr-lab-brainstorm`](../brainstorm/README.md).

## What it covers

| Section | Topic |
|:--------|:------|
| **§1** | Delegation sequence: fleet plan and approval, writer isolation via worktrees, batch and staged dispatch, no headless launches. |
| **§1.5** | Worktree merge-back after a multi-writer batch (gate on verification, merge one at a time). |
| **§1.6** | Batch ledger — `bin/herdr-batch.py`, interruption-survivable state that outlives context compaction. |
| **§2**, **§2.5** | Verification & completion rules, and the goldfish (fresh-reader) review. |
| **§3** | Recovery: points to `herdr-lab-desktop` §2. |
| **§4** | Model discovery and quota pre-flight. |
| **§4.5** | Permission / auto-approval flags at launch, and the unattended-yolo rule. |
| **§4.6** | Provider preflight & task-tier matching (T0–T3), including the local fleet probe. |
| **§4.7** | **Fleet composition** — seat count, harness spread, model per seat, budget, ask-user gate, fleet-plan line. |
| **§5** | Privileged & secret-entry rules (steps in `herdr-lab-desktop` §3). |

## The fleet probe — knowing what this machine has

Documentation says what a harness **supports**; it is a snapshot of the CLIs on the capture host, not an inventory of the machine you are running on. §4.6 step 2 answers availability locally:

```bash
python3 bin/herdr-capabilities.py              # fleet table
python3 bin/herdr-capabilities.py --json       # machine-readable
python3 bin/herdr-capabilities.py --no-models  # fast pass, no model listing
```

| Signal | Source |
|:-------|:-------|
| Installed on PATH | `command -v <executable>` |
| Models per installed harness | `pi --list-models`, `opencode models`, `ollama list`; harnesses without a CLI list pick the model in-TUI (`/model`) and report quota in-TUI (`/usage`, `/status`) |

Run it once per session and reuse the result. A missing binary is a fact to report, not a gap to paper over.

## Install

```bash
git clone https://github.com/cheahhl814/herdr-lab.git
mkdir -p ~/.pi/agent/skills
# keep the symlink name == the skill's frontmatter name
ln -sf "$(pwd)/herdr-lab/delegation" ~/.pi/agent/skills/herdr-lab-delegation
```

If your harness reads `~/.agents/skills/` instead, symlink there instead — same link, same name. Link `herdr-lab-desktop` too: it holds the launch mechanics.

**Requires**: the Herdr desktop app (`hc`, `herdr-app`), `herdr-lab-desktop`, and `docs-corpus/` reachable through the sibling symlink.

## Layout

```text
delegation/
├── SKILL.md             # this sub-skill — the whole workflow
├── docs-corpus -> ../docs-corpus   # shared: desktop captures and docs
└── bin -> ../bin                   # shared: herdr-batch.py, herdr-capabilities.py
```

`docs-corpus/` and `bin/` live once at the repo root; the relative symlinks keep every path inside this file resolving whether the sub-skill is loaded through the router or symlinked standalone.

## Hard guarantees

- **Workflow-only** — a drift rule at the bottom of SKILL.md deletes any section that starts restating tool parameters.
- **Grounded flags** — a recommended flag must be in `docs-corpus/herdr-desktop/` or the live `--help`.
- **Verified, not assumed** — a settled agent state is never treated as a completed task (§2).
- **No poll loops** — waiting goes through `hc wait`.
- **Fleet decisions are recorded** — the fleet plan and the ledger rows (`tier`, `harness`, `model`) outlive the context that produced them.

## License

MIT — see [LICENSE](../LICENSE). Upstream: <https://github.com/cheahhl814/herdr-lab>.

# herdr-lab

[![Version](https://img.shields.io/badge/version-0.47.0-blue)](#installation)
[![Type](https://img.shields.io/badge/type-agent%20skill-blueviolet)](#installation)
[![Built with](https://img.shields.io/badge/built%20with-bioinfo--skill--creator-orange)](https://github.com/cheahhl814/bioinfo-skill-creator)

Use when the user mentions Herdr, asks to delegate to another agent, run parallel agents, brainstorm/debate with other agents (cross-examine a design, devil's advocate, second opinion with critique), run sudo (or another privileged/secret-entry command) safely, or check another agent's quota/usage. **Workflow-only**, for the **Herdr desktop app** (`hc` + `herdr-app`).

**Repository**: https://github.com/cheahhl814/herdr-lab

> [!NOTE]
> Current version: **v0.47.0** (updated 2026-12-21). The workflow is split into a router master + four independently symlinkable sub-skills: `herdr-lab-delegation` (planning, `hc` launch and wait, verification, saved teams), `herdr-lab-parallel`, `herdr-lab-brainstorm` and `herdr-lab-desktop-mods`. v0.40.0 removed support for the old `herdr` TUI CLI; v0.41.0 merged the `desktop` sub-skill into `delegation`; v0.42.0 adds verification receipts, provenance pins in the batch ledger, and an irreversible-actions list; v0.43.0 adds the `batch-plan` live plan pane (`herdr-batch.py plan <ledger>`) with a diagram per mode and an optional `role` per seat; v0.44.0 opens it from every mode's instructions and adds a roster view for saved agent teams; v0.45.0 teaches the `herdr-lab-desktop-mods` skill how to make a mod's UI look modern (headless `gpui-base` components, colour, motion, rich-text sanitisation) and restricts screenshots to `herdr-app shot`; v0.46.0 modernizes the plan pane (status colours and pills, urgent seats first, curved dependency links, a layout that reflows in narrow panes); v0.47.0 records the user's subscriptions in the routing profile so model choice follows what they pay for.

## Contents

- [Why this skill exists](#why-this-skill-exists)
- [Installation](#installation)
- [Workflow phases](#workflow-phases)
- [Plan pane](#plan-pane)
- [Fleet composition (§4.7)](#fleet-composition-47)
- [Repo layout](#repo-layout)
- [Update check](#update-check)
- [Hard guarantees](#hard-guarantees)
- [Provenance & License](#provenance--license)

## Why this skill exists

`hc` and `herdr-app` ship their own manuals. This skill **does not repeat them** — it defines the workflow around them: when to delegate, who to launch, how to verify, how to recover, and how to run a multi-agent brainstorm. For flags read `docs-corpus/herdr-desktop/` or the live `--help`.

v0.40.0 dropped the old `herdr` TUI CLI; the last release supporting it is v0.39.1 (commit `fca3e89`). As of 2026-11-09 the desktop ships no usage or quota meter; `desktop-mods` explains how to build one.

## Installation

This is an **agent skill**, not a user-facing library. There is no `pixi.toml` and no `pixi install` step — the skill is pure Markdown + a single Python importer.

**Option A — give your agent this prompt (recommended):**

```text
Install the herdr-lab skill from
https://github.com/cheahhl814/herdr-lab —
clone it into your agent's skills directory (the path your agent watches
for skills). Then read SKILL.md (the router) and the sub-skill SKILL.md
you need (delegation/SKILL.md for delegation, parallel/SKILL.md for fan-out of independent subtasks, brainstorm/SKILL.md
for bidirectional critique rounds). Confirm when the environment is
ready.
```

**Option B — manual install:**

```bash
git clone https://github.com/cheahhl814/herdr-lab.git
# Symlink into your agent's skills directory. On Pi:
mkdir -p ~/.pi/agent/skills
ln -sf "$(pwd)/herdr-lab" ~/.pi/agent/skills/herdr-lab
# Each sub-skill also runs standalone (own frontmatter).
# Keep the symlink name == the sub-skill's frontmatter name, so the
# directory a skill is discovered under and the skill it declares agree:
ln -sf "$(pwd)/herdr-lab/delegation" ~/.pi/agent/skills/herdr-lab-delegation
ln -sf "$(pwd)/herdr-lab/brainstorm" ~/.pi/agent/skills/herdr-lab-brainstorm
ln -sf "$(pwd)/herdr-lab/parallel" ~/.pi/agent/skills/herdr-lab-parallel
ln -sf "$(pwd)/herdr-lab/desktop-mods" ~/.pi/agent/skills/herdr-lab-desktop-mods
```

> [!TIP]
> If your harness reads `~/.agents/skills/` instead of `~/.pi/agent/skills/`, symlink into that directory instead — same links, same names. Both the router (`herdr-lab`) and the four sub-skills (`herdr-lab-delegation`, `herdr-lab-parallel`, `herdr-lab-brainstorm`, `herdr-lab-desktop-mods`) are then discovered independently, and each sub-skill still reaches the shared `docs-corpus/` and `bin/` through its link into this repo.

The skill does **not** install any third-party Python packages at install time. The tools it ships (`bin/herdr-batch.py`, the §1.6 batch ledger, and `bin/herdr-capabilities.py`) are stdlib-only.

## Workflow phases

The skill is a **router master + four sub-skills**. `SKILL.md` routes; the sub-skills do the work. Each sub-skill has its own frontmatter (name, description, version, triggers) and can be symlinked as a standalone skill.

| Path | Skill name | When it is read |
|:-----|:-----------|:----------------|
| `SKILL.md` | `herdr-lab` | Router: detects the intent, then routes; fires on bare "use herdr" |
| `delegation/SKILL.md` | `herdr-lab-delegation` | delegate / parallel batch / sudo / saved teams — approval preflight, fleet composition, tiers, `hc` launch, wait, recovery, merge-back, ledger, verification |
| `parallel/SKILL.md` | `herdr-lab-parallel` | homogeneous fan-out of one task to N seats — independence precheck, 2–5 concurrent-seat cap, per-seat tier/effort table, barrier, merge + verify |
| `brainstorm/SKILL.md` | `herdr-lab-brainstorm` | critique rounds — R0 draft → R1 anonymized cross-critique → R2 decision round → synthesis + Dissent |
| `desktop-mods/SKILL.md` | `herdr-lab-desktop-mods` | customize the desktop window — clone/write mods and layouts, install community ones, usage meters |

> [!TIP]
> Every gated decision in §4-§4.7 surfaces back to the user via `ask_user_question` (Evidence + Recommend + Options) rather than auto-picking. This mirrors how Claude Code and OpenCode surface their permission prompts.

## Plan pane

`python3 bin/herdr-batch.py plan <ledger>` opens a live, read-only pane beside the terminal that follows a batch ledger. It draws one diagram per mode, and the seats show the harness icon, an optional `role` label and live status. Green means verified, amber working, violet awaiting check, red blocked or lost; a callout and the list put the seats that need attention first. A spinner means working, a pulse means blocked, and dots run along active links. Links are dashed until the seat above is verified. Narrow panes reflow. The stills below show the real pane on made-up demo ledgers.

| Delegation: waves follow `after` | Parallel: seats feed a verification barrier |
|:--:|:--:|
| ![Delegation pane: scout verified, builder working, docs blocked, reviewer waiting](mods/batch-plan/screenshots/delegation.png) | ![Parallel pane: barrier 2/3 with a merge seat waiting](mods/batch-plan/screenshots/parallel.png) |

| Brainstorm: R1 cross-critique | Brainstorm: synthesis, R2 skipped |
|:--:|:--:|
| ![Brainstorm pane at R1 with three seats around the lead](mods/batch-plan/screenshots/brainstorm-r1.png) | ![Brainstorm pane at synthesis with R2 shown as skipped](mods/batch-plan/screenshots/brainstorm-synthesis.png) |

For a saved agent team (`delegation/references/saved-team.md`), `herdr-batch.py new --mode team --team .agent-team/team.json` seeds one idle row per seat and the pane shows the team as it works: the lead hands each seat its task (arrow down), each seat records its result in `handoff.md` (arrow into the shared bar), seats with no task are dimmed as on call, and a launched seat lights up. Seats never talk to each other, so no links are drawn between them.

![Team pane: the lead feeds three seats, the scout running, all feeding the handoff.md bar](mods/batch-plan/screenshots/team.png)

## Fleet composition (§4.7)

Before any launch, the skill decides **how many harnesses** to involve, **which harness per seat**, and **which model per seat** — in that order. §4.6 picks a model for one task on one seat; §4.7 covers the fleet.

| Decision | Rule |
|:---------|:-----|
| **Fleet size** | Prescriptive table by intent — delegation 1 seat (N for N sub-tasks, 2 max for a cross-check); brainstorm 4–5 divergent, 3–5 convergent, 2–3 factual, 2–4 synthesis. **Hard cap 5 concurrent seats** (sequential waves are fine; a merged or lost ledger row frees its slot) unless the user asks. |
| **Harness spread** | Implementation batches: same harness/family across seats (consistency, one quota plan). Brainstorm: **distinct harnesses AND distinct model families** — and the **orchestrator's own model family counts as a seat's**, since it writes the R0 draft. |
| **Model per seat** | Each seat gets its own tier and tier-matched model (§4.6). Implementation: one family across seats. Brainstorm: deliberately different families, at least one on another provider when available. |
| **Budget** | N concurrent seats on one provider account burn that window N times over. Probes are harness-local; shrink the fleet, spread accounts, or ask — never launch N seats into a wall of 429s. |
| **Record** | A fleet-plan line before the first launch; the §1.6 ledger row carries `tier`, `harness` and `model` (`bin/herdr-batch.py` gained a `model` field in v0.25.0), plus optional provenance pins `pin_code`/`pin_pipeline`/`pin_data`. |

Model *names* are never hardcoded — §4.6 re-discovers them at call time.

### Knowing what this machine actually has

Documentation says what a harness **supports**; it is not an inventory of the machine you are running on. Availability is answered by a local probe, `bin/herdr-capabilities.py` (§4.6 step 2):

```bash
python3 bin/herdr-capabilities.py              # fleet table
python3 bin/herdr-capabilities.py --json       # machine-readable
python3 bin/herdr-capabilities.py --no-models  # fast pass, no model listing
```

| Signal | Source | What it tells you |
|:-------|:-------|:-----------------|
| Installed | `command -v <executable>` | Which harnesses are actually on PATH here. |
| Models | `pi --list-models`, `cmd --list-models`, `opencode models`, `ollama list` | What each installed harness can run. Harnesses with no CLI list (claude/codex/copilot/agy/gemini) pick the model in-TUI (`/model`) and report quota in-TUI (`/usage`, `/status`). |

Run it once per session and reuse the result; re-run it if a seat fails to start. A missing binary is a fact to report, not a gap to work around silently.

### Your routing profile (optional)

The probe knows what is installed, not what you pay for. Tell it in `~/.config/herdr/routing.json`:

```bash
mkdir -p ~/.config/herdr
cp bin/routing.example.json ~/.config/herdr/routing.json   # then edit
```

- **Tier picks** (`T0`–`T3`): the harness and model to use for each task tier, so the agent stops asking.
- **`subscriptions`**: each plan you have, the harnesses that draw on it, its limits, what happens when it runs out, and per-model allowances or free caps. The agent uses it to spend free and high-allowance models first and to count seats per account.

The file is yours: the skill reads it and never writes it. The probe checks it on every run, flagging an uninstalled harness, a model that is no longer listed, a passed renewal or `until` date, and entries older than 60 days. Without the file, the agent asks once which plans you have. Format: [`delegation/references/preflight-tiers.md`](delegation/references/preflight-tiers.md) step 0.

### Natural-language triggers

Trigger phrases (from SKILL.md `triggers:` frontmatter):

```text
- user mentions Herdr by name
- delegate a task to another coding agent
- run agents in parallel / multiple agents at once
- brainstorm / debate / get a second opinion with critique together with other agents (brainstorm sub-skill)
- cross-examine / stress-test / poke holes in my design or plan using another agent (brainstorm sub-skill)
- play devil's advocate against my approach (brainstorm sub-skill)
- get multiple agents to converge on / vote on a design decision (brainstorm sub-skill)
- run sudo or another privileged command safely
- check another agent's model/quota/usage
```

The brainstorm trigger family (added in v0.15.0/v0.15.1) routes to the bidirectional brainstorm mode, NOT a one-shot §1 opinion poll (plain "ask another agent X" without a critique/exchange signal still routes to plain §1 delegation).

## Repo layout

```text
herdr-lab/
├── SKILL.md                 # Router master: routes to a sub-skill
├── delegation/
│   ├── SKILL.md             # herdr-lab-delegation: planning, hc launch/wait, verification (independently symlinkable)
│   ├── references/          # hc.md, launch-config.md, preflight-tiers.md, fleet-composition.md, recovery.md, saved-team.md, live-tests.md
│   ├── templates/           # lean (read-only, T0/T3) + heavy (T1/T2) seat templates for seven harnesses + README
│   └── README.md            # sub-skill README (public face)
├── brainstorm/
│   ├── SKILL.md             # herdr-lab-brainstorm: bidirectional critique rounds (independently symlinkable)
│   └── README.md            # sub-skill README (public face)
├── parallel/
│   ├── SKILL.md             # herdr-lab-parallel: fan one task out to N seats behind one barrier (independently symlinkable)
│   └── README.md            # sub-skill README (public face)
├── desktop-mods/
│   ├── SKILL.md             # herdr-lab-desktop-mods: mods, layouts, keys for herdr-app
│   └── README.md
├── docs-corpus/             # Shared offline snapshots of the desktop app
├── mods/
│   └── batch-plan/          # live plan pane for a batch ledger, installed by `herdr-batch.py plan` (+ screenshots/)
├── bin/
│   ├── herdr-batch.py       # §1.6 batch ledger (new/set/show/todo/plan)
│   ├── herdr-capabilities.py # §4.6 local fleet probe (installed / models / routing check)
│   ├── install-templates.sh # install delegation/templates/*.md into ~/.config/herdr-core/templates/ (no-overwrite)
│   ├── routing.example.json # example ~/.config/herdr/routing.json: tier picks + subscriptions
│   ├── test_routing_check.py # self-check for the probe's routing validation
│   ├── test_ledger_pins.py  # self-check for the ledger (pins, after, rounds, role, mode)
│   └── test_plan_logic.mjs  # self-check for the plan pane logic (run with node)
├── CHANGELOG.md             # release history
├── LICENSE                  # MIT
└── .gitignore
```

There is intentionally **no** `pixi.toml` / `pixi.lock` / `scaffold-render.py` / `skill-update-check.py`. This skill is pure workflow + one Python CLI; dependency management happens upstream (the agent's runtime).

## Update check

```bash
# From a clone of this repo
git fetch origin
git rev-parse --verify HEAD                    # local HEAD
git rev-parse --verify origin/main             # upstream HEAD
```

| Verdict | Meaning |
|:--------|:--------|
| Match | UP-TO-DATE |
| Local ahead | Unpushed local commits; no action needed |
| Upstream ahead | Behind; consider re-pulling — compare against [CHANGELOG.md](CHANGELOG.md) |
| `git fetch` failed | Offline / network issue; informational only |

## Hard guarantees

- **Workflow-only** — the skills order steps and list recovery paths without repeating the `hc` / `herdr-app` manuals; a drift rule at the bottom enforces this.
- **Grounded flags** — a recommended flag comes from `docs-corpus/herdr-desktop/` or the live `--help`, not the agent's memory.
- **No poll loops** — waiting goes through `hc wait`.
- **Shared assets, one copy** — `docs-corpus/` and `bin/` live only at the root; sub-skills reach them as `../docs-corpus/` and `../bin/`. `bin/` ships `herdr-batch.py` (§1.6 ledger), `herdr-capabilities.py` (§4.6 fleet probe) and `install-templates.sh`.
- **No headless harness launches** — the primary harness never starts another harness in headless/non-interactive mode (`-p`, `--print`, `-ne`, `exec`, piped stdin). Every seat is an interactive `hc` program, where lifecycle, verification (§2), and recovery (§3) apply. This is absolute across all tiers — no headless exception anywhere in the skill.

## Provenance & License

Built with the [bioinfo-skill-creator](https://github.com/cheahhl814/bioinfo-skill-creator) meta-skill (v1.1.0). The flat workflow-library layout (no preflight → run → qc sub-skill chain) is intentional — herdr-lab is a **single skill for one human conversational workflow**, not a batch pipeline.

Released under the MIT License — see the `LICENSE` file in this repository for details.

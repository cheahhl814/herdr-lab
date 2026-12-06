# herdr-lab

[![Version](https://img.shields.io/badge/version-0.40.0-blue)](#installation)
[![Type](https://img.shields.io/badge/type-agent%20skill-blueviolet)](#installation)
[![Built with](https://img.shields.io/badge/built%20with-bioinfo--skill--creator-orange)](https://github.com/cheahhl814/bioinfo-skill-creator)

Use when the user mentions Herdr, asks to delegate to another agent, run parallel agents, brainstorm/debate with other agents (cross-examine a design, devil's advocate, second opinion with critique), run sudo (or another privileged/secret-entry command) safely, or check another agent's quota/usage. **Workflow-only**, for the **Herdr desktop app** (`hc` + `herdr-app`).

**Repository**: https://github.com/cheahhl814/herdr-lab

> [!NOTE]
> Current version: **v0.40.0** (updated 2026-12-06). The workflow is split into a router master + five independently symlinkable sub-skills: `herdr-lab-desktop` (`hc` mechanics, saved teams), `herdr-lab-delegation` (§1-§5 planning and verification), `herdr-lab-parallel`, `herdr-lab-brainstorm` and `herdr-lab-desktop-mods`. v0.40.0 removes support for the old `herdr` TUI CLI.

## Contents

- [Why this skill exists](#why-this-skill-exists)
- [Installation](#installation)
- [Workflow phases](#workflow-phases)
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
you need (desktop/SKILL.md and delegation/SKILL.md for delegation, parallel/SKILL.md for fan-out of independent subtasks, brainstorm/SKILL.md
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
ln -sf "$(pwd)/herdr-lab/desktop" ~/.pi/agent/skills/herdr-lab-desktop
ln -sf "$(pwd)/herdr-lab/desktop-mods" ~/.pi/agent/skills/herdr-lab-desktop-mods
```

> [!TIP]
> If your harness reads `~/.agents/skills/` instead of `~/.pi/agent/skills/`, symlink into that directory instead — same links, same names. Both the router (`herdr-lab`) and the five sub-skills (`herdr-lab-delegation`, `herdr-lab-parallel`, `herdr-lab-brainstorm`, `herdr-lab-desktop`, `herdr-lab-desktop-mods`) are then discovered independently, and each sub-skill's `docs-corpus` / `bin` symlinks still resolve.

The skill does **not** install any third-party Python packages at install time. The tools it ships (`bin/herdr-batch.py`, the §1.6 batch ledger, and `bin/herdr-capabilities.py`) are stdlib-only.

## Workflow phases

The skill is a **router master + five sub-skills**. `SKILL.md` routes; the sub-skills do the work. Each sub-skill has its own frontmatter (name, description, version, triggers) and can be symlinked as a standalone skill.

| Path | Skill name | When it is read |
|:-----|:-----------|:----------------|
| `SKILL.md` | `herdr-lab` | Router: detects the intent, then routes; fires on bare "use herdr" |
| `desktop/SKILL.md` | `herdr-lab-desktop` | delegate / parallel batch / sudo / saved teams — `hc` + `herdr-app` launch, wait, recovery |
| `delegation/SKILL.md` | `herdr-lab-delegation` | read with `desktop`: approval preflight, worktree merge-back, batch ledger, verification, quota and permission flags, tiers, fleet composition, secret rules |
| `parallel/SKILL.md` | `herdr-lab-parallel` | homogeneous fan-out of one task to N seats — independence precheck, 2–5 seat cap, per-seat tier/effort table, barrier, merge + verify |
| `brainstorm/SKILL.md` | `herdr-lab-brainstorm` | critique rounds — R0 draft → R1 anonymized cross-critique → R2 decision round → synthesis + Dissent |
| `desktop-mods/SKILL.md` | `herdr-lab-desktop-mods` | customize the desktop window — clone/write mods and layouts, install community ones, usage meters |

> [!TIP]
> Every gated decision in §4-§4.7 surfaces back to the user via `ask_user_question` (Evidence + Recommend + Options) rather than auto-picking. This mirrors how Claude Code and OpenCode surface their permission prompts.

## Fleet composition (§4.7)

Before any launch, the skill decides **how many harnesses** to involve, **which harness per seat**, and **which model per seat** — in that order. §4.6 picks a model for one task on one seat; §4.7 covers the fleet.

| Decision | Rule |
|:---------|:-----|
| **Fleet size** | Prescriptive table by intent — delegation 1 seat (N for N sub-tasks, 2 max for a cross-check); brainstorm 4–5 divergent, 3–5 convergent, 2–3 factual, 2–4 synthesis. **Hard cap 5** unless the user asks. |
| **Harness spread** | Implementation batches: same harness/family across seats (consistency, one quota plan). Brainstorm: **distinct harnesses AND distinct model families** — and the **orchestrator's own model family counts as a seat's**, since it writes the R0 draft. |
| **Model per seat** | Each seat gets its own tier and tier-matched model (§4.6). Implementation: one family across seats. Brainstorm: deliberately different families, at least one on another provider when available. |
| **Budget** | N concurrent seats on one provider account burn that window N times over. Probes are harness-local; shrink the fleet, spread accounts, or ask — never launch N seats into a wall of 429s. |
| **Record** | A fleet-plan line before the first launch; the §1.6 ledger row carries `tier`, `harness` and `model` (`bin/herdr-batch.py` gained a `model` field in v0.25.0). |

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
| Models | `pi --list-models`, `opencode models`, `ollama list` | What each installed harness can run. Harnesses with no CLI list (claude/codex/copilot/agy/gemini) pick the model in-TUI (`/model`) and report quota in-TUI (`/usage`, `/status`). |

Run it once per session and reuse the result; re-run it if a seat fails to start. A missing binary is a fact to report, not a gap to work around silently.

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
│   ├── SKILL.md             # herdr-lab-delegation: planning + verification rules (independently symlinkable)
│   ├── references/          # launch-config.md (§4, §4.5), fleet-composition.md (§4.7)
│   ├── README.md            # sub-skill README (public face)
│   ├── docs-corpus -> ../docs-corpus
│   └── bin -> ../bin
├── brainstorm/
│   ├── SKILL.md             # herdr-lab-brainstorm: bidirectional critique rounds (independently symlinkable)
│   ├── README.md            # sub-skill README (public face)
│   ├── docs-corpus -> ../docs-corpus
│   └── bin -> ../bin
├── parallel/
│   ├── SKILL.md             # herdr-lab-parallel: fan one task out to N seats behind one barrier (independently symlinkable)
│   ├── README.md            # sub-skill README (public face)
│   ├── docs-corpus -> ../docs-corpus
│   └── bin -> ../bin
├── desktop/
│   ├── SKILL.md             # herdr-lab-desktop: hc + herdr-app delegation (independently symlinkable)
│   ├── references/          # recovery.md (§2), saved-team.md (§6), live-tests.md
│   ├── README.md
│   ├── templates/           # lean (read-only, T0/T3) + heavy (T1/T2) seat templates for seven harnesses + README + installer docs
│   ├── docs-corpus -> ../docs-corpus
│   └── bin -> ../bin
├── desktop-mods/
│   ├── SKILL.md             # herdr-lab-desktop-mods: mods, layouts, keys for herdr-app
│   ├── README.md
│   ├── docs-corpus -> ../docs-corpus
│   └── bin -> ../bin
├── docs-corpus/             # Shared offline snapshots of the desktop app
├── bin/
│   ├── herdr-batch.py       # §1.6 batch ledger (new/set/show/todo)
│   ├── herdr-capabilities.py # §4.6 local fleet probe (installed / models / routing check)
│   ├── install-templates.sh # install desktop/templates/*.md into ~/.config/herdr-core/templates/ (no-overwrite)
│   └── test_routing_check.py # self-check for the probe's routing validation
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
- **Shared assets via symlinks** — `docs-corpus/` and `bin/` live once at the root; per-sub-skill relative symlinks keep every path inside the sub-skill SKILL.mds resolving, whether loaded via the router or as a symlinked standalone skill. `bin/` currently ships `herdr-batch.py` (§1.6 ledger), `herdr-capabilities.py` (§4.6 fleet probe).
- **No headless harness launches** — the primary harness never starts another harness in headless/non-interactive mode (`-p`, `--print`, `-ne`, `exec`, piped stdin). Every seat is an interactive `hc` program, where lifecycle, verification (§2), and recovery (§3) apply. This is absolute across all tiers — no headless exception anywhere in the skill.

## Provenance & License

Built with the [bioinfo-skill-creator](https://github.com/cheahhl814/bioinfo-skill-creator) meta-skill (v1.1.0). The flat workflow-library layout (no preflight → run → qc sub-skill chain) is intentional — herdr-lab is a **single skill for one human conversational workflow**, not a batch pipeline.

Released under the MIT License — see the `LICENSE` file in this repository for details.

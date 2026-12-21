---
name: herdr-lab
description: 'Use when the user mentions Herdr, delegates to another coding agent, runs parallel agents or batches, runs sudo or privileged commands in a managed terminal, brainstorms or debates with other agents, or customizes the Herdr desktop app. Router for the herdr-lab family: sends each intent to herdr-lab-delegation, -parallel, -brainstorm or -desktop-mods.'
version: 0.47.0
updated: "2026-12-21"
triggers:
  - user mentions Herdr by name
  - delegate a task to another coding agent, or run agents in parallel
  - brainstorm, debate or get a second opinion with critique from other agents
  - customize the Herdr desktop app with mods
requires:
  - Herdr desktop app (hc >= 0.1.18, herdr-app >= 0.1.13, HC_TERMINAL_SOCKET set)
---

# herdr-lab — router (master)

This file routes; it does not perform. The workflow is split into four independently triggerable sub-skills, each with its own frontmatter and trigger set:

| User intent                                                                                                                                                                                                                      | Sub-skill                                            | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "delegate this to claude / codex / opencode", "run these agents in parallel", "which model should I use", "how many agents should I run", "check another agent's quota/usage", "run sudo" | `delegation/SKILL.md` — **herdr-lab-delegation** | approval preflight, fleet composition, task tiers, `hc` launch, placement, wait, recovery, permission flags, quota pre-flight, routing profile and subscriptions, worktree merge-back, batch ledger, verification, goldfish review, sudo steps, seat templates |
| "fan out this task / run N parallel subagents / batch of independent subtasks", homogeneous fan-out of one task to N seats | `parallel/SKILL.md` — **herdr-lab-parallel** | Independence precheck, 2-5 concurrent-seat cap, per-seat tier + effort table, lean read-only template preference, single barrier (`hc wait --children all`), merge + per-subtask acceptance check |
| "brainstorm with other agents", "debate these two designs", "devil's advocate against my approach", "cross-examine / stress-test my plan", "have the agents argue it out and converge", "second opinion *with critique*"         | `brainstorm/SKILL.md` — **herdr-lab-brainstorm**     | R0 independent draft → R1 anonymized cross-critique relay → R2 decision round (only if disagreement remains) → synthesis with a Dissent section; response contract, sub-mode table (divergent / convergent / synthesis), round barrier & blocked-seat handling, anti-sycophancy rules                                                                                                                                                                    |
| "create / resume / delete an agent team" (saved in the workspace, session IDs kept, nothing left running) | `delegation/SKILL.md` §6 — **herdr-lab-delegation** | `.agent-team/team.json`, per-harness resume and the 250k compaction cap, `handoff.md` for shared state |
| "customize / restyle the Herdr app", "write or install a herdr-app mod or layout", "add a usage meter to Herdr"                                                                                                                | `desktop-mods/SKILL.md` — **herdr-lab-desktop-mods** | clone-before-edit, `check` → `status` → `shot` loop, community layout/mod install rules, usage meters                                                                                                                                                                                                                                                                                                                                     |

## Dispatch rules

1. **Read only what the intent maps to**, per the table; never inline sub-skill content back into this router. Homogeneous fan-out (same kind of work, N seats) → `parallel/SKILL.md`; heterogeneous deep tasks → delegation (fleet composition is its §4.7; §4.6 covers a single seat). Fleet sizing, tier matching and model choice live in delegation §4.6/§4.7 regardless of seat mode.
2. **One-shot question vs. critique exchange.** "Ask another agent what X" with no exchange signal is **plain delegation** (`delegation/SKILL.md` §1). A critique / exchange / "have them respond to each other" signal is **brainstorming** (`brainstorm/SKILL.md`). Plain "ask another agent" is never an excuse to run the full R0→R1→R2 protocol.
3. **Parallel and brainstorm build on delegation:** read `delegation/SKILL.md` with them.
4. **Bare "use herdr" / "delegate this"** → delegation. Brainstorm is the opt-in elaboration.
5. **Mixed request ("brainstorm, then have the best one implement it")** → run the brainstorm round first (it ends in a decision + Dissent), then run the delegation sequence for the implementation. Do not collapse them into one session of agents.
6. **Shared assets live once at the root:** `docs-corpus/` (offline captures and docs for the desktop app) and the `bin/` scripts — `herdr-batch.py` (§1.6 batch ledger), `herdr-capabilities.py` (§4.6 local fleet probe). `mods/` holds the mods this family ships (`batch-plan`, installed by `herdr-batch.py plan`). Sub-skills reach them as `../docs-corpus/` and `../bin/`, relative to the sub-skill's real folder.
7. **Standalone use.** All four sub-skills carry their own frontmatter, so each can be symlinked on its own (`herdr-lab-delegation`, `herdr-lab-parallel`, `herdr-lab-brainstorm`, `herdr-lab-desktop-mods`) and will trigger without this router. Link, do not copy: `../bin/` and `../docs-corpus/` resolve only from inside this repo.
8. **Never invent a CLI flag.** `hc` / `herdr-app` flags come from `docs-corpus/` or the live `--help`; harness flags come from the harness's local `--help`.
9. **Availability is machine-local, and only a probe knows it.** Documentation, including `docs-corpus/`, describes another machine, not this one. When the request depends on which harnesses or models exist, the delegation sub-skill runs its local probe (`bin/herdr-capabilities.py`, §4.6 step 2) on the machine it is running on — never a remembered list, never another box's corpus capture. What the user **pays for** comes from their optional `~/.config/herdr/routing.json` (tier picks plus `subscriptions`: plans, the harnesses that share them, limits, per-model allowances), which the probe also checks. If the file is missing, the probe says so: ask the user once which plans they have, and point them to `bin/routing.example.json` and the README's "Your routing profile" section. The skill reads that file and never creates or edits it.
10. **Desktop app only.** This family drives `hc` and `herdr-app`; it does not support the old `herdr` TUI CLI, and `herdr agent/pane/...` commands are never used.

## Versioning

The master router and all four sub-skills share one version number (currently 0.47.0). Bump all five together whenever the family changes, and keep `README.md` and `CHANGELOG.md` in sync with the same release.

---
name: herdr-lab-delegation
description: 'herdr-lab delegation core for the Herdr desktop app. Use when the user delegates to another coding agent, runs agents in parallel, needs a privileged/secret-entry command, or asks about another agent''s quota/usage. Planning, verification and fleet rules (§1-§5): approval preflight, worktree merge-back, batch ledger (bin/herdr-batch.py), goldfish review, model discovery and quota pre-flight, permission flags, task tiers (T0-T3), fleet composition. Launch, wait, recovery and sudo mechanics through `hc` are in herdr-lab-desktop; read both.'
version: 0.40.0
updated: "2026-12-06"
triggers:
  - user mentions Herdr by name
  - delegate a task to another coding agent
  - run agents in parallel / multiple agents at once
  - run sudo or another privileged command safely
  - check another agent's model/quota/usage
requires:
  - Herdr desktop app (hc, herdr-app; HC_TERMINAL_ID set)
  - herdr-lab-desktop for launch, wait and recovery mechanics
  - docs-corpus/ present (reached via the docs-corpus symlink sibling of this file, or alongside the herdr-lab router)
disable-model-invocation: true
---

This workflow is opt-in: use it only when the user explicitly invokes it (see triggers above). This file holds the planning and verification rules; `desktop/SKILL.md` holds the `hc` / `herdr-app` mechanics.

**docs-corpus**: `docs-corpus/herdr-desktop/` holds verbatim `--help` captures and online docs for `hc` and `herdr-app`. It holds nothing per harness: for harness flags run the local `<harness> --help`. Never invent a flag.

### Orchestration preflight (required before any secondary harness)

Before any `hc run`, `herdr-app do tab.new` or template launch, present a compact launch plan and wait for explicit user approval. A request to "delegate" approves the work, not the seat plan or budget. If the user already supplied a complete seat plan plus a go-ahead, treat that as approval and echo it in one line rather than restating it. Otherwise the plan must include:

- **Objective and done condition** — what the secondary harness must deliver, and how you will know it is finished.
- **Subtask breakdown** — independent units, dependencies, and write conflicts; one row per subtask.
- **Tier per subtask** — T0–T3 per §4.6; use it for model, effort, and seat count.
- **Seat plan** — for each seat: role, harness, provider/model (from the local probe, never remembered names), effort, approval posture (name yolo explicitly if used), cwd/worktree, placement (hidden unless asked, desktop "Seat placement"), and its acceptance check.
- **Verification and merge order** — how results are checked, integrated, and cleaned up.
- **Budget/quota and unknowns** — expected seats, shared-account impact, any `:cloud`/local limits, and anything that would change the plan.

Keep it short enough to scan. A single read-only seat may use a one-line plan (harness/model, read-only, placement); use the full list for 2+ seats, write seats, or any non-default posture. If the user asks for changes, revise and ask again; do not launch until they approve. Re-ask before any material change: seat added/removed/swapped, harness/model change, escalation to yolo/unattended, cwd change, exceeding the 5-seat cap, or re-dispatching a lost seat. After approval, write the §4.7.7 fleet-plan line (the compact form of this plan) and the §1.6 ledger rows before the first launch. This is an orchestration checkpoint, not a mandate to create `PLAN.md`; create one only when the delegated work is itself a repo implementation task and the user wants a plan file. If the host has a plan-approval step (e.g. plan mode), present the plan there; otherwise ask directly. Do not invoke an external prompt-optimization skill as a gate; it may be used after approval only to tighten an individual seat prompt. This gate applies to parallel and brainstorm launches too (one approval per fleet/round set, not per seat). A privileged/sudo terminal is not a harness seat and follows §5.

## §1 Delegation sequence (core)

1. **Decide the fleet before launching anything.** The seat count is not given to you — derive it: **fleet size → harness spread → model per seat → budget check → fleet plan** (§4.7, ending with the plan line in §4.7.7). Present that plan through the Orchestration preflight above and wait for approval.
2. **Isolate concurrent writers** (decide before launch): if two or more agents will WRITE to the same git repo at once, give each its own worktree (`git worktree add ../<repo>-wt-<agent> -b <branch>`, then `hc run --cwd <wt>`) and integrate through §1.5, where conflicts are visible instead of silently interleaved. Sharing a tree fails silently (index.lock races, test runs contaminated by a neighbor's half-finished edits, clobbered build state). Not needed for advisory/brainstorm seats that write only to /tmp briefs, disjoint directories with explicit ownership, or serial work: N writers > 1 → isolate; N readers / 1 writer → share the tree.
3. **Launch, wait and read** through `desktop/SKILL.md` §1. Name seats `<task-slug>-<harness>` (the §1.6 ledger join key).
4. **Wait on every seat.** Fire-and-forget only if the **user** explicitly asked — never choose it for convenience.
   - **Workspace hygiene expectation:** secondary harnesses may get no hygiene hook, so state it in the task brief: keep the workspace tidy and clean up scratch/untracked files you created before finishing. Leaving them behind is a failed task.
   - **Batch dispatch:** launch every seat before waiting on any. **Staged dispatch for expensive or hard-to-verify batches** (image/doc generation, long migrations, anything with no cheap pass/fail marker): send 1 first, verify it per §2 on a representative case, then dispatch the remainder; otherwise a systemic defect multiplies N times.
5. **Verify** per §2 before treating the task as done, then relay the agent's actual output (not just "done") — the user cannot see a hidden seat.

> **No headless harness launches — ever.** Never launch another harness in non-interactive mode: no `-p` / `--print` / `-ne` / `exec` / piped-stdin invocation, through `hc` or a direct shell call. A headless run has no lifecycle, no §2 states and no §3 recovery — a blocked sub-agent hangs silently. This is absolute for **all** tiers, including short read-only T3 work (§4.6). "One-shot" always means *one delegated opinion from one interactive seat*.

## §1.5 Worktree merge-back (after a multi-writer batch)

Applies whenever §1's isolation rule produced 2+ worktrees. Never leave this to improvisation — this is where batches with several writing agents fail or leave stray worktrees and branches behind.

1. **Gate on verification**: every writing agent in the batch must have settled AND passed the §2 output check first. Never merge an unverified worktree.
2. **Review each worktree**: `git diff --stat <base>...HEAD` in the worktree, plus run its tests there (`hc run --cwd <wt> -- <test command>`). Record the result in the §1.6 ledger.
3. **Merge one at a time** into an integration branch, smallest diff first, re-running the test suite after each merge.
4. **Conflicts go back to the owning agent** — never resolve them silently yourself. `hc send` it the conflict (it runs `git merge <integration-branch>` inside its own worktree), wait, and re-verify per §2. After 2 failed merge rounds per agent, escalate to the user.
5. **Cleanup**: `git worktree remove <path>` per worktree, and `hc kill` / `hc rm` your seats. Never delete a branch without asking the user; removing a dirty worktree needs `--force`, which is itself ask-first.

## §1.6 Batch ledger (interruption-survivable state)

For any batch of 2+ agents — and any single long-running delegation you might need to resume after context loss — keep a JSON ledger via `bin/herdr-batch.py` (reached through the `bin/` symlink sibling of this file; stdlib-only, see its `--help`). One row per agent: `{agent_name, task, tier, harness, model, terminal, worktree, session_id, state, verified}` — `tier`, `harness` and `model` carry the fleet plan (§4.7.7), so the fleet survives context loss. `terminal` is the `hc` address (`t7`, or `machine/t7`).

- **Update the row at every state transition** (start, each §3 recovery, verification, merge-back) — once a batch outgrows a single turn, the ledger, not your context, is the source of truth.
- **Resume after context compaction**: `hc ls`, match rows by seat name (that is why the `<task-slug>-<harness>` naming matters).
- **Lost seat** (gone from `hc ls`, or only a recovered shell): mark the row `lost`; re-dispatch only with user approval.

## §2 Verification & completion rules

> CRITICAL: A settled `done` or `idle` lifecycle is NOT completion by itself. Always read the output and match it against an explicit completion signal (the content the agent was asked to produce) before reporting the task finished. A settlement can be false — see §3.

Status comes only from the program's own reports (`idle|working|done|blocked|error` in `hc get`); never infer it from screen text. A seat with no status is not-ready: read it.

- Long answers: ask the agent to write the full response to a `.md` file and read that file.
- Suggested prompt chips on a screen are UI suggestions only — never treat them as sent prompts or auto-send them.
- **Verification economics**: re-checking is for changed inputs, not ceremony. Reuse a check's existing result when its inputs are unchanged (a handoff to another agent, a re-read, or a re-prompt does NOT by itself invalidate evidence or require a second full suite); rerun only checks whose inputs changed, whose results are stale relative to later edits, or that contradict other evidence. Conversely, never carry evidence forward across an edit that could have affected it. The expensive failure is double-sided: re-running an already-green suite burns the batch's time budget without adding information, and trusting a stale green result hides a regression.

## §2.5 Goldfish review (fresh-reader check)

One fresh seat checks what the lead wrote or accepted, knowing none of the history. Adapted from Google's Elephant-Goldfish Model (github.com/google/elephant-goldfish-model); its effectiveness is not measured.

**Use it for:** a cross-check of another seat's work (§4.7.2); a T2 write brief before dispatch (optional); a brainstorm synthesis (brainstorm step 4). Skip it for T0, mechanical, or cheaply testable work.

**Seat:** read-only (T3), a new session never reused, a different model family where available (else say so). List it in the plan from the start; it counts toward the cap of 5, and adding it later means re-asking.

**It gets** only the document or artifact, the sources it references, the acceptance criteria, and any hard project rules, written into the brief. **It never gets** your conversation, reasoning, expected answer, or other reviews. A new session is not enough on its own: turn off instruction files and memory with whatever the local `<harness> --help` supports, and if you cannot, say so in the report. Restrict tools too: MCP servers or thread-history tools can hand the history back.

**It returns:**

1. A restatement, in its own words, of what the artifact says or does. A part it cannot restate is a blocker.
2. Findings, each marked blocker / major / nit, with location and reason.

**Triage:** mark every finding **fix**, **contest**, **escalate**, or **decline** (with a reason). The user decides trade-offs, escalations, and any blocker you would contest or decline. At most **one re-check** after fixes, by another fresh seat; report what is still open instead of looping.

## §3 Interrupt & error recovery

Use the symptom table in `desktop/SKILL.md` §2. Symptom not covered there, or an unrecognized flag or error → check `docs-corpus/herdr-desktop/` or the live `--help` before guessing.

## §4 Launch configuration: model discovery + quota pre-flight

Per-harness model list commands, model flags, quota surfaces and the quota probe: [references/launch-config.md](references/launch-config.md). Discover model names and quota at call time; never hardcode them.

## §4.5 Permission / auto-approval modes at launch

**Before any launch, read the flag table, escalation ladder and unattended-yolo rule in [references/launch-config.md](references/launch-config.md).** Never invent a flag; full auto-approval needs the user's explicit unattended intent and never covers secrets, credentials or paths outside the task.

## §4.6 Provider preflight & task-tier matching

Decision procedure — cache discovery in-session per harness/provider after first run:
0. **Routing profile**: read optional `~/.config/herdr/routing.json` (user-owned; skill reads, never writes; schema: per-tier `{harness, provider, model_pattern}` + optional `avoid` list). A profile entry is a claim, not availability: the step-2c probe checks it (`routing` section). After step 1, a tier marked `ok` or `unverified` skips to step 5 (`unverified` = model not listable from the CLI, confirm in-TUI). A tier marked `no-harness` or `no-model` counts as no entry: say so and continue from step 2. If the profile is marked `stale`, still honour it, but tell the user once that its picks need review.

1. Classify the task into a tier (table below).
2. **Discover this machine's fleet — never another machine's inventory.** Documentation says what a harness *supports*; only a local probe says what *this box* has.
   - **a. What is installed** — `command -v <executable>`.
   - **b. What models each seat can use** — `pi --list-models`, `opencode models`, `ollama list`; harnesses with no CLI list (claude/codex/copilot/agy/gemini) choose the model in-TUI (`/model`) and report quota in-TUI (`/usage`, `/status`).
   - **c. One probe** — `python3 bin/herdr-capabilities.py` (reached through the `bin/` symlink sibling of this file) runs a–b and prints the fleet table; `--json` for machine use, `--no-models` for a fast pass. It also validates the routing profile. Run it **once per session**; re-run if a seat fails to start (§3).
   - A skill file, a docs capture or a prior session's model list is never availability here. Report truthfully: a missing binary is a fact, not a failure to work around.
3. Match discovered options against the tier's required properties, never by remembered model name.
4. **Ask-user gate** — fire ONLY when no profile match AND (T2 task, OR a hard-cap harness is near its probed limit, OR ≥2 candidates tie on all required properties, OR a brainstorm sub-skill run with ≥3 seats, any T2 seat, or a round beyond R2). Use the house Evidence + Recommend + Options convention. Never fire for an unambiguous T0/T1 match or a profile hit — auto-pick. The fleet-level conditions (seat count, harness spread, single-account fleets) are in §4.7.6 and fire on top of these.
5. State tier + chosen option + one-line reason (profile match / cheapest / fastest / quota constraint) before launching.

Fallback: a delegated sub-agent with no ask-user tool surfaces its recommendation in its output and waits; the calling agent reads it and asks the user on its behalf.

| Tier                    | Task shape                                                | Required properties                                                |
| ----------------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| **T0** trivial/bulk     | lint fixes, mechanical renames, batch small edits         | cheap, fast, tool-use adequate                                     |
| **T1** standard dev     | single/few-file features, bugfixes, tests                 | solid tool-use reliability, mid context                            |
| **T2** heavy agentic    | multi-file refactor, cross-cutting changes, long planning | large context, strongest reasoning + tool-use, cost-insensitive OK |
| **T3** read-only/review | code review, analysis, research, quota probes             | read-only/plan mode (pair with §4.5)                               |

**Model class (how models map to seats).** Class describes the model; tier describes the task.

| Class | Assign when | Size hint (open-weight only) | Seats |
|:------|:------------|:-----------------------------|:------|
| **frontier** | the vendor's flagship, and it holds up on your hard tasks | about 1T parameters and up | T2 writer, deciding or synthesis seat |
| **large** | strong reasoning, below the flagship | 700B to 1T | hard T1, deep T3 review, cross-check, goldfish (§2.5) |
| **medium** (flash) | workhorse or fast variant | 100B to 700B | standard T1, T3, parallel workers, juror seats |
| **mini** | cheapest and fastest (nano / mini / flash-lite / haiku-style) | below 100B | T0, relays, routine coordination |

Size is only a hint: it is not capability, closed-model counts are not published, and "flash" or "mini" in a name proves nothing. Classify by vendor positioning, price, latency and results on your own tasks; `ollama show <model>` reports parameters for many open models. The user's assignment (e.g. a `~/.config/herdr/routing.json` pick) beats the hint. Default mapping: **T0 → mini**, **T1 → medium** (large if hard), **T2 → frontier**, **T3 → medium** (large for a deep review). If a class has no usable model, take the nearest one and say so. Route up, not down: start at the cheapest class the tier allows and escalate when a cheap check fails or the seat reports it is unsure. A listed model may be retired: only a successful start proves it runs.

**T3 note**: even short read-only reviews use an interactive read-only seat (flags per §4.5), never a headless run like `claude -p` (§1). For long answers, have the agent write them to a `.md` file.
**Ollama note**: `:cloud` models proxy to Ollama's hosted service (account + egress required); local models run on-box, offline/private, need VRAM headroom, weaker at T2 work.
**Refusals**: never sum/infer shared quota across harnesses proxying the same provider account — probes are harness-local only. Verify the active provider before trusting a probe/cost estimate. Custom-provider API keys/base-URLs follow §5. Never change a harness's provider config without asking first.

## §4.7 Fleet composition: seat count, harness spread, model assignment

Read [references/fleet-composition.md](references/fleet-composition.md) (§4.7.1–§4.7.7) **before any plan with a seat in it**. The limits that always apply: order is tier → fleet size → harness spread → model per seat → budget → ask-user gate → fleet-plan line; **hard cap 5 seats**; never forward whole transcripts between seats; N seats on one provider account burn its window N times over.

## §5 Privileged & secret-entry commands

Steps: `desktop/SKILL.md` §3. The rules apply to any interactive secret prompt (sudo, GPG or SSH passphrase, 2FA code):

- NEVER type or send a password or secret into a terminal.
- NEVER pipe a password, e.g. `echo pw | sudo -S`.
- NEVER ask the user to paste a secret into the agent/chat — only into the terminal directly.
- NEVER run a privileged or secret-entry command in your own terminal — always a dedicated one.

Drift rule: if any section above starts restating tool parameters or capabilities, delete that section.

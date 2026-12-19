---
name: herdr-lab-parallel
description: Parallel subagents in the Herdr desktop app. Use when the user asks to "run N agents in parallel", "fan out", "parallel subagents/seats/workers", or to batch independent subtasks across seats. Fans one task out to 2-5 concurrent seats doing the same shape of work behind one barrier, then merges and verifies. Not for critique rounds (herdr-lab-brainstorm) or heterogeneous deep tasks (herdr-lab-delegation). Picks per-seat tier and effort, enforces independence preconditions and shared-quota math, and uses lean seat templates for read-only seats.
version: 0.46.0
updated: "2026-12-19"
triggers:
  - parallel subagents / parallel seats / parallel workers
  - fan out this task across agents
  - batch of independent subtasks across agents
  - run these checks/searches/edits in parallel
requires:
  - herdr-lab-delegation conventions available (reads its §1-§5 for seats, waiting, verification, recovery, fleet sizing)
  - Herdr desktop app (HC_TERMINAL_ID set)
disable-model-invocation: true
---

# herdr-lab parallel subagents

> Launch (`hc run --bg`), hidden-by-default placement, wait/read, planning and verification rules follow `delegation/SKILL.md`.

Fan **one task** out to **N seats that all do the same kind of work** — a batch of independent subtasks — behind a single barrier, then merge. This is the middle mode: `delegation` gives each seat a *different* deep task, `brainstorm` makes seats *critique each other*; parallel does neither. Seats never see each other's output.

## When to use — and when not to

All four must hold:

1. **Independence** — no seat needs another seat's output or the same files. Shared files → partition by directory, or give each writing seat a worktree (delegation §1), or don't parallelize.
2. **Uniform shape** — subtasks are the same kind of work (same tooling, same verification). If one needs a different harness, that's delegation, not parallel.
3. **Independently verifiable** — each subtask has its own acceptance check you will run before merging.
4. **Failure-isolated** — one seat's failure doesn't invalidate the others' work.

Not for: shared-mutable-state tasks, sequential pipelines, critique/decision tasks (brainstorm), or one hard problem (delegation, one strong seat).

## Fleet sizing and model/effort per seat

Hard cap **5 seats** (a limit on concurrent seats — sequential waves are fine; a merged or lost ledger row frees its slot) (delegation §4.7.2) — beyond that the user must explicitly ask. Same harness family across seats (batch rule, §4.7.3); spread is for brainstorms, not fan-out. Pick per seat, not per fleet:

| Seat role | Tier (§4.6) | Model class | Effort / thinking |
|:----------|:-------------|:------------|:------------------|
| Mechanical bulk (renames, lint/format sweeps, boilerplate) | T0 | mini (local Ollama ok) | off or low |
| Standard subtask (feature slice, test per module, per-file review) | T1 | medium (harness default); large if hard | low–medium |
| Read-only verify/search/summarize | T3 | medium | low |
| **Synthesis / merge (exactly 1, optional)** | T2 | frontier (else strongest available) | medium–high — the only seat worth real effort |

Equivalent per-role guidance lives in delegation §4.7.4 (effort follows tier) and brainstorm (effort on the synthesis/verdict, not the jurors).

Notes:

- **Thinking effort does little for T0/T1 seats** — input tokens dominate cost; measured on a flash-class local model, thinking saved ~40–110 output tokens per call. Spend effort on the merge seat or nowhere.
- **Input dominates.** Each seat re-pays the fixed prompt (system + tools + AGENTS/CLAUDE.md). That is what the lean seat templates eliminate; see "Lean seats" below.
- **Shared account, shared quota.** N seats on one provider burn that window N times over. `:cloud` Ollama is plan-capped (Pro/Team ≈ 3–8 concurrent; free ≈ 1); local Ollama serializes on VRAM. Size the fleet to the cap *before* picking models, and never sum quota across harnesses.
- **Discovery is per-machine** (§4.6 step 2): never copy model names from docs or this file; probe, then match by property (cheap+fast for T0/T1).

## Launch

Follow `delegation/SKILL.md` §1, with extra discipline:

1. **Approval first:** run delegation's Orchestration preflight (one approval per fleet; its re-ask rules apply) and wait for the user's go-ahead before any seat starts.
2. **Then the fleet plan line** (delegation §4.7.7), one line per seat: role, tier, harness, model, subtask, acceptance check. No plan → no seats.
3. Name seats `<batch-slug>-<n>-<harness>` (ledger join key).
4. **Launch all worker seats before waiting on any.** Barrier comes after launch, never interleaved. Exception: for costly or hard-to-verify batches, stage it (delegation §1 step 4): launch one trial seat, verify it, then launch the rest, since one bad shared brief is copied N times. A merge seat is not part of this launch (see "Barrier, verify, merge").
5. Every unattended seat gets an approval posture that cannot stall it (delegation §4.5, delegation §1 step 3) — a batch that idles on a permission prompt wastes the whole barrier. Prefer read-only-by-construction seats where the subtask allows.
6. Seats are hidden by default (`delegation/references/hc.md`, "Seat placement"): give names and addresses so the user can peek, and report a blocked seat at once.
7. Register every seat in the ledger (`../bin/herdr-batch.py new --mode parallel`, §1.6): tier, harness, model; a merge seat also gets `after`. Then open the plan pane once for the user: `../bin/herdr-batch.py plan <ledger>`. The ledger, not context, is the source of truth — resume after compaction via `hc ls` + ledger.

**Lean seats.** If a subtask is read-only (review, search, summarize, verify), launch it from a lean template instead of a full harness: `hc run --bg --name <slug>-<n> <template> "<scope>"` with templates from `delegation/templates/` (pi-lean, claude-lean, codex-lean, gemini-lean, copilot-lean, opencode-lean, agy-lean — lean tier; the `-heavy` heavy tier for T1/T2 subtasks). Lean seats are meant to be read-only and to carry less context, but coverage differs by harness (`opencode-lean` is read-only only if configured): check `delegation/templates/README.md`.

## Barrier, verify, merge

1. One barrier for the whole batch: `hc wait --children all`. A 180 s timeout is a check-in, not a failure; wait again.
2. Read every seat (`hc read <t>` / delegation §2). **`done` is not completion** — match the explicit completion signal, the delegation §2 receipt (commands, exit codes, artifact paths, hash), and the per-subtask acceptance check from the fleet plan.
3. Merge in the subtask order from the plan. Conflicts mean the independence test failed — stop and report; do not improvise a merge policy for the user. For worktree batches, delegation §1.5's gate, review and cleanup still apply, but this rule replaces its step that sends conflicts back to the owning agent.
   - **Optional merge seat:** list it in the fleet plan from the start; it counts toward the cap of 5 concurrent seats (sequential waves are fine; a merged or lost ledger row frees its slot). Launch it only after the barrier and step 2, and give it the verified outputs. If the merged result needs review, use a goldfish review (delegation §2.5), not the merge seat.
4. Only after merge: aggregate report — per-subtask verdict, evidence, skipped/failed seats, and anything you did not verify.

## Failure handling

- A seat stalls or blocks: one recovery attempt (delegation §3) or one re-dispatch with a narrower scope. Still stuck → mark that subtask **unfinished** and continue the merge of the rest.
- Never silently drop a seat. The final report lists every planned subtask as done / unfinished.
- ≥⅓ of seats failing the same way means the decomposition was wrong, not the seats — stop, summarize, re-plan with the user.
- A seat that strays out of scope: interrupt, salvage what is usable, report the rest.

## Anti-patterns

- N copies of one vague prompt ("look at the repo") — that's a brainstorm without the protocol, or delegation without a task.
- Parallelizing before the per-seat subtasks are written down; "we'll see" is not a subtask.
- Homogeneous-strong fleets (max effort everywhere) — cost and latency scale with seats; effort belongs on the merge seat.
- Treating peer review as a substitute for the merge step.
- Skipping the ledger because "it's only three seats".

## See also

- `delegation/SKILL.md` §1 (seats), §2 (verification), §4.5–§4.7 (flags, tiers, fleet), §1.6 (ledger)
- `delegation/templates/` (lean seats) and `delegation/references/hc.md` (command map, placement)
- `brainstorm/SKILL.md` (when the seats should argue instead of work)

## §4.7 Fleet composition: seat count, harness spread, model assignment

§4.6 picks a model for **one** task on **one** seat. A fleet needs three more decisions, in this order — **fleet size → harness spread → model per seat** — and they come *before* topology (§1 step 1 consumes the seat count) and *before* any launch.

### 4.7.1 Order of decisions

0. **Tier per seat** (§4.6 step 1) — a fleet may be heterogeneous (a T0 bulk seat plus a T2 seat in the same batch).
1. **Fleet size** — how many harnesses (4.7.2).
2. **Harness spread** — which harness for which seat (4.7.3).
3. **Model per seat** — tier-matched, and spread per intent (4.7.4).
4. **Budget check** — quota/concurrency across the fleet (4.7.5).
5. **Ask-user gate** — the extended conditions in 4.7.6.
6. **Write the fleet plan**, then launch (§1 step 3). A seat that exists in a plan but not in the ledger is a seat nobody tracks.

### 4.7.2 Fleet size (how many harnesses)

| Intent | Seats | Rule |
| ------ | ----- | ---- |
| Delegation — one task, T0/T1 | 1 | A second seat on the same task is ceremony unless the user asked for a cross-check. |
| Delegation — N independent sub-tasks | N (one per sub-task) | Split by *work*, never by redundancy. Two seats on the same sub-task duplicate cost, not insight. |
| Delegation — same task, independent check wanted | 2 (max) | Only when the user asked for a second opinion / cross-check, or the task is T2 and high-stakes. A seat reviewing the other's output follows §2.5. |
| Delegation — batch with dependent steps | 1 per step | Run a step only after the steps it depends on are verified; unrelated steps may run together. Concurrent writers need worktree isolation (§1), not extra seats. |
| Brainstorm — divergent ideation | 4–5 | Breadth: distinct seats = distinct ideas. Cost grows linearly, coordination does not improve. |
| Brainstorm — convergent design choice | 3–5 | 3+ is required for a plurality vote; 2 seats stop after R1 (brainstorm §3). |
| Brainstorm — convergent factual check | 2–3 | Evidence-checked, no counting — more seats do not add evidence. |
| Brainstorm — synthesis / draft | 2–4 | Each seat contributes a section; past 4 the merge cost exceeds the gain. |

**Hard cap: 5 seats.** Beyond that, the user must ask. Every extra seat costs a quota window, a ledger row, and a round-barrier participant, and it dilutes the relay rather than sharpening it. **Ledger-enforced (v0.34.0):** `../bin/herdr-batch.py set` refuses a new row that would exceed 5 concurrent seats (active = not merged/lost); at the §4.7.6 gate after the user approves, re-run `set` with `--user-approved` — the ledger records the exception (`cap_exception_utc`). Merged/lost rows free their seat, so sequential waves are unaffected.

**Anti-patterns**: padding the fleet to look thorough; running 2 seats when the user asked for one opinion (that is the one-shot of §1, not a fleet); treating a brainstorm's "≥3 seats" voting rule as a target to overshoot.

**Team shape and token cost (secondary sources: vendor posts, blogs, arXiv; figures are indicative, not measured here).** Multi-agent runs typically cost 3-10x the tokens of one agent (Anthropic's research system about 15x a chat), and extra agents mostly win by spending more tokens, so they pay only when the task's value justifies it. The shape that holds up is **one stateful lead plus narrow, stateless workers**, with read-heavy, parallel work (research, review, search) split out and write-heavy, tightly coupled work (most coding) kept with a single writer that has the full context. Orchestrator-worker is the cheapest multi-agent pattern; fan-out and swarms cost more; planner → executor → reviewer chains lose context at each handoff and can spend more on coordination than on the work. A strong lead with cheaper workers (§4.6 Model class) kept most of all-frontier accuracy at a fraction of the cost in the reports. So: default to 2-3 seats, split by work not redundancy, point a message at the seat that needs it rather than broadcasting, and give the one writing seat the whole context rather than a summary.

### 4.7.3 Harness spread (which harness per seat)

- **Implementation batches**: consistency wins — the same harness (and family) across seats. Shared conventions, comparable output, one quota plan, cheaper.
- **Cross-check seats** (delegation, same task, independent check): use a different family where available; if none is, say so in the plan.
- **Brainstorm / critique seats**: spread across **distinct harnesses AND distinct model families**. Same-model seats share blind spots; three seats on one model are three samples of one prior, not three opinions. Target: `min(seats, usable harnesses)` distinct harnesses, and never two seats on the same model family while a distinct family is available.
- **The orchestrator counts as a seat.** You (the orchestrator) write your own R0 draft, so your model family is part of the fleet's prior. A 3-seat brainstorm where you are also Claude is one prior sampled three times. Include your own family in the diversity count — if every seat matches you, spread the seats or tell the user the brainstorm has a single prior.
- **Availability is not guaranteed, and only a local probe can say**: run the §4.6 step-2 probe (`../bin/herdr-capabilities.py`) or its manual steps. If only one harness is usable, say so plainly and offer to shrink the fleet — a 3-seat single-model brainstorm is a weak brainstorm — rather than silently padding.
- **For long or unattended batches prefer seats that report status** (`hc get` shows `status`); a seat with no status cannot be waited on reliably.
- One harness per seat: never drive the same harness from two seats expecting independent state.

### 4.7.4 Model assignment per seat

- Each seat gets its own tier and its own tier-matched model (§4.6 steps 2–3) — re-discover per seat, never by remembered name, and never hardcode a model name (§4.6 refusals).
- **Implementation batch**: one model family across seats, unless a specific seat needs a property another lacks (e.g. a T2 seat needing large context).
- **Brainstorm**: deliberately **different families per seat**; do not run the whole fleet on the strongest model (cost, and you lose the disagreement signal). Mix strong and cheap across seats, and put at least one seat on a *different provider* when one is available — one provider's training and policy shapes every seat on it.
- **Local models are legitimate seats** (cheap, private, independent) but weaker at T2: use a local seat for T0/T1 or as the diversity seat, not as the decisive seat. Check `ollama ps` / `ollama list` first (§4.6 Ollama note).
- **Same family, different model is not diversity** — two seats on the same family share the same blind spots; count *families*, not model strings.
- **Model class follows the tier too** (§4.6 "Model class"): mini for T0 and coordination seats, medium for T1, large for deep review, frontier for T2 and the deciding seat; do not default a whole fleet to frontier.
- **Effort / thinking follows the tier, not habit.** T0 off–low (input dominates; thinking tokens are ~noise), T1 low–medium, **T2 medium–high** (a planning failure here costs a re-dispatch; this is where effort pays), T3 low. Never `max` across a fleet — latency and quota scale with seats. For brainstorm rounds, put low–medium on juror/breadth seats and reserve medium–high for the synthesis or deciding seat. For pure fan-out, see `parallel/SKILL.md` for the same table applied to N identical seats.

### 4.7.5 Budget and quota across the fleet

- **Never forward whole transcripts between seats.** Each seat gets its task and a short summary; relaying a shared record multiplies its cost by the number of seats and again on every relaunch.
- **N concurrent seats on one provider account burn that account's window N times over.** This is concurrency on the *same* account, not cross-harness inference: the §4.6 refusal is about *trusting another harness's probe*; here the burn is knowable because the account is shared.
- **One subscription, several harnesses:** a `subscriptions` entry ([preflight-tiers.md](preflight-tiers.md) step 0) lists every harness that draws on the account (e.g. `cmd` and `pi` on one Command Code plan). Count all their seats against that one plan's `limits`, `concurrency` and per-model `cap`.
- Probes are harness-local. Never claim remaining headroom from a different harness's probe — and never sum a probe across harnesses.
- If the probed headroom is thinner than the fleet for a hard-cap harness (`copilot`, `agy`): shrink the fleet, spread the seats onto another account/provider, or ask the user. Do not launch N seats into a wall and discover it as five simultaneous 429s.
- Ollama local seats are VRAM-bound: N seats on one local model may serialize or OOM — treat local seats as serial unless the box has the headroom.
- Ollama `:cloud` seats are plan-capped on concurrent requests to the hosted account (ollama.com/pricing, 2026-12: Free 1, Pro 3, Max 10). Requests beyond that queue, and a full queue rejects. Cap `:cloud` seats at the subscription's `concurrency`; with no subscription entry, confirm the plan before sizing the fleet.
- Costs: a T2 fleet is cost-insensitive by tier, but a *brainstorm* fleet spends the same budget while producing only a decision — keep brainstorm seats at T1/T3 unless the question is genuinely T2.

### 4.7.6 Ask-user gate (extended)

Fire the §4.6 step-4 gate (house Evidence + Recommend + Options) when **any** of these holds, on top of the §4.6 conditions:

- fleet size > 3 in a brainstorm, or > 2 in a delegation batch;
- only one harness is usable but the plan needs distinct seats;
- every seat lands on one provider account and the task is T2 or unattended;
- two candidates tie for a seat's model, or a seat's tier is genuinely ambiguous;
- the fleet would exceed the hard cap of 5 concurrent seats.

Never fire for an unambiguous single-seat T0/T1 pick, or when `~/.config/herdr/routing.json` resolves the tier.

### 4.7.7 Fleet plan artifact

Write one line per seat plus a header **before** the first launch, and keep the ledger in step with it (the ledger row carries `tier`, `harness`, `model` (since v0.25.0) and optionally the provenance pins `pin_code`/`pin_pipeline`/`pin_data` (§1.6)):

```text
fleet: 3 seats | seat1 t1 feature → claude / sonnet | seat2 t2 refactor → claude / opus | seat3 t3 cross-check of seat2 → codex / gpt-5
spread: 2 harnesses, 2 model families | budget: claude acct 2×, codex acct 1×
reason: 2 independent sub-tasks share one family (batch rule); the cross-check uses a different one
```

Every harness and model name in the plan must come from the local probe (§4.6 step 2), not from the docs or from a prior session. If the plan changes mid-flight, update the ledger — the ledger, not the context, is the source of truth (§1.6). A seat that was never planned is a seat you cannot verify; a planned seat that never started is a ledger row to mark `lost` (§3), not a silent omission.

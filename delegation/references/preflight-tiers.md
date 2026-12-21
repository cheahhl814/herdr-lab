## §4.6 Provider preflight & task-tier matching

Decision procedure — cache discovery in-session per harness/provider after first run:
0. **Routing profile**: read optional `~/.config/herdr/routing.json` (user-owned; skill reads, never writes; schema: per-tier `{harness, provider, model_pattern}` + optional `avoid` list). A profile entry is a claim, not availability: the step-2c probe checks it (`routing` section). After step 1, a tier marked `ok` or `unverified` skips to step 5 (`unverified` = model not listable from the CLI, confirm in-TUI). A tier marked `no-harness` or `no-model` counts as no entry: say so and continue from step 2. If the profile is marked `stale`, still honour it, but tell the user once that its picks need review.
   **Subscriptions** (optional `subscriptions` list in the same file): what each paid plan covers. Each entry has `provider`, `plan`, `billing` (`flat` = fixed fee with usage windows; `credits` = fixed fee buying a money pool, possibly per model; `metered` = pay per token), `harnesses` (every harness that draws on this account), `renews`, `checked` (dates), and free-text `limits` and `overflow` (what happens when it runs out). It may also have `concurrency` and a `models` list of `{pattern, allowance, cap, until, note}`. Model patterns use the probe's model IDs without the provider prefix. Only dates and model names are machine-checked: the probe flags a subscription whose harness is not installed, whose `renews` date has passed, or whose `checked` date is stale, and marks each model `ok`, `unverified`, `no-model` or `expired` (its `until` has passed). Read the text fields yourself. Use them in steps 3–5 and in §4.7.5:
   - spend free and high-allowance models on T0/T1 and scouting, and keep scarce allowances (premium models, low `cap`) for the seats that need them;
   - never pick an `expired` or `no-model` entry;
   - treat `overflow` that says the plan stops as a hard wall;
   - check live usage with the quota probe ([launch-config.md](launch-config.md)) before a batch, because the file holds plan facts, not current usage.

   No `subscriptions` list: ask the user once which plans they have and suggest they record them in the file; never write the file yourself.

1. Classify the task into a tier (table below).
2. **Discover this machine's fleet — never another machine's inventory.** Documentation says what a harness *supports*; only a local probe says what *this box* has.
   - **a. What is installed** — `command -v <executable>`.
   - **b. What models each seat can use** — `pi --list-models`, `opencode models`, `ollama list`; harnesses with no CLI list (claude/codex/copilot/agy/gemini) choose the model in-TUI (`/model`) and report quota in-TUI (`/usage`, `/status`).
   - **c. One probe** — `python3 ../bin/herdr-capabilities.py` (at the herdr-lab root) runs a–b and prints the fleet table; `--json` for machine use, `--no-models` for a fast pass. It also validates the routing profile. Run it **once per session**; re-run if a seat fails to start (§3).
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

---
name: herdr-lab-delegation
description: Old herdr TUI CLI edition only (for the Herdr desktop app use herdr-lab-desktop). herdr-lab delegation core (§1-§5) — delegate tasks to another coding agent via herdr panes, run parallel batches (tab-first topology, staged dispatch), verify completion signals, recover stalls/false-settlements, discover models+quota pre-flight (pi/opencode/claude/codex/copilot/agy), match providers to task tiers (T0-T3), and run sudo / privileged / secret-entry commands safely in a dedicated pane. Ships the interruption-survivable batch ledger bin/herdr-batch.py and the offline herdr docs-corpus (never invent a flag; check the corpus or the live --help). Workflow-only, tool schemas are the source of truth. Use when the user mentions Herdr, asks to delegate to another agent, run agents in parallel, run a privileged/secret-entry command in a managed pane, or check another agent's quota/usage.
version: 0.39.1
updated: "2026-12-06"
triggers:
  - user mentions Herdr by name
  - delegate a task to another coding agent
  - run agents in parallel / multiple agents at once
  - run sudo or another privileged command safely
  - check another agent's model/quota/usage
requires:
  - herdr >= 0.8.0
  - pi-herdr plugin installed and active (HERDR_PANE_ID set)
  - HERDR_ENV=1
  - docs-corpus/ present (reached via the docs-corpus symlink sibling of this file, or alongside the herdr-lab router)
disable-model-invocation: true
---

> **Edition guard.** This sub-skill is for the old `herdr` TUI CLI. If `HC_TERMINAL_ID` is set and `HERDR_PANE_ID` is not, you are in the Herdr desktop app: stop and use `desktop/SKILL.md` (`herdr-lab-desktop`) instead; never issue `herdr agent/pane/workspace ...` there.


Herdr tools are opt-in: only use them when the user explicitly invokes this workflow (see triggers above). Tool descriptions define WHAT each action does and its parameters — this file only orders calls, defines checkpoints, and lists recovery paths.

**docs-corpus**: `docs-corpus/` (sibling of this file) holds verbatim `--help` captures and online docs for the `herdr` CLI, including `docs-corpus/herdr/supported-agents.md` (the cross-reference of agents herdr supports, with per-agent detection limits). It holds nothing per harness: for harness flags run the local `<harness> --help`. Never invent a flag.

### Orchestration preflight (required before any secondary harness)

Before any `herdr_layout` or `herdr_agent start`, present a compact launch plan and wait for explicit user approval. A request to "delegate" approves the work, not the seat plan or budget. If the user already supplied a complete seat plan plus a go-ahead, treat that as approval and echo it in one line rather than restating it. Otherwise the plan must include:

- **Objective and done condition** — what the secondary harness must deliver, and how you will know it is finished.
- **Subtask breakdown** — independent units, dependencies, and write conflicts; one row per subtask.
- **Tier per subtask** — T0–T3 per §4.6; use it for model, effort, and seat count.
- **Seat plan** — for each seat: role, harness, provider/model (from the local probe, never remembered names), effort, approval posture (name yolo explicitly if used), cwd/worktree, placement (old CLI: pane/tab and focus, visible unless the user asked for background; desktop: hidden unless asked, desktop "Seat placement"), and its acceptance check.
- **Verification and merge order** — how results are checked, integrated, and cleaned up.
- **Budget/quota and unknowns** — expected seats, shared-account impact, any `:cloud`/local limits, and anything that would change the plan.

Keep it short enough to scan. A single read-only seat may use a one-line plan (harness/model, read-only, placement); use the full list for 2+ seats, write seats, or any non-default posture. If the user asks for changes, revise and ask again; do not launch until they approve. Re-ask before any material change: seat added/removed/swapped, harness/model change, escalation to yolo/unattended, cwd change, exceeding the 5-seat cap, or re-dispatching a lost seat. After approval, write the §4.7.7 fleet-plan line (the compact form of this plan) and the §1.6 ledger rows before the first layout call. This is an orchestration checkpoint, not a mandate to create `PLAN.md`; create one only when the delegated work is itself a repo implementation task and the user wants a plan file. If the host has a plan-approval step (e.g. plan mode), present the plan there; otherwise ask directly. Do not invoke an external prompt-optimization skill as a gate; it may be used after approval only to tighten an individual seat prompt. This gate applies to parallel and brainstorm launches too (one approval per fleet/round set, not per seat). The privileged/sudo pane is not a harness seat and follows §5.

## §1 Delegation sequence (core)

1. **Decide the fleet, then the topology, BEFORE creating layout.** The seat count is not given to you — derive it: **fleet size → harness spread → model per seat → budget check → fleet plan** (§4.7, ending with the plan line in §4.7.7). Present that plan through the Orchestration preflight above and wait for approval. Only then pick the topology from that count.
   - **1 secondary agent** → `herdr_layout pane_split` — get a pane ID. Default topology: sibling pane, caller's tab + cwd. Use another tab/workspace/cwd only if the user asked for it. For background work the user should not be pulled into, pass `focus: false` on the `herdr_layout` call (the standalone `herdr` CLI's equivalent, if invoked directly rather than through the tool, is `--no-focus`).
   - **2+ secondary agents** → do NOT split a second pane. Every split beyond the first shrinks each pane's share of the screen; at 2+ splits a pane drops to roughly 1/4 width, where agent output is effectively unreadable — both for you when verifying via `herdr_agent read`/`herdr-convo` and for the user watching the TUI. Instead, create **one new tab per agent** (`herdr_layout tab_create`; each new tab comes with its own root pane — no extra split needed) and run steps 2–5 below against each tab's root pane. Tabs keep every agent full-width; the user switches tabs instead of squinting at quarter-panes. Set each tab's `cwd` the same way you would have set the pane's (worktree/scratch dirs per the concurrent-write isolation rule below); pass `focus: false` for background batches the user shouldn't be pulled into.
   
   > **Concurrent-write isolation (decide BEFORE splitting):** if two or more agents will WRITE to the same git repo concurrently, give each writing agent its own worktree — prefer herdr's native command: `herdr worktree create --cwd <repo> --branch <task>-<agent> --label <agent> --no-focus`. It creates the checkout (under the configured worktrees directory when `--path` is omitted), opens it as a workspace **grouped under the parent repo workspace**, and emits `worktree.created` events; point the agent's tab/pane at the returned workspace's cwd so it needs no manual cwd. Cleanup is `herdr worktree remove --workspace <id>` — it runs `git worktree remove`, never deletes the branch, and refuses a dirty checkout without `--force` (never force without asking the user). Fallback for herdr versions without `worktree`: `git worktree add ../<repo>-wt-<agent> -b <branch>` per writing agent, passing that path as the pane's cwd. Either way, integrate via the §1.5 merge-back procedure, where conflicts are visible instead of silently interleaved. Sharing a tree fails silently (index.lock races, contaminated test runs from a neighbor's half-finished edits, clobbered build/cache state), while worktree overhead fails loudly. Worktrees are NOT needed for advisory/brainstorm agents that write only to /tmp briefs, disjoint directories (one agent per subtree, explicit ownership), or serial work (one writer, others idle) — there a worktree is pure ceremony and adds a stale-base problem. Rule of thumb: N writers > 1 → isolate; N readers / 1 writer → share the tree.
2. Verify the pane is at an idle interactive shell prompt (`herdr_pane read`) before starting an agent.
3. `herdr_agent start` with the pane ID.
   - `name` must match `[a-z][a-z0-9_-]{0,31}`; for batches use `<task-slug>-<harness>` so the name doubles as the §1.6 ledger join key (rename later via `herdr_agent rename` if needed).
   - `kind` = the recognized agent to start.
   - `agentArgs` optional — see §4 for model flags.
4. `herdr_agent prompt` with wait enabled (default). Do not skip waiting unless the **user** explicitly asked for fire-and-forget — never choose it yourself for convenience, since it removes the user's only visibility into the secondary agent.
   - **Workspace hygiene expectation (carried from working agreement):** when the delegating workspace runs pi with the `workspace-hygiene` extension, delegated agents inherit its guidelines only if pi is the primary harness — secondary harnesses (claude/codex/opencode/agy/…) get no such hook, so state the expectation in the task brief itself: keep the workspace tidy, clean up scratch/untracked files you created before finishing, and expect a post-run delta notice (new untracked files > 5, generated-dir growth > 100 MB) from the primary pi session. Notice-only — nothing is auto-deleted — but leaving more than that behind is a failed task.
   - **Batch dispatch (2+ agents, tab topology):** a batch is only parallel if all prompts are sent before any wait begins. Round 1 — `herdr_agent prompt` each agent with `until: ["working"]` (returns as soon as the agent accepts the prompt; `--until` requires wait enabled, per `docs-corpus/herdr/online-docs-0.8.2/cli-reference.md`). Round 2 — `herdr_agent wait` on every agent (`--until` `done`/`idle`/`blocked`), servicing `blocked` agents per §3 as they surface. This is NOT fire-and-forget: the batch is finished only when every agent has been waited on and verified per §2, and each agent's result is still relayed individually. Record tab/pane/agent IDs in the §1.6 batch ledger as you go. **Staged dispatch for expensive or hard-to-verify batches:** when the outputs are costly or slow to verify (image/doc generation, long migrations, anything with no cheap pass/fail marker), do NOT dispatch all N at once — send 1 first, verify it per §2 (spot-check a representative case, not an edge case), and only then dispatch the remainder; the un-verified remainder is where a systemic defect multiplies N times.
5. `herdr_agent read` (or **herdr-convo**, below, for claude/codex/opencode/pi) — read and verify per §2 before treating the task as done, then relay the secondary agent's actual output (not just "done") back to the user — they cannot see the pane unless they look at it themselves.

> **zoetrope plugin** (source 3, `docs-corpus/herdr/related-plugins.md`) — if installed, this is the user's own answer to "I can't see what the secondary agent is doing" (§1 step 4's concern): focusing a claude/codex agent pane and pressing `prefix+shift+z` opens a live flow-graph overlay of that session for the **user** to watch directly — it doesn't change what you (the calling agent) do, but mention it exists when delegating so the user knows they have a real-time option beyond waiting for your relay.
> 
> **No headless harness launches — ever.** The primary harness never launches another harness in headless/non-interactive mode: no `-p` / `--print` / `-ne` / `exec` / piped-stdin invocation of a harness CLI, whether via `herdr_pane run` or a direct shell call. Such invocations have no lifecycle, no §2 states, and none of the §3 recovery paths — a blocked or approval-seeking sub-agent hangs silently with nothing to read, and a finished one leaves only a transcript to scrape after the fact. This ban is absolute for **all** tiers and task shapes, including the short read-only T3 case (§4.6) — there is no headless exception anywhere in this skill. "One-shot" always means *one delegated opinion delivered via one `herdr_agent prompt` to an interactive seat*, never a headless run.

> CRITICAL: `herdr_agent start` never creates or changes layout. If no pane exists yet, step 1 is mandatory — never call `start` against a pane you have not just split or confirmed idle.

> Pane hygiene: reuse an existing idle-pane shell running (or last running) a compatible harness instead of splitting a new pane per task; keep total panes ≤2 per tab (incl. primary) — a batch of 2+ agents goes into new tabs, not more panes (step 1) — and `herdr_pane close` unused ones once a task's verification completes — panes are a resource, not per-task disposables.
> Herdr panes run fish — `herdr_pane run` commands must be fish-safe (`$status`, not `$?`); a fish parse error aborts the entire line except the error banner.

> Batch labeling (2+ agents): rename each tab to the task slug right after `tab_create` (`herdr tab rename <tab_id> <label>` — syntax per `docs-corpus/herdr/online-docs-0.8.2/cli-reference.md`), and optionally report sidebar tokens per pane: `herdr pane report-metadata <pane_id> --source herdr-lab --token task=<slug> --token tier=<T0-T3>` (omit `--ttl-ms` to keep tokens until the pane closes; `--source` is ≤80 ASCII chars `[A-Za-z0-9:._-]`). At 3+ tabs this is the difference between navigating the batch and guessing which tab holds what.

## §1.5 Worktree merge-back (after a multi-writer batch)

Applies whenever §1's isolation rule produced 2+ worktrees. Never leave this to improvisation — this is where batches with several writing agents fail or leave stray worktrees and branches behind.

1. **Gate on verification**: every writing agent in the batch must have settled AND passed the §2 output check first. Never merge an unverified worktree.
2. **Review each worktree**: `git diff --stat <base>...HEAD` in the worktree, plus run its tests in that worktree's pane (`herdr_pane run` + `herdr_pane wait_output` on a pass/fail marker). Record the result in the §1.6 ledger.
3. **Merge one at a time** into an integration branch, smallest diff first, re-running the test suite after each merge.
4. **Conflicts go back to the owning agent** — never resolve them silently yourself. Send the conflict into the owning agent's pane (it runs `git merge <integration-branch>` inside its own worktree), wait, and re-verify per §2. After 2 failed merge rounds per agent, escalate to the user.
5. **Cleanup**: `herdr worktree remove --workspace <id>` per worktree and `herdr_pane close` per tab. Never delete a branch without asking the user; a dirty worktree removal needs `--force`, which is itself ask-first.

## §1.6 Batch ledger (interruption-survivable state)

For any batch of 2+ agents — and any single long-running delegation you might need to resume after context loss — keep a JSON ledger via `bin/herdr-batch.py` (reached through the `bin/` symlink sibling of this file; stdlib-only, see its `--help`). One row per agent: `{agent_name, task, tier, harness, model, tab_id, pane_id, worktree, session_id, convo_cursor, state, verified}` — `tier`, `harness` and `model` carry the fleet plan (§4.7.7), so the fleet survives context loss. `session_id` comes from `herdr-convo locate <pane>` (claude/codex/opencode/pi); `convo_cursor` from the last `herdr-convo read`.

- **Update the row at every state transition** (start, each §3 recovery, verification, merge-back) — once a batch outgrows a single turn, the ledger, not your context, is the source of truth.
- **Resume after a herdr restart or context compaction**: `herdr_agent list`, match rows by agent name (that is why §1 step 3's `<task-slug>-<harness>` naming matters — it is the join key); herdr auto-resumes supported harnesses after a restart, and `herdr-convo read --cursor` picks up each transcript where it left off.
- **Lost agent** (pane returns as a plain shell, no agent session): mark the row `lost`; re-dispatch only with user approval.

## §2 Verification & completion rules

> CRITICAL: A settled `done` or `idle` lifecycle is NOT completion by itself. Always read the output and match it against an explicit completion signal (the content the agent was asked to produce) before reporting the task finished. A settlement can be false — see §3.

| State     | Meaning                                               |
| --------- | ----------------------------------------------------- |
| `working` | actively processing — not ready                       |
| `blocked` | waiting on approval/input — inspect before proceeding |
| `done`    | unseen background work completed — read and verify    |
| `idle`    | ready, already seen — read and verify                 |
| `unknown` | cannot classify — treat as not-ready, inspect         |

- `agent_prompt_stalled`: if a prompt sent from a non-working state produces no observed lifecycle change within 5 seconds, Herdr returns this error. Re-check target state before retrying.
- Alternate-screen truncation: if `herdr_agent read` with increased `lines` still doesn't recover a full response, first try **herdr-convo** (below) if the harness is claude/codex/opencode/pi — it reads the session transcript file directly, bypassing terminal rendering entirely. Otherwise ask the agent to write its complete response to a temp `.md` file and read that file directly.
- Pane-suggested prompt chips are UI suggestions only — never treat them as sent prompts or auto-send them.
- **Verification economics**: re-checking is for changed inputs, not ceremony. Reuse a check's existing result when its inputs are unchanged (a handoff to another agent, a re-read, or a re-prompt does NOT by itself invalidate evidence or require a second full suite); rerun only checks whose inputs changed, whose results are stale relative to later edits, or that contradict other evidence. Conversely, never carry evidence forward across an edit that could have affected it. The expensive failure is double-sided: re-running an already-green suite burns the batch's time budget without adding information, and trusting a stale green result hides a regression.

**herdr-convo plugin** (source 3, `docs-corpus/herdr/related-plugins.md`) — if installed, prefer it over `herdr_agent read`/`herdr_pane read` for **claude, codex, opencode, pi** (not gemini/copilot/agy — unsupported). Verified 2026-09-12: `node <plugin-root>/src/cli.ts latest <pane_id> --text` returned this session's own last turn verbatim, read straight from `~/.claude/projects/.../<session>.jsonl` (or the codex/opencode/pi equivalent), not the terminal. This is a strict upgrade over pane-scraping — no alternate-screen truncation, no ANSI noise, structured JSON by default (`--text` for plain). Two calls matter for this workflow:

- `latest <target> --text` — the agent's last full response as plain text. Use this for §2's completion-signal check instead of `herdr_agent read` when the harness is supported.
- `read <target> --cursor <C>` — only turns since the last-seen cursor; use this for polling a long-running delegated task incrementally instead of repeated full pane reads. `target` is a Herdr pane/agent id; error codes are JSON (`cursor_stale`, `session_not_found`, `no_agent_session`, `herdr_unavailable`, `unsupported_agent`) — fall back to `herdr_agent read` on any of these rather than retrying blind.

**zoetrope plugin** (source 3) — the `zoe inspect <session_id>` headless mode (claude/codex only, needs a session id — get one from `herdr-convo locate <pane>`) gives a cheap structured health check without full text: agent status, model, and tool-call counts split `✓`/`✗`/`⏳`. Verified 2026-09-12: correctly reported this session's own 90 tool calls (82✓ 7✗ 1⏳). Use it as a fast first check for "is something stuck/erratic" before spending a full `herdr-convo latest --text` read — a nonzero `⏳` with no lifecycle change over time is a stronger stuck-signal than lifecycle state alone. It does not take a pane id directly, only a session id or file path.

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

| Symptom                                                                                                                 | Cause                                                                                                                                                                           | Fix                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace trust dialog appears (Claude Code)                                                                            | Agent started in an untrusted folder                                                                                                                                            | Cursor defaults to "No, exit". Send `["down","enter"]` to accept trust. **NEVER send bare `["enter"]`** — it kills the agent (confirmed incident).                                                        |
| `herdr_agent read`/`get` returns "agent target not found" right after a settlement                                      | Agent exited and vanished from the registry                                                                                                                                     | Fall back to `herdr_pane read` on the same pane ID.                                                                                                                                                       |
| Lifecycle settled (`done`/`idle`) but output doesn't match the expected result                                          | False settlement                                                                                                                                                                | Re-prompt with "continue" (or equivalent) and require the output to match an explicit completion signal before accepting it.                                                                              |
| Lifecycle is `blocked`                                                                                                  | Agent needs approval, an answer, or is stuck at a dialog                                                                                                                        | Read the pane first to classify, then act: approval request → send the requested approval keys/text; open question → `herdr_agent prompt` with the answer; trust dialog → use the trust-dialog row above. |
| Agent settles as `idle`/`done` but seems to wait for input; or state is erratic (esp. `gemini`, `cline`, amp/kiro/maki) | Detection limits: unknown prompt shapes fall back to `idle` (`default_known_agent_idle_fallback`); gemini/cline are "less thoroughly tested"; amp/kiro/maki have no integration | Trust output reading over lifecycle state (§2). Check detection with `herdr agent explain --agent <kind> --json`; see `docs-corpus/herdr/supported-agents.md` for per-agent detection limits.             |
| First prompt returns an API/auth error (e.g. `Unauthorized`)                                                            | Provider listed but not authenticated/usable — model listing ≠ model usable                                                                                                     | Read the pane to confirm; treat that harness/provider as unavailable; fall back to the next property-matched candidate (§4.6 step 3) — do not retry the same option.                                      |

Symptom not covered above, or a flag/error you don't recognize → consult `docs-corpus/` (see note above) before guessing.

## §4 Launch configuration: model discovery + quota pre-flight

Discover model names and quota state at call time — never hardcode a model name or quota number in a prompt or plan.

| Harness  | List models                   | Model flag (via `herdr_agent start` `agentArgs`)                                | Quota/usage surface                                                                          |
| -------- | ----------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| pi       | `pi --list-models [search]`   | `--provider`, `--model`, `--models` | `pi auth <cmd>` (provider readiness); Ollama models are compute-metered, not quota-capped    |
| opencode | `opencode models`             | model config; check `opencode --help` for a flag                                                     | in-TUI percentage indicator only                                                             |
| claude   | no CLI list — in-TUI `/model` | `--model`, `--fallback-model` | **herdr-agent-quota** JSON, if installed (below); else in-TUI `/usage` or `/status`          |
| codex    | no CLI list — in-TUI `/model` | `-m`/`--model`, or `-c model="..."` | herdr-agent-quota only covers ChatGPT-subscription auth, not API-key auth — in-TUI `/status` |
| copilot  | no CLI list                   | `--model <model>` (default `auto`)                                              | **hard cap** on free tier — no plugin coverage (see below) — re-verify via the probe recipe  |
| agy      | no CLI list surfaced          | none surfaced                                                                   | **herdr-agent-quota** JSON, if installed (below); else undocumented cap, expect HTTP 429     |

Re-verify: exact commands, flag syntax, and any numeric caps drift between CLI versions — cross-check the local `<harness> --help` before relying on them; do not carry numbers forward from a prior session.

**This table describes other machines.** For *availability* (which harnesses and models exist here) use the local probe — `bin/herdr-capabilities.py` (§4.6 step 2). For *flag syntax* the local `<harness> --help` wins over this table.

**Unlisted harness.** A harness with no row in these tables has no verified flags: read its `--help` and tell the user before delegating to it.

**Quota probe recipe** (no CLI surface, all harnesses): `herdr_agent start` → `herdr_agent send_keys` the usage slash command (e.g. `/usage`, `/status`) → `herdr_agent read` (`recent-unwrapped`) to record tier/quota — advisory only, format varies by CLI version. Probe before delegating to a hard-cap harness (copilot, agy) or before a parallel batch that could exhaust a shared limit.

**herdr-agent-quota plugin** (source 3, `docs-corpus/herdr/related-plugins.md`) — if installed and configured (`herdr plugin action invoke configure --plugin herdr-agent-quota`, not the raw binary — see below), `claude`/`agy` quota is collected passively by a statusLine/hook the harness itself invokes every turn, not by polling. Read it directly instead of the `refresh`/`dashboard` subcommands (those need pane/session context this skill's ad hoc CLI calls don't have, and return `unavailable` even with real data present):

```
cat ~/.local/state/herdr/plugins/herdr-agent-quota/claude-statusline.observation.json   # claude
cat ~/.local/state/herdr/plugins/herdr-agent-quota/agy-statusline.observation.json      # agy
```

Each file's `snapshot.windows` gives `five_hour`/`weekly` `used_percent`/`remaining_percent` + `resets_at`; absent file = that harness hasn't run a turn since the hook was installed yet. Coverage gaps, verified 2026-09-12 on this machine: no `copilot`/`pi`/`opencode` support at all — still use the scrape recipe for those; `codex` only works with ChatGPT-subscription auth, not API-key auth.

Enabling this for `claude`/`agy` writes `~/.claude/settings.json` / `~/.gemini/antigravity-cli/settings.json` (a `statusLine` block only, verified minimal diff) — a standing-config change: ask the user before enabling it, and never run `configure --apply` yourself if `~/.claude/settings.json` is your own config (Claude Code's self-modification guard blocks that, and the plugin separately refuses the raw binary — must go through `herdr plugin action invoke configure --plugin herdr-agent-quota`). Direct the user to run it in a pane.

## §4.5 Permission / auto-approval modes at launch

Most harnesses block shell commands by default. Pass the flag via `herdr_agent start` `agentArgs`. Confirm a flag in the local `<harness> --help` before using it; `--help` wins over this table. Codex has **no** `--full-auto` flag in this version — do not cite it.

| Harness  | Intermediate (recommended default: edits auto, exec gated) | Full auto-approval (yolo)                                                 | Read-only / plan                                                                |
| -------- | ---------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| claude   | `--permission-mode acceptEdits`                            | `--dangerously-skip-permissions` or `--permission-mode bypassPermissions` | `--permission-mode plan`                                                        |
| codex    | `-s workspace-write -a never` (or `--approve-for-me`)      | `--dangerously-bypass-approvals-and-sandbox`                              | `-s read-only`                                                                  |
| gemini   | `--approval-mode auto_edit`                                | `-y`/`--yolo` or `--approval-mode yolo`                                   | `--approval-mode plan` (newer CLI gates behind `experimental.plan` — re-verify) |
| copilot  | `--allow-all-tools` (paths/URLs still asked)               | `--allow-all` / `--yolo`                                                  | none — use `--allow-tool` granularly                                            |
| agy      | none — single switch only                                  | `--dangerously-skip-permissions`                                          | none                                                                            |
| pi       | none needed — no permission popups by design               | none needed                                                               | none                                                                            |
| opencode | none in `--help` — config-driven (`opencode.json` `permission`) | `--auto` (auto-approves every permission not explicitly denied — dangerous!) | none in `--help` — config-driven |

**Escalation ladder** (agent blocked on approval in-pane): read the pane to classify the prompt (§3) → single approval: send the confirmation key(s) → repeated approvals for the same action kind: pass the intermediate auto-approval flag on the **next** `herdr_agent start` (never change flags mid-session) → secret/credential prompt: never auto-answer, escalate to the user (§5).

**Unattended-yolo rule** — unattended workers must never stall on permission prompts: if the work is explicitly unattended (the user asked for fire-and-forget, or a long batch they will not be watching), launch with the harness's full-auto-approval (yolo) flag from the table above instead of the intermediate default — a blocked worker nobody is watching is a dead worker, and §3's blocked-handling path presumes someone is present to service it. Scope: only with the user's explicit unattended intent (never choose yolo yourself for convenience — mirrors §1 step 4's fire-and-forget rule), only in repos/dirs the task owns, and state one line in chat that the seat runs with auto-approval and which flag was used. Anything touching secrets, credentials, or paths outside the task's ownership → §5 pattern, never yolo. Interactive/watched sessions keep the intermediate default.

## §4.6 Provider preflight & task-tier matching

Decision procedure — cache discovery in-session per harness/provider after first run:
0. **Routing profile**: read optional `~/.config/herdr/routing.json` (user-owned; skill reads, never writes; schema: per-tier `{harness, provider, model_pattern}` + optional `avoid` list). A profile entry is a claim, not availability: the step-2e probe checks it (`routing` section). After step 1, a tier marked `ok` or `unverified` skips to step 5 (`unverified` = model not listable from the CLI, confirm in-TUI). A tier marked `no-harness` or `no-model` counts as no entry: say so and continue from step 2. If the profile is marked `stale`, still honour it, but tell the user once that its picks need review.

1. Classify the task into a tier (table below).
2. **Discover this machine's fleet — never another machine's inventory.** Documentation says what a harness *supports*; only a local probe says what *this box* has. The corpus capture is a snapshot of another machine's herdr (0.8.0 = 21 kinds; the 0.9.0 enum = 23), so treat every corpus kind list as stale-by-default and re-read the live CLI:
   - **a. What herdr can start here** — `herdr agent start --help` → the live `--kind` enum. Never hardcode it; never copy it from the corpus.
   - **b. What is installed here** — `command -v <canonical executable>` per kind (`qodercli`→`qoder`, `agy`→`agy`/`antigravity-cli`, `kimi`→`kimi`/`kimi-code`, `droid`→`droid`/`factory`).
   - **c. What is reliable here** — `herdr integration status` → per-agent hook state: `current (vN)` = lifecycle authority (state + session), `outdated (vN < vM)` = works but stale, `not installed` = screen-manifest detection only, which is the §4.7.3 flake risk. It also prints the per-agent hook path, which doubles as an install/auth marker.
   - **d. What models each seat can use** — per-harness listing: `pi --list-models`, `opencode models`, `ollama list`; harnesses with no CLI list (claude/codex/copilot/agy/gemini) choose the model in-TUI (`/model`) and report quota in-TUI (`/usage`, `/status`).
   - **e. One probe instead of five commands** — `python3 bin/herdr-capabilities.py` (reached through the `bin/` symlink sibling of this file) runs a–d and prints the fleet table; `--json` for machine use, `--no-models` for a fast pass. It also validates the routing profile. Run it **once per session** and reuse the result; re-run it if a seat fails to start (§3).
   - **f. The inventory is per-machine, and it is the caller's own machine** — a skill file, a corpus capture, a prior session's model list, or the fleet table you saw on another box is *documentation of a different machine*, never availability here. If the probe has not run on this machine in this session, run it (or do a–d by hand) before choosing seats. Report availability truthfully: a missing binary is a fact, not a failure to work around.
3. Match discovered options against the tier's required properties, never by remembered model name.
4. **Ask-user gate** — fire ONLY when no profile match AND (T2 task, OR a hard-cap harness is near its probed limit, OR ≥2 candidates tie on all required properties, OR a brainstorm sub-skill run with ≥3 seats, any T2 seat, or a round beyond R2). Use the house Evidence + Recommend + Options convention. Never fire for an unambiguous T0/T1 match or a profile hit — auto-pick. The fleet-level conditions (seat count, harness spread, single-account fleets) are in §4.7.6 and fire on top of these.
5. State tier + chosen option + one-line reason (profile match / cheapest / fastest / quota constraint) before launching.

Fallback: a herdr-delegated sub-agent with no ask-user tool surfaces its recommendation in pane output and waits; the calling agent reads it and asks the user on its behalf.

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

**T3 note**: even for short read-only reviews, use an interactive plan-mode session (`herdr_agent start` with plan-mode `agentArgs` per §4.5) — never a headless run like `claude -p` (the no-headless rule in §1 is absolute, all tiers). The retrieval problems that once motivated headless runs are already solved in §2: read the response via `herdr-convo latest --text` (claude/codex/opencode/pi — reads the transcript file directly, bypassing TUI redraw/truncation), or have the agent write its full answer to a temp `.md` file and read that. If the seat settles `idle` while the TUI still shows "Generating…", treat it as the known false-settlement flavor and verify per §2/§3 before accepting.
**Ollama note**: `:cloud` models proxy to Ollama's hosted service (account + egress required); local models run on-box, offline/private, need VRAM headroom, weaker at T2 work.
**Refusals**: never sum/infer shared quota across harnesses proxying the same provider account — probes are harness-local only. Verify the active provider before trusting a probe/cost estimate. Custom-provider API keys/base-URLs follow §5. Never change a harness's provider config without asking first.

## §4.7 Fleet composition: seat count, harness spread, model assignment

§4.6 picks a model for **one** task on **one** seat. A fleet needs three more decisions, in this order — **fleet size → harness spread → model per seat** — and they come *before* topology (§1 step 1 consumes the seat count) and *before* any layout call.

### 4.7.1 Order of decisions

0. **Tier per seat** (§4.6 step 1) — a fleet may be heterogeneous (a T0 bulk seat plus a T2 seat in the same batch).
1. **Fleet size** — how many harnesses (4.7.2).
2. **Harness spread** — which harness for which seat (4.7.3).
3. **Model per seat** — tier-matched, and spread per intent (4.7.4).
4. **Budget check** — quota/concurrency across the fleet (4.7.5).
5. **Ask-user gate** — the extended conditions in 4.7.6.
6. **Write the fleet plan**, then create layout (§1 step 1). A seat that exists in a plan but not in the ledger is a seat nobody tracks.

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

**Hard cap: 5 seats.** Beyond that, the user must ask. Every extra seat costs a quota window, a tab, a ledger row, and a round-barrier participant, and it dilutes the relay rather than sharpening it. **Ledger-enforced (v0.34.0):** `bin/herdr-batch.py set` refuses a new row that would exceed 5 concurrent seats (active = not merged/lost); at the §4.7.6 gate after the user approves, re-run `set` with `--user-approved` — the ledger records the exception (`cap_exception_utc`). Merged/lost rows free their seat, so sequential waves are unaffected.

**Anti-patterns**: padding the fleet to look thorough; running 2 seats when the user asked for one opinion (that is the one-shot of §1, not a fleet); treating a brainstorm's "≥3 seats" voting rule as a target to overshoot.

**Team shape and token cost (secondary sources: vendor posts, blogs, arXiv; figures are indicative, not measured here).** Multi-agent runs typically cost 3-10x the tokens of one agent (Anthropic's research system about 15x a chat), and extra agents mostly win by spending more tokens, so they pay only when the task's value justifies it. The shape that holds up is **one stateful lead plus narrow, stateless workers**, with read-heavy, parallel work (research, review, search) split out and write-heavy, tightly coupled work (most coding) kept with a single writer that has the full context. Orchestrator-worker is the cheapest multi-agent pattern; fan-out and swarms cost more; planner → executor → reviewer chains lose context at each handoff and can spend more on coordination than on the work. A strong lead with cheaper workers (§4.6 Model class) kept most of all-frontier accuracy at a fraction of the cost in the reports. So: default to 2-3 seats, split by work not redundancy, point a message at the seat that needs it rather than broadcasting, and give the one writing seat the whole context rather than a summary.

### 4.7.3 Harness spread (which harness per seat)

- **Implementation batches**: consistency wins — the same harness (and family) across seats. Shared conventions, comparable output, one quota plan, cheaper.
- **Cross-check seats** (delegation, same task, independent check): use a different family where available; if none is, say so in the plan.
- **Brainstorm / critique seats**: spread across **distinct harnesses AND distinct model families**. Same-model seats share blind spots; three seats on one model are three samples of one prior, not three opinions. Target: `min(seats, usable harnesses)` distinct harnesses, and never two seats on the same model family while a distinct family is available.
- **The orchestrator counts as a seat.** You (the orchestrator) write your own R0 draft, so your model family is part of the fleet's prior. A 3-seat brainstorm where you are also Claude is one prior sampled three times. Include your own family in the diversity count — if every seat matches you, spread the seats or tell the user the brainstorm has a single prior.
- **Availability is not guaranteed, and only a local probe can say**: run the §4.6 step-2 probe (`bin/herdr-capabilities.py`) or its manual steps a–d. The corpus kind table is another machine's snapshot (0.8.0 = 21 kinds; 0.9.0 = 23) — use the live `--kind` enum. If only one harness is usable, say so plainly and offer to shrink the fleet — a 3-seat single-model brainstorm is a weak brainstorm — rather than silently padding.
- **Prefer lifecycle-authority harnesses** (state + session authority: pi, omp, opencode, kimi, kilo, mastracode) for long or unattended batches. Screen-manifest harnesses can settle `idle` while actually waiting for input (`docs-corpus/herdr/supported-agents.md`); a fleet of flaky seats produces flaky rounds.
- **Avoid for unattended seats**: `gemini` / `cline` ("detected but less thoroughly tested" → expect misclassification) and the no-integration kinds `amp` / `kiro` / `maki` (detection only, no session identity).
- One harness per seat: do not run two agents of the same kind in one pane, and never drive the same harness from two seats expecting independent state.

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
- Probes are harness-local. Never claim remaining headroom from a different harness's probe — and never sum a probe across harnesses.
- If the probed headroom is thinner than the fleet for a hard-cap harness (`copilot`, `agy`): shrink the fleet, spread the seats onto another account/provider, or ask the user. Do not launch N seats into a wall and discover it as five simultaneous 429s.
- Ollama local seats are VRAM-bound: N seats on one local model may serialize or OOM — treat local seats as serial unless the box has the headroom.
- Ollama `:cloud` seats are plan-capped on concurrent requests to the hosted account: Pro and pay-as-you-go allow 3, Max/Team 8, and a free tier is reported as ~1. A `:cloud` fleet beyond the account's slot count serializes or rejects — cap `:cloud` seats at the plan limit and confirm the account's plan before sizing the fleet (caps per docs.ollama.com and the account's own docs; third-party figures for free-tier slots conflict).
- Costs: a T2 fleet is cost-insensitive by tier, but a *brainstorm* fleet spends the same budget while producing only a decision — keep brainstorm seats at T1/T3 unless the question is genuinely T2.

### 4.7.6 Ask-user gate (extended)

Fire the §4.6 step-4 gate (house Evidence + Recommend + Options) when **any** of these holds, on top of the §4.6 conditions:

- fleet size > 3 in a brainstorm, or > 2 in a delegation batch;
- only one harness is usable but the plan needs distinct seats;
- every seat lands on one provider account and the task is T2 or unattended;
- two candidates tie for a seat's model, or a seat's tier is genuinely ambiguous;
- the fleet would exceed the hard cap of 5.

Never fire for an unambiguous single-seat T0/T1 pick, or when `~/.config/herdr/routing.json` resolves the tier.

### 4.7.7 Fleet plan artifact

Write one line per seat plus a header **before** the first layout call, and keep the ledger in step with it (the ledger row carries `tier`, `harness`, and — since v0.25.0 — `model`):

```text
fleet: 3 seats | seat1 t1 feature → claude / sonnet | seat2 t2 refactor → claude / opus | seat3 t3 cross-check of seat2 → codex / gpt-5
spread: 2 harnesses, 2 model families | budget: claude acct 2×, codex acct 1×
reason: 2 independent sub-tasks share one family (batch rule); the cross-check uses a different one
```

Every harness and model name in the plan must come from the local probe (§4.6 step 2), not from the corpus or from a prior session. If the plan changes mid-flight, update the ledger — the ledger, not the context, is the source of truth (§1.6). A seat that was never planned is a seat you cannot verify; a planned seat that never started is a ledger row to mark `lost` (§3), not a silent omission.

## §5 Privileged & secret-entry commands (sudo pattern)

1. `herdr_layout pane_split` — dedicated pane for the privileged command. Never run it in the calling pane.
2. `herdr_pane run` the sudo (or other privileged) command in that pane.
3. `herdr_pane wait_output` for the password prompt (e.g. `"[sudo] password"`).
4. **Notify the user to type their password directly into the TUI pane.** Do not proceed on their behalf.
5. `herdr_pane wait_output`/`read` for the completion marker.
6. `herdr_pane read` the result.
7. Keep the pane open — sudo credential caching is per-tty, so follow-up privileged commands in the same pane skip re-prompting.

This generalizes to any interactive secret prompt: GPG passphrase, SSH key passphrase, 2FA code, etc.

**Anti-patterns:**

- NEVER `send_keys`/`send_text` a password or secret into a pane.
- NEVER pipe a password, e.g. `echo pw | sudo -S`.
- NEVER ask the user to paste a secret into the agent/chat — only into the TUI pane directly.
- NEVER run sudo (or any privileged/secret-entry command) in the calling pane — always a dedicated split pane.

Drift rule: if any section above starts restating tool parameters or capabilities, delete that section.

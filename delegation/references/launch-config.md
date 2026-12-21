## §4 Launch configuration: model discovery + quota pre-flight

Discover model names and quota state at call time — never hardcode a model name or quota number in a prompt or plan.

| Harness  | List models                   | Model flag | Quota/usage surface                                                                          |
| -------- | ----------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| pi       | `pi --list-models [search]`   | `--provider`, `--model`, `--models` | `pi auth <cmd>` (provider readiness); Ollama Cloud and Command Code bill per account, see `subscriptions` |
| cmd      | `cmd --list-models`           | `-m`/`--model <id>`, `--effort <level>` | web: Command Code Studio → Billing; plan facts in the routing profile's `subscriptions` |
| opencode | `opencode models`             | model config; check `opencode --help` for a flag                                                     | in-TUI percentage indicator only                                                             |
| claude   | no CLI list — in-TUI `/model` | `--model`, `--fallback-model` | in-TUI `/usage` or `/status` |
| codex    | no CLI list — in-TUI `/model` | `-m`/`--model`, or `-c model="..."` | in-TUI `/status` |
| copilot  | no CLI list | `--model <model>` (default `auto`) | **hard cap** on free tier — re-verify via the probe recipe |
| agy      | no CLI list surfaced | none surfaced | undocumented cap, expect HTTP 429 |

Re-verify: exact commands, flag syntax, and any numeric caps drift between CLI versions — cross-check the local `<harness> --help` before relying on them; do not carry numbers forward from a prior session.

**This table describes other machines.** For *availability* (which harnesses and models exist here) use the local probe — `../bin/herdr-capabilities.py` (§4.6 step 2). For *flag syntax* the local `<harness> --help` wins over this table.

**Unlisted harness.** A harness with no row in these tables has no verified flags: read its `--help` and tell the user before delegating to it.

**Quota probe recipe** (all harnesses): launch an idle seat, **type** the usage command with `hc keys` (e.g. `/usage`, `/status`; `hc send` tags text, so it reads as chat — see §6), then `hc read` to record tier/quota — advisory only, format varies by CLI version. Probe before delegating to a hard-cap harness (copilot, agy) or before a batch that could exhaust a shared limit.

## §4.5 Permission / auto-approval modes at launch

Most harnesses block shell commands by default. Pass the flag on the `hc run` line (or in the template `command`). Confirm a flag in the local `<harness> --help` before using it; `--help` wins over this table. Codex has **no** `--full-auto` flag in this version — do not cite it.

| Harness  | Intermediate (recommended default: edits auto, exec gated) | Full auto-approval (yolo)                                                 | Read-only / plan                                                                |
| -------- | ---------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| claude   | `--permission-mode acceptEdits`                            | `--dangerously-skip-permissions` or `--permission-mode bypassPermissions` | `--permission-mode plan`                                                        |
| codex    | `-s workspace-write -a never` (or `--approve-for-me`)      | `--dangerously-bypass-approvals-and-sandbox`                              | `-s read-only`                                                                  |
| gemini   | `--approval-mode auto_edit`                                | `-y`/`--yolo` or `--approval-mode yolo`                                   | `--approval-mode plan` (newer CLI gates behind `experimental.plan` — re-verify) |
| copilot  | `--allow-all-tools` (paths/URLs still asked)               | `--allow-all` / `--yolo`                                                  | none — use `--allow-tool` granularly                                            |
| agy      | none — single switch only                                  | `--dangerously-skip-permissions`                                          | none                                                                            |
| pi       | none needed — no permission popups by design               | none needed                                                               | none                                                                            |
| cmd      | `--permission-mode accept-edits`                           | `--permission-mode yolo`                                                  | `--permission-mode plan` (or `--plan`)                                          |
| opencode | none in `--help` — config-driven (`opencode.json` `permission`) | `--auto` (auto-approves every permission not explicitly denied — dangerous!) | none in `--help` — config-driven |

**Escalation ladder** (agent blocked on approval): `hc read` to classify the prompt (§3) → single approval: send the confirmation key(s) → repeated approvals for the same action kind: pass the intermediate auto-approval flag on the **next** launch (never change flags mid-session) → secret/credential prompt: never auto-answer, escalate to the user (§5).

**Unattended-yolo rule** — unattended workers must never stall on permission prompts: if the work is explicitly unattended (the user asked for fire-and-forget, or a long batch they will not be watching), launch with the harness's full-auto-approval (yolo) flag from the table above instead of the intermediate default — a blocked worker nobody is watching is a dead worker, and §3's blocked-handling path presumes someone is present to service it. Scope: only with the user's explicit unattended intent (never choose yolo yourself for convenience — mirrors §1 step 4), only in repos/dirs the task owns, and state one line in chat that the seat runs with auto-approval and which flag was used. Anything touching secrets, credentials, or paths outside the task's ownership → §5 pattern, never yolo. Interactive/watched sessions keep the intermediate default.

**On the `hc run` line:**

- **Never launch a delegated harness bare — always pass an approval flag** (standing decision: bare seats stalled at permission prompts while the primary sat in `hc wait`, wasting whole 180 s wait-timeouts). Pick from the table above and confirm in the local `<harness> --help` — do not invent a flag. Intermediate default: `claude --permission-mode acceptEdits`, `gemini --approval-mode auto_edit`, `codex -s workspace-write -a never`, `copilot --allow-all-tools`, `agy --dangerously-skip-permissions`, `pi`/`opencode` nothing.
- **Go full yolo when the seat will be waited on and nobody services its prompts** — `hc wait` (especially `--children all`, §1 step 4) makes every blocked seat cost a 180 s check-in, indefinitely, and §3 recovery presumes a person to ask. Yolo flags: `claude --permission-mode bypassPermissions`, `codex --dangerously-bypass-approvals-and-sandbox`, `gemini -y`/`--approval-mode yolo`, `copilot --yolo`/`--allow-all`, `agy --dangerously-skip-permissions`. Limits: never yolo anything touching secrets, credentials or privileged entry (§5); keep to repos/dirs the task owns; say in one chat line which flag each seat got. Flags cannot change mid-session — the fix is `hc kill; hc rm` + relaunch with the flag. A watched interactive seat the person is steering may keep the intermediate default.

## Irreversible actions (never yolo, never delegated silently)

Always need explicit user approval at the preflight; if discovered mid-run, the seat stops and asks:

- (a) deleting or overwriting raw/primary data;
- (b) releasing data outside the team (including, in any form, human/clinical data);
- (c) submitting anything externally (paper, grant, email, public release);
- (d) compute/spend above the budget stated in the plan;
- (e) deleting shared state (shared refs, shared DBs, shared branches).

Full auto-approval for anything else never covers these. Copy this list into the brief of every seat that could reach them.

# Changelog

### v0.47.0 (2026-12-21)

- **Subscriptions in the routing profile**: `~/.config/herdr/routing.json` takes an optional `subscriptions` list. Each entry gives a plan's billing type (`flat`, `credits`, `metered`), the harnesses that draw on it, its renewal and `checked` dates, its limits and what happens when it runs out (free text), an optional `concurrency`, and per-model allowances, caps or `until` dates. The agent spends free and high-allowance models on bulk work, keeps scarce allowances for the seats that need them, counts seats per plan, and treats a plan that stops when it runs out as a hard limit. Format in `delegation/references/preflight-tiers.md` step 0.
- **Probe**: `herdr-capabilities.py` checks each subscription (harness not installed, renewal date passed, `checked` older than 60 days) and marks each model ok, unverified, no-model or expired. It now lists `cmd` (Command Code) and its models. With no profile, it says where to put one.
- **Finding the feature**: new `bin/routing.example.json`, a README section "Your routing profile (optional)", and a router rule: with no profile, ask the user once which plans they have.
- **References**: `cmd` rows in the model and permission tables; Ollama `:cloud` concurrency updated to Free 1, Pro 3, Max 10.
- **delegation/SKILL.md** trimmed about 200 tokens below the 5000-token lint limit, with no rule removed.

### v0.46.0 (2026-12-19)

- **Plan pane, status at a glance**: "done" and "awaiting check" were nearly the same blue. Each status now has its own tone (green done, amber working, violet awaiting check, red blocked or lost), with a darker set for light themes. The list shows status pills, sorts the seats that need attention first, and a callout at the top names them.
- **Plan pane, narrow widths**: the 340 px minimum is gone. The pane measures itself: below 380 px seats shrink, pills move under the text and the brainstorm ring becomes rows.
- **Plan pane, connectors**: drawn as paths. Delegation curves follow each seat's real `after` links instead of one arrow per wave, dashed until the seat above is verified; parallel workers feed the barrier segment below them; team links use the accent colour, since green means verified. Rows too wide for the pane wrap and keep the plain arrows (brainstorm rows have none). A dependency that skips a wave has no curve and is listed under "waits for".
- **Plan pane, less motion**: on a seat, a spinner means working and a pulse means blocked. The progress bar and barrier no longer pulse.
- **Plan pane logic** moved to `mods/batch-plan/plan.js`, tested by `node bin/test_plan_logic.mjs` (status, order, links, text contrast). README screenshots retaken on demo ledgers.

### v0.45.0 (2026-12-18)

- **desktop-mods: making a mod look good** (lessons from the sidecard mod): `gpui-base` components are headless (draw the track, thumb, box or chevron yourself, and read the doc comments first — `Progress` needs a `ProgressTrack` and `ProgressIndicator`; `Select` leaves focus handles and arrow keys to you); a mod cannot add Rust crates, so no design-system shortcut; `theme()` returns colours only and its accent can be a near-white slate, so keep a small fixed palette of semantic tones and `#rrggbbaa` tints (fall back to the plain colour for short hexes) plus a local spacing and radius scale; underlined tabs, tinted callouts with an icon, status pills with a tinted header and row stripes, a coloured bar beside section titles, a filled primary button, a tinted selected option, foldable sections, green at 100%; motion is `.transition(prop, …)` on `opacity`, `width`, `height`, `left`, `top` only; `TextView.markdown` covers headers, lists, quotes, strike, code and links (underline needs a custom marker), bold/italic need a font with those faces, and html vs markdown views need separate, stable id prefixes; untrusted text in a markdown view is an injection surface — sanitise in a pure module (entities, never backslashes; break `](` and `]:`; escape ambiguous spans) and test with hostile strings; keep pure logic in a sibling module so `node` can test it; size table columns from content, not equal `flex_1`.
- **Screenshots**: `herdr-app shot` only — never `spectacle`, `grim`, `import` or other full-screen capture (they grab the whole desktop); save shots in the session scratchpad, never commit them, wait 3–5 s after a change, and rewrite the file an open `sidecard show` pane reads instead of opening a second pane.
- **Interactions are untested by the agent**: pointer/key automation is off the table, so clicks, toggles and typing go on a list for the user to try, along with which `on_click` handlers were deliberately left alone.

### v0.44.1 (2026-12-15)

- **Narrow panes**: the agent list wraps long task and detail lines instead of cutting them to one line, and the seats wrap onto more rows. The sideways-scroll wrapper behind the 340 px minimum was making the content as wide as its longest line, which stopped all wrapping; it is gone, so a pane narrower than 340 px now clips on the right instead of scrolling.
- **Team diagram**: the lead sits above the seats with an arrow to each (the task, lit while a seat runs), and an arrow from each seat into a `handoff.md` bar (where results are recorded). No seat-to-seat links, because seats never talk to each other.

### v0.44.0 (2026-12-15)

- **Plan pane in every mode**: `parallel` and `brainstorm` now tell the lead to open the plan pane once per batch (it was only in delegation §1.6).
- **Saved agent teams**: `herdr-batch.py new --mode team --team .agent-team/team.json` seeds one idle row per seat, and the pane draws a roster (idle seats dimmed as on call, running ones lit, "session saved" in the list). `delegation/references/saved-team.md` says when to open it and which fields to set on launch and finish.

### v0.43.0 (2026-12-15)

- **Plan pane fix and screenshots**: `herdr-batch.py plan` no longer fails when the installed mod folder is a link to the repo copy (it skips the self-copy), and the README shows the pane in each mode, captured from live test runs.

- **Router frontmatter**: restored the `triggers` list and put "Use when…" first in the description (both were missing and failed the skill-forge lint); ignore the typings `herdr-app check` writes into `mods/*/`.

- **Plan pane**: new `batch-plan` desktop mod (`mods/batch-plan/` at the repo root; `desktop-mods/` stays the skill for customizing Herdr) and `herdr-batch.py plan <ledger>` to install and open it: animated seat avatars, a flow diagram from the new `after` ledger field, progress bar and task list, live agent status, click to peek. Setting `round` also appends to the row's `rounds` history, so the brainstorm timeline shows a skipped round (usually R2) as skipped, not done; ledgers without `rounds` look as before. An optional `role` field (builder, reviewer, worker, merger, juror, …) shows as a small label under each seat. The pane keeps a 340 px minimum width and scrolls sideways when squeezed below it. `new --mode delegation|parallel|brainstorm` picks the diagram: dependency waves; a verification barrier then merge; or a round timeline with seats around the lead.

### v0.42.0 (2026-12-06)

- **§2 receipt rule** (`delegation/SKILL.md`): deliverers must now state the commands run, exit codes, artifact paths and the sha256 of the primary artifact (or `receipt: none …` for no artifacts / read-only reviews) — a done report without a receipt is not completion. Receipts are claims to be spot-checked before anything irreversible rests on them.
- **§2 loop cap**: iterating against a pass/fail check is capped at 2 retry rounds; LLM re-review stays capped by §2.5's single re-check.
- **§2.5**: when the goldfish seat must judge against sources, the lead either pastes the sources into the brief or grants a read-only fetch/search tool and says so — the single sanctioned exception to "restrict tools".
- **§4.5 irreversible actions**: deleting/overwriting raw data, releasing data outside the team (incl. human/clinical data), external submission, compute above the plan's budget, and deleting shared state always need explicit preflight approval — never yolo, never silently delegated; copy the list into every seat's brief.
- **Batch ledger pins** (`bin/herdr-batch.py`): new optional provenance fields `pin_code` (commit SHA), `pin_pipeline` (pipeline/tool + version), `pin_data` (input-manifest sha256) via `--pin-code/--pin-pipeline/--pin-data` or `--field`; printed by `show` only when set; never required for `verified`. New `bin/test_ledger_pins.py`.
- Fresh-seat review found two stale `desktop/…` references (`parallel/SKILL.md`, `delegation/templates/README.md`) — fixed.
- The 5-seat cap is documented everywhere as a limit on *concurrent* seats; sequential waves are fine and need no re-approval.
- This release was implemented by a three-seat team (Claude Sonnet, Pi/glm-5.3) and reviewed by a fresh Opus seat against the implementation plan; see `PLAN.md` (untracked, deleted after execution).

### v0.41.0 (2026-12-06)

- Removed the `bin` and `docs-corpus` symlinks from the five sub-skill folders. Sub-skills now reach the shared root copies as `../bin/` and `../docs-corpus/`.
- Breaking: merged the `desktop` sub-skill into `delegation` and removed `herdr-lab-desktop` (delete its install link). Section map: desktop §1 → §1, §2 → §3, §3 → §5, §4 → §1.6, §5 → §2.5, §6 → §6. Seat templates moved to `delegation/templates/`. The command map, launch details and seat placement are in `delegation/references/hc.md`; §4.6 moved to `references/preflight-tiers.md`.

### v0.40.0 (2026-12-06)

- **Removed the old `herdr` TUI CLI edition.** Deleted `docs-corpus/herdr/` and all `herdr_layout` / `herdr_pane` / `herdr_agent`, pi-herdr, herdr-convo, zoetrope and agent-quota plugin material.
- `delegation` is now the planning and verification core with the same section numbers; launch, recovery and sudo steps live in `desktop`. The router reads both.
- `bin/herdr-capabilities.py` no longer needs the `herdr` binary: it checks a fixed harness list on PATH instead of the live kind enum and integration status.
- `bin/herdr-batch.py` row fields: `terminal` replaces `pane_id` / `tab_id`; `convo_cursor` is gone.
- Brainstorm, parallel, diagrams and READMEs updated to match. Earlier entries below describe both editions.
- Passed through the skill-forge linter: long sections moved to `references/`, descriptions lead with "Use when", dead links in the copied docs repointed, changelog moved to this file.

### v0.39.1 (2026-12-06)

- Saved teams (`desktop/SKILL.md` §6), rules carried over from the `agent-team` script: explicit Claude permission mode and git allowlist for committing seats, worktree location and cleanup, a condition for accepting trust dialogs, and a foreground check before typing `/compact`. Also: resume a seat from the folder it started in. Live-tested with Claude and Pi on short sessions; results and gaps are listed in §6.

### v0.39.0 (2026-12-06)

- **Saved teams** (`desktop/SKILL.md` §6): `.agent-team/team.json` in the workspace keeps each seat's launch command and session ID until deleted. Seats run only while they have a task, resume their own session, are capped at 250k context (Claude, Codex) or compacted before ending, and share state through `handoff.md`. Launch, compact and resume were live-tested with Claude and Pi; Codex, OpenCode, agy and the 250k trigger were not.
- Replaces the pointers to the standalone `agent-team` skill (shared record, running seats).
- Desktop launch lessons: first-message flags for `opencode` and `agy`, pass `PATH` to seats, read the screen after launch, trust-dialog keys are Claude-only. Delegation §4.7.5: never forward whole transcripts.

### v0.38.3 (2026-12-06)

**`group-chat` is now `agent-team`.** The router table row, `desktop/SKILL.md` §5 and `brainstorm/SKILL.md` point to the standalone `agent-team` skill (repo `herdr-mods/agent-team`): a CLI-only persistent team led by the current session, replacing the `group-chat` desktop mod and its `groupchat` command. Older entries keep the old name.

### v0.38.2 (2026-12-03)

- Fixes from the first live goldfish test: both pi templates used an `ollama` provider that no longer exists (now `ollama-cloud`); `codex-lean` adds `--no-daemon` so its `--disable` flags do not stop at a shared-server prompt; template notes record that `codex-lean` loads `AGENTS.md` and MCP servers and cannot read files where bubblewrap is blocked.
- Live result (one run each, `pi` / `glm-5.3-flash`): a goldfish reviewer and a reviewer given the author's reasoning both found all three planted flaws, so no benefit from isolation was shown on this easy document.

### v0.38.1 (2026-12-03)

- Seat templates: `pi-heavy` turns skills off as documented; `copilot-lean` drops custom instructions; `codex-lean` disables memories, plugins, hooks and apps; `claude-lean` disables auto memory; `gemini-lean` drops extensions; `opencode-lean` removes the unsupported `--pure` and two unknown env vars and runs `--standalone`; `agy-lean` drops a print-mode-only flag. Re-install with `bin/install-templates.sh` to apply.
- The template README and the parallel skill now state what each lean seat still loads.

### v0.38.0 (2026-12-03)

- **Goldfish review** (delegation §2.5): one fresh read-only seat checks a cross-checked artifact, a T2 brief or a brainstorm synthesis without the history; findings are triaged, with one re-check at most. Adapted from Google's Elephant-Goldfish Model; not yet tried in a live seat.
- **Model classes** (delegation §4.6): frontier / large / medium / mini replace frontier / workhorse / small; open-weight size is a hint only, and the user's assignment wins.
- Parallel: costly or hard-to-verify batches launch one trial seat first.

### v0.37.4 (2026-12-03)

**Desktop seats are hidden by default.** This replaces the v0.29.2 visible-tab default: hidden seats work better when several agents are already running. `desktop/SKILL.md` gains a "Seat placement" table (hidden, floating peek, split pane, new tab, park), and parallel and the delegation preflight follow it. The peek, keep and park commands come from the `herdr-app` 0.1.18 command list and are not yet live-tested.

### v0.37.3 (2026-12-03)

**Parallel fixes and diagrams.** The parallel Launch steps now start with delegation's approval preflight. Parallel's "conflict means stop" rule explicitly replaces the send-back step of delegation §1.5. The optional merge seat is planned up front, counts toward the cap of 5 and launches after the barrier and verification. Lean seats are marked desktop-only. Added diagrams in `parallel/diagrams/`.

### v0.37.2 (2026-12-03)

**Delegation fixes and diagrams.** Cross-check seats use a different family where available (§4.7.3). The §4.7.7 fleet-plan example now follows the batch rule, the dependent-batch row in §4.7.2 says what runs when, and the sub-skill README lists §4.7 once. Added team-recipe diagrams in `delegation/diagrams/`.

### v0.37.1 (2026-12-03)

**Brainstorm fixes and diagrams.** The relay rule now says what it means: contract fields are copied as written with names stripped, and raw transcripts are never relayed. Divergent brainstorms are 4–5 seats (was 4–6, above the hard cap of 5). Added team-recipe diagrams in `brainstorm/diagrams/`.

### v0.37.0 (2026-12-03)

**Removed harness induction and the per-harness and provider docs.** The `herdr-lab-induction` sub-skill, `docs-corpus/harnesses/` and `docs-corpus/providers/` are gone: the captures went stale within weeks, and the local `<harness> --help` is current. Delegation and desktop now point to it. The desktop seat-template setup rules moved into `desktop/SKILL.md` §1. If you symlinked `herdr-lab-induction`, remove that link.

### v0.36.0 (2026-11-29)

**Pointer to the standalone `group-chat` mod.** Router table row, `desktop/SKILL.md` §5 and `brainstorm/SKILL.md` now point to `group-chat` (open multi-agent room with polls, replies, roles, attachments; repo `herdr-mods/group-chat`) as an optional desktop transport for *open* discussion and delegation hand-offs. Blinded brainstorm stays here. All sub-skill versions were realigned to the README's current version (they had lagged at 0.32.0).

### v0.35.0 (2026-11-19)

**Removed the decision-model shadow sidecar.** `bin/ollaya-shadow.py` (v0.33.0) and its §4.7 documentation are gone: tier and effort choices stay with the §4.6 criteria and the §4.7.4 table, applied by the orchestrating agent. The local Ollaya decision models scored too weakly and too poorly calibrated on this task to be worth the extra moving part. The v0.33.0 entry below is kept as history.

### v0.34.0 (2026-11-18)

**Seat cap now ledger-enforced.** The §4.7.2 hard cap of 5 seats existed only as skill prose (`herdr-batch.py` validated row fields, not fleet size). `bin/herdr-batch.py set` now refuses a new row that would exceed **5 concurrent seats** (active rows — not merged/lost) with an error that states the §4.7.6 ask-user gate; after the user approves, re-run with `--user-approved` and the ledger records the exception (`cap_exception_utc`, printed once). Merged/lost rows free their seat, so sequential waves are unaffected; updating existing rows never trips the check. Verified: 5-seat batch refuses a 6th, accepts it with `--user-approved`, frees a seat on terminal state. `delegation/SKILL.md` §4.7.2 documents the enforcement; `parallel/SKILL.md` was NOT updated (skill-memory accumulated-experience gate refused the edit — herdr-lab-parallel used in 0 of 2 sessions; the one-line note is deferred until real use clears the bar).

### v0.33.0 (2026-11-18)

**Decision-model shadow sidecar (`bin/ollaya-shadow.py`).** After the §4.7 fleet-plan rows land in the ledger, `suggest` asks a local Ollaya daemon (TypeSafe `/v1/systemone` wire format, port 11435, `laya:en`) **two typed questions** per seat — §4.6 tier (T0–T3) and §4.7.4 per-seat thinking/effort level — and writes a sidecar `<ledger>.shadow.json` (suggested tier, effort, per-question confidence, source flags). Division of labour: the decision model owns tier and effort picks; the §4.7.4 table is applied **only as a fallback** when the daemon is unreachable (`effort_source: "table-fallback"`, derived from the row's actual tier; `--no-fallback` errors instead); harness, seat model, quota and family diversity stay with §4.6/§4.7 — suggestions are shadow data, never a launch decision. `report` prints suggestion-vs-actual agreement across batches (table-fallback rows are unscored). Stdlib-only; auto-exposed through each sub-skill's `bin` symlink. Optional: everything degrades to the previous behaviour when no Ollaya daemon exists.

### v0.32.0 (2026-11-17)

**Heavy working tier for the seat templates + per-seat customization in setup.** `desktop/templates/` now ships a second tier alongside the lean read-only one: `pi-heavy` (glm-5.3:cloud, high thinking), `claude-heavy` (opus, high effort, `acceptEdits`), `codex-heavy` (workspace-write, `-a never`), `gemini-heavy` (`auto_edit`), `copilot-heavy` (`--allow-all-tools`, high effort), `opencode-heavy` (config-driven posture), `agy-heavy` (accept-edits, high effort) — intermediate approval posture for supervised T1/T2 work, read-only never claimed where it isn't true (opencode). Lean bodies still forbid edits; heavy bodies allow scoped edits and demand a changed-paths report. The induction setup flow now always walks every installed seat with you after the copy (model / effort / posture — installed copies only, never repo files). Effort-by-tier guidance now stated in `delegation` §4.7.4, `parallel/` and `brainstorm/` (effort on the synthesizing or T2 seat, never uniform max across a fleet). Template frontmatter is plain-scalar YAML (`hc` prints values verbatim).

### v0.31.0 (2026-11-17)

**Lean desktop seat templates + a parallel-subagents mode.** `desktop/templates/` ships ready-made read-only, zero-context-injection seat definitions for every harness in the corpus (`pi-lean`, `claude-lean`, `codex-lean` (read-only sandbox, `-a never`), `gemini-lean`, `copilot-lean`, `opencode-lean`, `agy-lean`) — each is one Markdown file with `name`/`description`/`command` frontmatter, installed by the new `bin/install-templates.sh` (no-overwrite, `--dry-run`/`--only`/`--force`, prints `hc templates` at the end). Nothing is auto-installed: `herdr-lab-induction` gains a desktop section that offers the setup when `~/.config/herdr-core/templates/` is missing/empty, probes what is actually installed (`command -v`, `--version`, `ollama list`, `pi --list-models`), asks which harnesses/providers/models to wire, and only then copies and edits the **installed** copies. New sub-skill **`herdr-lab-parallel`** (`parallel/`): fan one task out to 2-5 independent seats behind a single barrier — independence precheck, per-seat tier/model/effort table (T0/T1 flash + low effort, T3 read-only, one T2 synthesis seat max), shared-quota math (`:cloud` plan caps, VRAM serialization), lean read-only seats preferred for the fan-out, per-subtask acceptance checks before merge. Sits between `herdr-lab-delegation` (heterogeneous deep tasks) and `herdr-lab-brainstorm` (critique rounds). All six sub-skills + router now at 0.31.0. Note: v0.30.0 bumped only `desktop/SKILL.md` and the README badge; this release unifies all versions again.

### v0.30.0 (2026-11-12)

**Approval flags mandatory on delegated desktop launches.** User report: delegated harnesses launched bare (no permission flag) stalled at approval prompts while the primary sat in `hc wait`, wasting whole 180 s wait-timeouts. `desktop/SKILL.md` §1 step 3 now embeds `<approval-flag>` in the launch line and forbids bare launches: intermediate default picked from delegation §4.5 / `docs-corpus/harnesses/permission-modes.md` (e.g. `claude --permission-mode acceptEdits`), full yolo whenever the seat will be waited on with nobody servicing prompts (batches default yolo; `claude --permission-mode bypassPermissions`, `codex --dangerously-bypass-approvals-and-sandbox`, `gemini -y`, `copilot --yolo`) — never for secrets/privileged entry (§3). Template launches put the flag in the template's `command` frontmatter. Recovery: `status: blocked` is now classified (relaunch-on-bare vs ask-the-user), and the §1 command map carries the flag. Flags cannot change mid-session; the fix is kill + relaunch.

### v0.29.2 (2026-11-12)

**Desktop delegation is visible by default.** Standing user preference: delegated seats are shown in the window by default; the Agents side panel alone is not acceptable output. `herdr-lab-desktop` now adopts every `hc run --bg` seat right after launch with `hc label <t> herdr.space=<space-id>` (app creates a tab; `herdr.tab=<tab-id>` places it into an existing one — live-verified on hc 0.1.20, tab removed on `kill`+`rm`), or launches straight into a tab with `herdr-app do tab.new`. Hidden seats now require an explicit request for invisible pure orchestration. Also recorded: for plain shell commands use `hc run --bg ... -- sh -c '...'` — args after the agent name go to a harness expecting a file argument, and `bash "echo x"` exits 127.

### v0.29.1 (2026-11-09)

**Edition guard on the CLI sub-skills.** `delegation`, `brainstorm` and `induction` now open with a guard (`HC_TERMINAL_ID` set and `HERDR_PANE_ID` unset means desktop: use `desktop/SKILL.md`), and their descriptions start with "Old herdr TUI CLI edition only". A harness that loads a sub-skill directly, bypassing the router, is now redirected instead of issuing `herdr` commands the desktop does not have.

### v0.29.0 (2026-11-09)

**Herdr desktop edition.** Two new sub-skills sit beside the CLI ones, which are unchanged. `desktop/` (`herdr-lab-desktop`) covers delegation, batches, waiting, recovery and sudo with `hc` + `herdr-app`, with a CLI-to-desktop command map and a ledger mapping. `desktop-mods/` (`herdr-lab-desktop-mods`) covers cloning and writing mods and layouts, the `check` → `status` → `shot` loop, installing community mods, and porting usagebar-style meters (no shipped desktop mod provides them as of 2026-11-09). The router gains an edition check (rule 10). `docs-corpus/herdr-desktop/` holds the `hc`/`herdr-app` captures, the installed `AGENTS.md` and `herdr.d.ts`, and the `herdrdev/herdr-app` and `herdrdev/herdr-core` docs. The desktop and old CLI do not share sockets, plugins or commands; the desktop does not load `~/.config/herdr/plugins`. The password-entry flow in `desktop/` §3 is composed from the manuals and not live-tested.

### v0.28.4 (2026-11-06)

**`opencode --auto` enters the permission tables; Ollama `:cloud` plan caps enter the budget check.** The §4.5 table and `docs-corpus/harnesses/permission-modes.md` now carry `--auto` as the only permission CLI flag opencode surfaces (verified against the regenerated 1.19.3 `--help` capture — the capture itself was unchanged, so no flag drift); everything else stays config-driven by `opencode.json` `permission`. §4.7.5 gained a bullet capping Ollama `:cloud` seats at the account's plan limit (Pro/pay-as-you-go 3 concurrent, Max/Team 8, free ~1 per third-party sources) so a `:cloud` fleet cannot be sized past the account's slots. The five `opencode` online-docs pages (agents, cli, config, models, permissions) were re-ingested from `opencode.ai/docs` via a herdr pane after the 2026-09-02 copies; the fresh `permission` page independently documents `--auto`.

### v0.28.3 (2026-11-06)

**URL password redaction in induction captures now runs to the last `@`.** A password containing `@` or `/` previously left its tail exposed. Over-redaction is accepted as the safe direction. Multi-line `[env: ...]` values were reviewed and left as they are: harnesses only receive the allowlisted environment, so a secret can't appear in one. Found by automated security review.

### v0.28.2 (2026-11-06)

**Tighter secret handling in induction captures.** The v0.28.1 environment filter was a denylist, so a credential with an ordinary name such as `DATABASE_URL` still reached the harness; harnesses now get an allowlisted environment instead. `[env: NAME=value]` redaction stopped at the first `]`, which left the tail of a value containing one, so it now removes the rest of the line. Passwords in URLs are also redacted. Found by automated security review.

### v0.28.1 (2026-11-06)

**Induction captures no longer risk publishing secrets.** `bin/herdr-induct.py` ran harnesses with the full environment and merged stderr into a file bound for a public repo, and some CLIs print live values in `--help` as `[env: NAME=value]`. Harnesses now run without credential-like environment variables, `[env: ...]` values and common token shapes are redacted, username and hostname matching ignores case and covers the full hostname, and stderr is read only when stdout is empty (`opencode` prints its help there). A scan of the existing captures and cards found nothing to remove. Found by automated security review.

### v0.28.0 (2026-11-06)

**New sub-skill: `herdr-lab-induction`.** Only 7 of herdr's 23 kinds had a corpus, and the skill forbids flags that aren't in it, so a new harness couldn't be delegated to properly without manual work. Induction captures `--help` and the version with `bin/herdr-induct.py`, ingests official docs through the optional `docs-ingest` skill, fills a harness card, and proves the harness with one live interactive seat. Rerunning it is the refresh path. It never commits, installs a harness, or touches credentials or routing. Delegation §4 now reads cards when present. Router, delegation and brainstorm move to the shared version.

### v0.27.2 (2026-11-06)

**Routing profile is checked before it is trusted.** `bin/herdr-capabilities.py` now validates `~/.config/herdr/routing.json` per tier (`ok` / `unverified` / `no-harness` / `no-model`) and flags a profile older than 60 days as `stale`. §4.6 step 0 honours only `ok` and `unverified` tiers; anything else falls through to normal discovery. Adds `bin/test_routing_check.py`. Patch release: delegation/SKILL.md and the probe; router and brainstorm text unchanged.

### v0.27.1 (2026-11-04)

**Workspace-hygiene expectation in delegation §1 step 4 task briefs.** The `workspace-hygiene` pi extension only hooks pi itself — secondary harnesses (claude/codex/opencode/agy/…) get no hygiene prompt from it, so delegation briefs now carry the expectation explicitly: keep the workspace tidy, clean up scratch/untracked files created by the task before finishing, and expect a post-run delta notice from the primary pi session (>5 new untracked files, >100 MB generated-dir growth; notice-only, nothing auto-deleted, but leaving more behind is a failed task). Patch release: delegation/SKILL.md only; router and brainstorm text unchanged.

### v0.27.0 (2026-11-01)

**Removed the last headless-launch exception: the primary harness never launches another harness in headless mode.** v0.26.0 and earlier still permitted print-mode invocations (`-p` / `exec` / `--print` via `herdr_pane run`) for the short read-only T3 case — §4.6's T3 note explicitly preferred `claude -p` one-shots. That exception is gone:

- **§1 note rewritten as an absolute ban.** "No headless harness launches — ever": no `-p` / `--print` / `-ne` / `exec` / piped-stdin invocation of any harness CLI, via `herdr_pane run` or a direct shell call, for any tier. Rationale unchanged (no lifecycle, no §2 states, no §3 recovery — a blocked sub-agent hangs silently). "One-shot" now explicitly means *one delegated opinion via one `herdr_agent prompt` to an interactive seat*, never a headless run.
- **§4.6 T3 note rewritten.** T3 short reviews use an interactive plan-mode session (§4.5). The retrieval concerns that motivated headless runs are answered by existing §2 paths: `herdr-convo latest --text` (claude/codex/opencode/pi — reads the transcript directly, bypassing TUI truncation) or a temp-`.md`-file fallback; the "Generating… / `idle`" pattern remains a documented false-settlement flavor (§2/§3).
- Version bumped to 0.27.0 across router + both sub-skills; no changes to brainstorm workflow text (its seats already launch via delegation §1, which is now ban-covered).

### v0.26.0 (2026-10-28)

**Added a local fleet probe, because "which harnesses and models are available?" is a question about the machine, not about the docs.** The corpus said what a harness *supports*; §4.6 step 2 pointed at `herdr agent start --help` (the kind enum) and a corpus kind table (a snapshot of another machine's herdr) — neither of which says what the box you are running on actually has installed, authenticated, and model-equipped. A seat chosen from that list is a seat that may not exist.

- **`bin/herdr-capabilities.py` (new, stdlib-only)** — probes the local machine in four signals: the **live** `--kind` enum (`herdr agent start --help`), what is on PATH (`command -v`), per-agent **integration state** (`herdr integration status` → `current (vN)` = lifecycle authority, `outdated`, `not installed` = screen-manifest only), and **models per installed harness** (`pi --list-models`, `opencode models`, `ollama list`; harnesses with no CLI list report their in-TUI probe). `--json` for machine use, `--no-models` for a fast pass. Prints no secrets — only executable paths, hook paths, and model names.
- **§4.6 step 2 rewritten** — the discovery procedure is now an explicit a–f ladder (live enum → installed → integration reliability → models → one probe → per-machine honesty), with the rule stated outright: a skill file, a corpus capture, or a prior session's model list is *documentation of a different machine*, never availability here. The corpus is demoted to flag syntax, not inventory.
- **§4.7.3** — availability now cites the probe instead of the corpus kind table.
- **§4.7.7** — the fleet plan's harness/model names must come from the probe.
- **§4** — new note: "The corpus describes other machines" (snapshot for flag syntax, not an inventory).
- **Router** — new dispatch rule 9: availability is machine-local and only a probe knows it.
- **`brainstorm/SKILL.md`** — the setup paragraph now requires the probe and states that a lineup built from a remembered list is a lineup of unavailable seats.
- **Corpus refreshed for a real drift** — the kind enum was re-captured from a **0.9.0** binary (0.8.0 = 21 kinds → **0.9.0 = 23**): `qwen` is now a real `--kind` (it was docs-only in 0.8.0) and `muse` is new and undocumented. `docs-corpus/herdr/help-agent-start.md` and `docs-corpus/harnesses/herdr-supported-kinds.txt` were regenerated; `docs-corpus/herdr/supported-agents.md` gained a re-verification note and rows 22–23.
- **Sub-skill READMEs (new)** — `delegation/README.md` and `brainstorm/README.md` (also clears the two `skill-lint.py` WARNs "no README.md — public face missing").
- Master + both sub-skills bumped to **0.26.0** (updated 2026-10-28).

### v0.25.0 (2026-10-28)

**Added fleet composition — the missing "how many harnesses, which models" decision.** Before v0.25.0 the skill decided a model for *one* task on *one* seat (§4.6) and then consumed a seat count it never derived (§1 step 1 opened with "Count how many secondary agents the task will run concurrently"). Nothing in the skill answered *how many* harnesses to involve, *which* harness per seat, or *which* model per seat, and the per-seat model was not even recorded — `bin/herdr-batch.py` had no `model` field.

- **`delegation/SKILL.md` §4.7 Fleet composition** (new): decision order fleet size → harness spread → model per seat → budget → ask-user gate → fleet plan.
  - **§4.7.2 fleet size** — prescriptive intent→seats table (delegation 1 / N-per-sub-task / 2 max for a cross-check; brainstorm 4–6 divergent, 3–5 convergent, 2–3 factual, 2–4 synthesis) with a **hard cap of 5 seats** and anti-padding rules.
  - **§4.7.3 harness spread** — implementation batches keep one harness/family (consistency, one quota plan); brainstorm seats require **distinct harnesses and distinct model families**, and the **orchestrator's own model family counts as a seat's** (it writes the R0 draft, so three seats matching you are one prior sampled three times). Prefers lifecycle-authority harnesses for long/unattended batches; avoids `gemini`/`cline` (detection warnings) and the no-integration kinds.
  - **§4.7.4 model per seat** — per-seat tier and tier-matched model; brainstorm deliberately mixes families and puts a seat on another provider when one is available; same family ≠ diversity.
  - **§4.7.5 budget** — N concurrent seats on one account burn that window N times over; probes stay harness-local; shrink the fleet, spread accounts, or ask before launching into a 429 wall; Ollama local seats are VRAM-bound.
  - **§4.7.6 ask-user gate** — extended with fleet conditions (size > 3 brainstorm / > 2 delegation batch, single usable harness, single-account T2/unattended, ties, over the cap).
  - **§4.7.7 fleet plan** — a one-line plan (seats | harness/model per seat | spread | budget | reason) written before the first layout call.
- **§1 step 1 reordered** — "decide the topology" became "decide the fleet, then the topology": the seat count now comes from §4.7 instead of being assumed.
- **§4.6 ask-user gate** — stale "a §6 brainstorm" cross-reference fixed (the brainstorm is a separate sub-skill since v0.24.0).
- **§1.6 ledger** — the row schema now carries `model` alongside `tier` and `harness`.
- **`bin/herdr-batch.py`** — new `model` field (settable + shown); stale "§8 brainstorming" docstring reference fixed.
- **`brainstorm/SKILL.md`** — setup now routes through delegation §4.7; the sub-mode table gained a **Seats** column (4–6 / 3–5 / 2–3 / 2–4); a lost seat must be re-planned rather than silently replaced; new anti-pattern ("never run every seat on the orchestrator's own model family").
- Master + both sub-skills bumped to **0.25.0** (updated 2026-10-28).

### v0.24.1 (2026-10-28)

**Fixed the router body, which shipped truncated in v0.24.0.** The v0.24.0 commit left `SKILL.md` cut off mid-table (the body ended at the table header `| User intent | Sub-skill | What it covers |` with zero rows), so the router had no routing rows, no dispatch rules, and no drift rule — it could not route. The router body is now complete: the intent → sub-skill mapping table (delegation §1-§5 vs. brainstorm R0→R1→R2), eight dispatch rules (one-shot question vs. critique exchange, "brainstorm also needs delegation" because the brainstorm protocol references "delegation §N", mixed request = brainstorm then delegate, shared-assets location, standalone symlink use, tool-schema-is-source-of-truth), and a shared-versioning note. Frontmatter is unchanged apart from the version bump. Master + both sub-skills now carry version **0.24.1** and `updated: "2026-10-28"`. No workflow text in the sub-skills changed.

### v0.24.0 (2026-10-14)

**Split the two modes into independently symlinkable sub-skills (router + sub-skill layout).** `SKILL.md` became a router; `delegation/SKILL.md` (`herdr-lab-delegation`, §1-§5 delegation core) and `brainstorm/SKILL.md` (`herdr-lab-brainstorm`, bidirectional critique rounds) each carry their own frontmatter, trigger set, and version (0.24.0, matching across master + sub-skills). Brainstorm's §1-§5 references were rewritten as "delegation §N" to resolve across the file split; its section header lost the redundant §6. `docs-corpus/` and `bin/` are shared once at the root and reached via relative symlinks inside each sub-skill directory, so paths resolve identically whether a sub-skill is loaded via the router or symlinked standalone (`ln -sf .../herdr-lab/delegation ~/.pi/agent/skills/herdr-lab-delegation`). No workflow text was changed — pure restructure.

### v0.23.0 (2026-10-14)

**Stripped tutorial (§6 old), quiz (§7), companion (§9), and deck-led course (§10) modes; brainstorming renumbered §8 → §6.** Usage showed delegation (§1–§5) and multi-agent brainstorming as the only heavily used modes; the four teaching/companion modes were removed and brainstorming is now §6. Frontmatter description and triggers trimmed to delegation + brainstorming + sudo + quota; the `html-template-pack` optional dependency is gone; the course/quiz machinery (`course.schema.v1.json`, `quiz.schema.v1.json`, `steps.schema.v1.json`, `bin/quiz-import-pdf.py`, `bin/course-vet.py`, `bin/course-deck.py`) was deleted. §1–§5 delegation/core workflow and the batch ledger are unchanged. Historical changelog entries below describe the removed modes as they shipped at the time.

### v0.22.0 (2026-10-01)

**New §10 deck-led course mode.** Lesson content moves out of agent chat into an HTML slide deck (`lessons/<slug>/deck.html`, built once from [html-template-pack](https://github.com/cheahhl814/html-template-pack)'s slide template, referenced by a `deck:` frontmatter key). Starting a course opens the deck in the browser (`xdg-open` / `open` / `wslview`, or `python3 -m http.server` for SSH) and a practice pane beside it. The student picks a drive: **companion** (self-paced, agent silent until "check task s2" or "help", which runs the `steps.json` evidence check) or **trainer** (§6 gates with ≤5-line pointer cards like "Slide 5 · task s2", since the deck carries the content). Practice slides are tagged `data-step`, show the goal rather than the command (except under `drill`), and keep the hint ladder in native `<details>` rungs so self-paced students can unfold hints without the agent. Concept-only lessons (no shell) work too: they use the deck plus the §7 quiz, with no pane. New `bin/course-deck.py` wraps a lesson's slide fragment in the template (drops the reference slides, sets the title, namespaces annotation storage, adds the hint style, writes the `deck:` key). `course-vet.py` now checks the deck exists, has no leftover template slides, and that each `data-step` resolves to a step (unslided steps are a warning). It also warns when a practice slide shows no `accept[]` form verbatim, because `accept[]` is exact-match: a student who copies the slide's command must pass "check task". Decks are **lecture decks for students with no prior knowledge**: taught from the full course source rather than the lesson summary, starting with why, defining every term on first use, and following explain → worked example with real output → practice for every command, ending with a recap and common mistakes (~15–25 slides). Piloted on lesson 01 of `missing-semester-2026` (25 slides) and `pixi-fundamentals` (21 slides).

### v0.21.0 (2026-09-30)

**New §9 companion mode.** The agent attaches to the user's pane (or opens one), replies with one line, and ends its turn: no gates, no polling, zero tokens while the user works. When the user asks for help, it reads the pane, finds the most recent failure or hang, quotes the error line, investigates read-only in its own shell, and gives a fix for the user to run. It types into the user's pane only when asked (with confirmation for destructive commands), redacts secrets, and on detach closes only panes it created.

### v0.20.1 (2026-09-30)

**Card placement now depends on the host.** v0.19.0 put every lesson card inside the ask-user dialog, but Claude Code (and OpenCode / RPC hosts) trim long `question`/`preview` text, so instructions were cut off. Pi still gets the card inside the dialog, since its dialog scrolls and never trims. On other hosts the card goes in chat right before a compact dialog (a one-line question, no lesson preview), so the dialog covers as little chat as possible.

### v0.20.0 (2026-09-30)

**Pedagogy stances for §6/§7.** The default is now `constructivist`: steps give a goal instead of a command, ask the student to predict before running and to interpret after, use a 4-rung hint ladder (the full command is the last rung), and add a Socratic re-ask plus a confidence rating and a one-line "why" on quiz items. `heutagogy` lets the student set the goal and route, choose the quiz objectives, and ends with a reflection. `heuristagogy` (Dr. Victor L. Berardi's framework: heuristics + heutagogy + AI/LLMs, aimed at "good enough" rather than perfect) teaches problem-solving heuristics, treats the AI as a partner whose answers the student must check against the pane, uses a stopping criterion the student sets, and leaves the student a `heuristics.md` toolkit. `drill` keeps the old command-first behaviour when asked for. The gate mechanics, the evidence check, and the retry cap are unchanged. An optional `pedagogy:` key in `course.yaml` sets a course default.

### v0.19.0 (2026-09-30)

**Dashboard-first rendering for §6 tutorial and §7 quiz.** With the side pane open, the ask-user dialog covered half the chat pane and hid the lesson text printed above it. Lesson cards (previous-step explanation or diagnosis, next instruction, command, what to look for) and quiz feedback now go *inside* the push-UI call: the instruction goes in `question`, and the card is a markdown `preview` repeated on every option, folded into `question` when the host or `multiSelect` has no preview. Chat output before a gate is capped at one line. Also corrected the host table: Claude Code's `AskUserQuestion` does render `preview`.

### v0.18.1 (2026-09-29)

**`quiz-import-pdf.py` now scaffolds hlab-course.v1 natively.** Default layout became `lessons/<slug>/` with full frontmatter (`id`/`module`/`title`/`objectives`), a `steps.json` gate skeleton, and `course.yaml` create-or-extend via `--course-name`/`--course-title`/`--module` (rebuilding a repo lesson only appends its slug — multi-lecture imports converge on one manifest). `--legacy-layout` opts out. `course-vet.py` gained the skeleton guard: a lesson whose frontmatter `status:` starts with `skeleton` FAILS vet with a fill-first error, so freshly scaffolded courses cannot pass as teachable by accident; frontmatter YAML parse errors now report verbatim instead of masquerading as "no frontmatter". Fixes: unquoted colon in scaffold status line broke YAML parsing.

### v0.18.0 (2026-09-29)

**Standardized tutorial/quiz course format (hlab-course.v1) + `bin/course-vet.py`.** Goal: consistent §6/§7 performance across hosts, sessions, and models by moving the three judgment-heavy checks onto written data.

- **`course.schema.v1.json`** — schema for the parsed `course.yaml` manifest: `schema: herdr-lab/course.v1`, `name`, `shell` (fish-aware snippet flagging), optional `scratch_setup`, `passing_score` (default 0.8), ordered `modules[].{id,title,lessons[]}`. Kills layout drift between courses (the `week-N-*` vs `lessons/<slug>` split).
- **Lesson frontmatter** — `id` (== dir slug), `module`, `title`, `objectives[]`, plus optional `difficulty`, `est_minutes`, `prerequisites[]`, `quiz`. Replaces prose metadata like "Phase 1 · est. 2–3 h".
- **`steps.schema.v1.json` + optional `steps.json`** — machine-readable §6 step gates: `instruction` (the §6 chat string), `accept[]` (command + genuine variants — the §6 step-(b) "valid variant" check as data), `output_fragment` / `silent: true` (deterministic non-empty proof / buffer-growth check), optional `recorded: <rehearsal transcript>`. The §6 hidden-tab rehearsal stays agent-driven (vet grades the evidence, never runs commands).
- **`quiz.schema.v1.json` v1 extensions** (additive, back-compatible): `items[].objectives[]` (slug tags → vet coverage + §7 closing summary names objectives), `items[].points` (weighted scoring vs `passing_score`), `items[].accepted_synonyms[]` on `short` items (fixed free-text adjudication set instead of per-run judgment).
- **`bin/course-vet.py`** — the vet-first enforcement point (PyYAML required, jsonschema optional with structural fallback): manifest + frontmatter + steps + quiz validation, orphan-lesson detection, and the 2026-09-25 option-position anti-pattern audited across consecutive optioned items. Read-only by design.
- SKILL.md §6 gains the vet-first rule + format contract; §6 step (b) and §7 steps e/summary now consume the new fields. algal-wgs retrofitted as the reference implementation.

### v0.17.0 (2026-09-29)

**Renamed: `herdr-skill+` → `herdr-lab`.** The `+` in the skill/folder name was incompatible with some coding agents (treated as a regex quantifier or rejected by strict `[a-z0-9-]` name parsers). Renamed the skill, folder, symlinks, GitHub repo (`herdr-skill-plus` → `herdr-lab`), schema namespace (`herdr-skill+/quiz.v1` → `herdr-lab/quiz.v1`), and pane metadata tokens (`--source herdr-lab`). Old GitHub URLs keep working via GitHub's automatic redirect. No behavior changes — name only.
### v0.16.0 (2026-09-24)

**Three operational rules adopted from community practice** (research into other herdr orchestration skills and parallel-agent workflows):

- **§2 verification economics.** Re-checking is for changed inputs, not ceremony: reuse a check's result when its inputs are unchanged (a handoff, re-read, or re-prompt does not invalidate evidence or require a second full suite); rerun only checks whose inputs changed, results went stale relative to later edits, or that contradict other evidence. Both failure modes named: redundant re-runs burn time budget; stale green results hide regressions.
- **§1 step 4 — staged dispatch for expensive or hard-to-verify batches.** When batch outputs are costly or slow to verify (image/doc generation, long migrations, no cheap pass/fail marker), send 1 first, verify it per §2 against a representative case, then dispatch the remainder — a systemic defect caught after dispatch is N× the damage.
- **§4.5 — unattended-yolo rule.** Explicitly unattended work (user-requested fire-and-forget, or long unwatched batches) launches with the harness's full-auto-approval flag from the §4.5 table instead of the intermediate default, because a blocked worker nobody is watching is a dead worker. Scoped: explicit user intent only (never chosen for convenience), task-owned paths only, one chat line disclosing the flag; secrets/credentials/outside-owned-paths → §5, never yolo; interactive sessions keep the intermediate default.

### v0.15.0 (2026-09-24)

**New §8 — multi-agent brainstorming mode (bidirectional).** Until now, "brainstorm with another agent" meant one-shot opinion collection (prompt → read → relay). §8 turns it into a real critique exchange, designed via online research (arXiv 2502.19130 *Voting or Consensus?*, Du et al. 2305.14325, arXiv 2502.19559 problem drift, kiloloop/brainstorm protocol) and a live two-round debate with a delegated Claude Code seat — which conceded 4 orchestrator critiques, revising the design mid-flight (the section was dogfooded before it existed):

- **Round structure** R0 independent draft (orchestrator writes its own BEFORE reading any seat — it is a participant; prevents anchoring) → R1 anonymized cross-critique (positions shuffled/unattributed, copied verbatim from seat-written fields, no tallies) → R2 decision round only if real disagreement remains. Hard cap 2 interaction rounds — add seats, not rounds (forced extra rounds reduce accuracy; groupthink).
- **Sycophancy countermeasures**: herdr's seat isolation IS the "no direct communication" channel the research recommends; `CHANGED: yes` must cite a named argument, and the orchestrator greps the saved relay file to verify it (fabricated = discounted); `RELAY FIDELITY` self-check per seat; the orchestrator never picks/paraphrases which arguments to relay (relay-author-bias fix from round 2).
- **Decision protocols by sub-mode**: divergent → Borda rank of pooled ideas (dissent = novelty); convergent/reasoning → plurality vote with ≥3 seats (2-seat ties go to the user; approval voting forbidden — 59% no-decision); convergent/factual → orchestrator verifies each EVIDENCE line; synthesis → merge with a Dissent section. The orchestrator never votes at any seat count.
- **Round barrier + blocked seats**: one §3 recovery attempt + 5-min window, then `excluded-r<N>` in the ledger (R0 position kept in Dissent, labelled "not critiqued", no vote); <2 active seats → ask the user.
- **Wiring**: seats are T3 read-only (§4.5); §4.6 ask-user gate extended (≥3 seats, any T2 seat, round past cap, hard-cap harness); one §1.6 ledger row per seat with a new `round` field; per-round artifacts `<ledger-dir>/<batch>/r<N>-<seat>.md` make a brainstorm resumable after compaction.

### v0.14.0 (2026-09-24)

**Batch execution, merge-back, and resumability** (from a Claude Code feature brainstorm; all flags verified against `docs-corpus/herdr/online-docs-0.8.2/`):

- **§1 step 4 — parallel batch dispatch.** With 2+ agents, a batch is only parallel if all prompts are sent before any wait begins: prompt each agent with `until: ["working"]` (returns on acceptance), then `herdr_agent wait` on every agent, servicing `blocked` first. Explicitly not fire-and-forget — every agent is still waited on and verified per §2.
- **§1 isolation note — native herdr worktrees.** `herdr worktree create --cwd <repo> --branch <task>-<agent> --label <agent> --no-focus` replaces raw `git worktree add` (workspaces grouped under the parent repo, `worktree.created` events, right cwd inherited for free); `herdr worktree remove --workspace <id>` for cleanup (never deletes the branch, `--force` is ask-first). Raw git kept as fallback.
- **New §1.5 worktree merge-back.** Gate on §2 verification → per-worktree diff+tests → merge smallest-diff-first → conflicts sent back to the owning agent (never resolved silently; escalate after 2 failed rounds) → cleanup that never deletes a branch without asking.
- **New §1.6 batch ledger + `bin/herdr-batch.py`.** Interruption-survivable JSON ledger (one row per agent: task, tier, harness, tab/pane IDs, worktree, session_id, convo_cursor, state, verified). Resume after herdr restart or context compaction by matching `herdr_agent list` rows on the `<task-slug>-<harness>` agent naming; lost agents re-dispatch only with user approval. Stdlib-only; `new` / `set` / `show --md` / `todo` subcommands.
- **§1 batch labeling.** Tabs renamed to the task slug (`herdr tab rename`), agents named `<task-slug>-<harness>` (doubles as the ledger join key), optional sidebar tokens via `herdr pane report-metadata`.
- **§6 expected-output precomputation.** Optional hidden-tab rehearsal on a throwaway copy of the scratch dir so lesson gates compare the student's output against *real* recorded output (success and error variants). Deterministic exercises only; the student still types every command.

Also reconciles README version drift again (README still showed v0.12.0 while SKILL.md was at v0.13.1 — the v0.13.x tab-first topology rule: 1 secondary agent → pane_split, 2+ → one new tab per agent, because 2+ splits squeeze panes to ~1/4 width).

### v0.12.0 (2026-09-19)

**§6 step-gate loop hardening** (from an external Claude Code review of SKILL.md):

- **Output-vs-step verification.** On `I did it`, the pane read is now checked against the step before explaining: the instructed command (or a valid variant) must appear as executed, and a command that should produce output must not be empty. Mismatches route to the error branch instead of being confidently narrated as correct. New anti-pattern: narrating unverified output.
- **Hardened `wait_output` fall-back.** The old output-anchored regex could not distinguish a completed silent command (`cd`, `export`, `set`) from a stale prompt. The fall-back now requires buffer growth past a pre-instruction line-count snapshot **plus** a trailing prompt match; residual limit (long-running silent commands) documented with two workarounds (wait on an output fragment, or an explicit `echo step-N-done` marker).
- **Tab-back cue.** With `focus: true` the student is in the side pane and may not think to return; the first instruction now must include one sentence on how to get back to the chat gate, repeated if the gate sits unanswered.
- **Retry cap.** After 3 consecutive `Something went wrong` answers on the same step, the identical gate is no longer re-issued; the loop offers skip / show-expected-result / keep-trying through the gate, and ends honestly if the student prefers. Never forced.

Also reconciles README version drift (README still showed v0.11.1 while SKILL.md was already v0.11.2 — the concurrent-write isolation decision rule shipped in v0.11.2).

### v0.11.2 (2026-09-16)

**Concurrent-write isolation decision rule in delegation step 1.** Added the decide-BEFORE-splitting rule: N writers > 1 → per-agent `git worktree add` with the worktree path as the pane's cwd; worktrees NOT needed for advisory-only agents, disjoint-directory, or serial work. Sharing one tree fails silently (index.lock races, contaminated test runs); worktree overhead fails loudly.

### v0.11.1 (2026-09-15)

**`quiz.schema.v1.json` schema fix.** Lowered `options.minItems` from 2 to 1. The schema's prose already said `short` and `task` items are "optional / forbidden" for `options` (they rely on the host's `Type something.` row at runtime), but the `minItems: 2` constraint made that impossible to express in practice — surfaced during the v0.11.0 cross-host test (item 4 of `/tmp/quiz-test/quiz-herdr-basics.json` is a `short` with no options). Same `quiz.v1` contract, just no longer self-contradictory.

### v0.11.0 (2026-09-15)

**§6 / §7 push-UI question tool is now host-aware.** Replaced every prose reference to `ask_user_question` (the Pi-rpiv-specific tool name) with the generic phrase "the host's push-UI question tool" and added a *Host equivalents* table at the top of §6 with the 5 host variants (Pi: `ask_user_question`; Claude Code: `AskUserQuestion` built-in; OpenCode: `task` permission policy `question`; RPC/ACP: native dialogs; non-interactive: tool removed). The *workflow contract* — one blocking tool call, zero LLM tokens while the student answers, two-option gate on §6 lesson steps, one tool call per §7 quiz item — is identical across hosts. Host-specific features (preview side-by-side, `Submit` review tab, per-question notes) degrade silently when not available. This makes §6 / §7 readable on Claude Code and OpenCode without breaking Pi behavior.

### v0.10.0 (2026-09-15)

**`bin/quiz-import-pdf.py --llm-stdin` LLM-mediated fallback.** User flagged the v0.9.0 importer as too rigid. New stdin mode writes source text to `<lesson>/source.txt`, scaffolds the lesson Markdown + quiz JSON, emits a `FILL_THIS.md` directive for the agent's next turn. CLI stays deterministic (no API key, no model dependency). Schema's `source.type` enum gains `"stdin"`. See `obs-2026-09-15-herdr-skill-plus-v0-10-0-llm-stdin-fallback`.

### v0.9.0 (2026-09-15)

**Markdown is the spine, JSON only at the lesson→quiz boundary.** User correction: course content was invented-as-JSON when the precedent `course-materials/bacterial-genome-pipeline/` already uses plain Markdown. Rewrote importer to emit `<lesson>/{README,exercises}.md` and `<lesson>/quiz-<id>.json`. Removed the buggy multi-lesson splitter. See `obs-2026-09-15-herdr-skill-plus-v0-9-0-markdown-spine-json-quiz-boundary`.

### v0.8.0 (2026-09-15)

**`quiz.schema.v1.json` + importer.** JSON Schema 2020-12 interchange for §7 quiz items (`mcq` / `multi` / `preview` / `short` / `task`); importer stub emits skeleton items the agent fills (never auto-grades). See `obs-2026-09-15-herdr-skill-plus-v0-8-0-quiz-schema-and-importer`.

### v0.7.0 (2026-09-15)

**§7 Quiz mode.** New section, same `ask_user_question` gate primitive as §6, different per-item loop. One `ask_user_question` per item (never batched, so the `Submit` review tab doesn't swallow per-item coaching). See `obs-2026-09-15-herdr-skill-plus-v0-7-0-quiz-mode-design`.

### v0.6.0 (2026-09-15)

**§6 tutorial mode rewrite.** Replaced the `bash sleep` + `herdr_pane read` polling loop (per-iteration LLM-token noise) with one blocking `ask_user_question` per lesson. Live-tested end-to-end with the user (4 lessons completed: `pwd`, `mkdir`+`cd`, `echo` + `> / >>`, `ls -la`). See `obs-2026-09-15-herdr-skill-plus-v0-6-0-tutorial-mode-live-test` and the gate-design note `obs-2026-09-15-herdr-skill-plus-v0-6-0-tutorial-mode-uses-ask-user-question-gate`.

### v0.5.0 → v0.4.x

Earlier versions (model discovery + provider preflight in §4.6, sudo pattern in §5, cross-agent delegation tests). See git log.

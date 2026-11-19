# claude — harness card

Written by the herdr-lab induction sub-skill. `TODO` means not yet established.

| Field | Value |
|:------|:------|
| Kind / executable | `claude` / `claude` |
| Version captured | 2.1.328 (Claude Code) (2026-11-19) |
| herdr integration | current v9 |
| Live test | `pass` (2026-11-19, model `Sonnet 5.5`, Claude Pro account) |
| List models | no CLI list flag — in-TUI `/model`. Aliases from the docs: `default`, `best`, `fable`, `sonnet`, `opus`, `haiku`, `sonnet[1m]`, `opus[1m]`, `opusplan` |
| Model flag | `--model <alias\|full name>`; also `--effort <low\|medium\|high\|xhigh\|max>` and `--fallback-model <comma-separated>` |
| Permission: intermediate | `--permission-mode acceptEdits` |
| Permission: full auto | `--permission-mode bypassPermissions` (same as `--dangerously-skip-permissions`) |
| Permission: read-only | `--permission-mode plan`; `--restricted` additionally removes Bash/PowerShell/WebFetch and refuses `bypassPermissions` |
| Quota surface | in-TUI `/usage` (aliases `/cost`, `/stats`), `/status` (version, model, account, connectivity) |
| Login check | `claude auth status` (read-only JSON, no prompt) |
| Transcript reader (herdr-convo) | supported for claude (delegation §2, verified 2026-09-12) — but **not on the desktop edition**: read the seat with `hc read` instead |
| Online docs source | `code.claude.com/docs/en/<page>.md`; last ingested 2026-11-19 (cli-reference, model-config, permission-modes, permissions, settings, costs, commands) |

## Live-test notes

- Desktop edition (Herdr app), not the old TUI: one seat via `hc run --bg --name induct-claude --cwd <empty scratch dir> claude --permission-mode acceptEdits "<prompt>"`, made visible with `hc label t89 herdr.space=<space-id>`.
- The exact token `INDUCTION-OK-581199` came back verbatim; `hc wait t89` reported `status: done`, `ended: true`. No permission prompt appeared (the prompt used no tools). Seat was closed with `hc kill` + `hc rm`; `hc ls` shows it gone.
- Seat banner reported `Claude Code v2.1.328 · Sonnet 5.5 · Claude Pro`.
- **Quota warning seen on screen: "You've used 80% of your weekly limit · resets 5pm (Asia/Kuala_Lumpur)"** — the Pro weekly allowance was nearly spent on 2026-11-19. Any unattended claude fleet work is at risk of hitting the limit.
- The `claude-mem` plugin injected a startup banner ("30 Day Free Trial", missing plugin dependencies) — noise in every seat, not an error in the harness.

## Flag changes since the 2026-09-02 capture

- No flag was removed — every flag named in delegation §4 / §4.5 is still present (`--permission-mode` with choices `acceptEdits, auto, bypassPermissions, manual, dontAsk, plan`, `--dangerously-skip-permissions`).
- Added: `--desktop` (open in the Claude Desktop app), `--permission-prompts host|none`, `--permission-prompt-tool` (both `--print`-side).
- `--permission-mode` gained the `auto` choice earlier (already in the curated table); `auto` routes actions to a classifier instead of asking.
- `docs-corpus/harnesses/permission-modes.md` still describes the capture set as of 2026-09-02 — the claude row is still correct, but the header date is now stale.

## Open questions

- herdr-convo could not be exercised on the desktop edition (no pane id; `hc` seats have no herdr plugin layer). Its claude support is still documented from the 2026-09-12 CLI-edition verification — unverified for this edition.
- `--permission-mode auto` was not exercised (it needs the classifier path and a plan-time classifier); docs say it is the built-in starting mode on Pro/Max/Team.
- Whether the `claude-mem` plugin banner slows or pollutes delegated seats enough to warrant `--safe-mode` (the installed `claude-lean` template already uses `--safe-mode`).
- Weekly-limit headroom: 80% used on 2026-11-19 with reset at 17:00 local; no non-interactive quota command exists, only the in-TUI `/usage`.

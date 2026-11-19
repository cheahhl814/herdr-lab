# codex — harness card

Written by the herdr-lab induction sub-skill. `TODO` means not yet established.

| Field | Value |
|:------|:------|
| Kind / executable | `codex` / `codex` |
| Version captured | codex-cli 0.154.0 (2026-11-19) |
| herdr integration | current v8 (`~/.codex/herdr-agent-state.sh`, SessionStart hook only — see Live-test notes) |
| Live test | `pass-flaky-state` (2026-11-19, model `minimax-m3:cloud`, provider `ollama-launch`) |
| List models | no CLI list command — in-TUI `/model [model] [--reasoning=<level>] [--speed=<tier>]`. This machine's catalog is `~/.codex/model.json` (`model_catalog_json` in config.toml) |
| Model flag | `-m, --model <MODEL>`; reasoning effort has no CLI flag — set `-c model_reasoning_effort="high"` or use `/model --reasoning=<level>`; `-p, --profile` layers a config profile |
| Permission: intermediate | `-s workspace-write -a never`; `--approve-for-me` routes approvals through automatic review under the workspace-write sandbox |
| Permission: full auto | `--dangerously-bypass-approvals-and-sandbox` |
| Permission: read-only | `-s read-only -a never` (fail closed); `approval_policy = "untrusted"` was retired and can stop the client from starting |
| Quota surface | in-TUI `/usage` (`/usage daily\|weekly\|cumulative`) and `/status` (session config, model, approval policy, writable roots, token usage) |
| Login check | `codex login status` → **"Not logged in"** on this machine — expected, it uses a custom provider (`model_provider = "ollama-launch"`, `base_url = http://127.0.0.1:11434/v1/`, `wire_api = "responses"`), so no OpenAI login is needed for a seat to answer |
| Transcript reader (herdr-convo) | supported for codex (delegation §2, verified 2026-09-12 on the CLI edition) — **not available on the desktop edition**; read with `hc read` |
| Online docs source | `developers.openai.com/codex/*.md` + `learn.chatgpt.com/docs/agent-approvals-security.md`; fetched 2026-11-19 (cli-features, approvals-and-security, config-basic, config-reference, models, auth, cli-slash-commands) |

## Live-test notes

- Desktop edition (Herdr app): `hc run --bg --name induct-codex --cwd <empty scratch dir> codex -s read-only -a never "<prompt>"`, then `hc label` to make it visible.
- **Startup trust dialog**: codex asked "Do you trust the contents of this directory?" and swallowed the launch prompt. Answered with `hc keys t8b enter` (option 1 "Yes, continue" was already selected), then re-sent the prompt with `hc send`. The reply was correct both times.
- **Token read back**: `• INDUCTION-OK-596601` — exact match.
- **herdr/hc never saw the seat settle** → `pass-flaky-state`. `hc get t8b` showed `status: null`, `reported: false`, `state: live`, `turn: 0` after the reply; `hc wait t8b` returned no JSON at all (twice, ~2.5 min apart), while the claude seat in the same run returned `status: done`.
  - Likely cause: the codex lifecycle hook is `SessionStart`-only and exits unless `HERDR_ENV=1` **and** `HERDR_SOCKET_PATH` **and** `HERDR_PANE_ID` are set — the old CLI's environment, absent on the desktop edition. hc instead expects OSC 7501 status reports from the program, which codex 0.154.0 did not send.
  - The seat was still usable: the reply was correct, so treat codex on the desktop edition as "works, but state detection is blind" until the hook is adapted.
- Codex banner reported `⚠ 3 startup issues` (skill descriptions shortened to fit the skills context budget) — noise, not a failure.
- Seat closed with `hc kill` + `hc rm`; `hc ls` confirms it is gone.

## Flag changes since the 2026-09-02 capture

- **Added**: `--worktree` (run the session in a new managed git worktree).
- **Removed value**: `-a, --ask-for-approval` no longer accepts `untrusted` — only `on-request` and `never`. The vendor docs call `untrusted` retired and warn it "can prevent either client from starting". `docs-corpus/harnesses/permission-modes.md` still lists `untrusted` in the codex row — stale.
- **`--no-daemon` is gone and now fatal.** It appears in `desktop/SKILL.md` ("Codex must run with `--no-daemon`, including in templates, or its commands escape hc") and in both `desktop/templates/codex-lean.md` and `codex-heavy.md`, but it is in neither capture. codex 0.154.0 rejects it: `error: unexpected argument '--no-daemon' found / tip: a similar argument exists: '--no-alt-screen'`. A seat launched from those templates would not start. Only `codex remote-control --no-daemon` still exists (that subcommand's own flag).
- Unchanged and confirmed: `-s read-only|workspace-write|danger-full-access`, `--dangerously-bypass-approvals-and-sandbox`, `--dangerously-bypass-hook-trust`, `--approve-for-me`, `-m/--model`, `--oss`, `--local-provider`, `--search`, `--no-alt-screen`, `-C/--cd`, `--add-dir`, `-c/--config`, `--enable/--disable`, `-p/--profile`, `--remote`, `--strict-config`.

## Open questions

- What replaces `--no-daemon` for keeping codex's commands inside hc on 0.154.0 — the app-server (`codex app-server`, `codex agents`) is the only daemon-shaped surface left in `--help`; untested.
- Whether codex can be made to report lifecycle state to hc (OSC 7501 support, or extending `~/.codex/herdr-agent-state.sh` beyond SessionStart). Until then, `hc wait` is unusable for codex seats and status must be read from the screen.
- Whether the launch prompt can be pre-empted: `~/.codex/config.toml` has `[projects."/tmp"] trust_level = "trusted"`, yet a fresh subdirectory still triggered the trust dialog (trust appears to be per exact project path).
- The "3 startup issues" warning was not inspected (`ctrl + t`).

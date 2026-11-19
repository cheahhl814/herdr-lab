# agy — harness card

Written by the herdr-lab induction sub-skill. `TODO` means not yet established.

| Field | Value |
|:------|:------|
| Kind / executable | `agy` / `agy` |
| Version captured | agy 1.5.8 (2026-11-19) |
| herdr integration | not installed |
| Live test | `pass` (2026-11-19, model `gemini-4-argon` via agy) |
| List models | `agy models` |
| Model flag | `--model <model>` |
| Permission: intermediate | `--mode auto` (approves file edits and safe commands, prompts for irreversible actions) |
| Permission: full auto | `--dangerously-skip-permissions` (bypasses most native prompts) |
| Permission: read-only | TODO (use `--sandbox` with restrictive `deny` rules in `settings.json`) |
| Quota surface | In-TUI status bar (via `agy-powerline` extension or internal buckets) |
| Login check | `agy auth check` (derived from `pi` pattern, verifying via `agy models`) |
| Transcript reader (herdr-convo) | supported via `agy export` (TUI command) |
| Online docs source | `antigravity.google/docs/` (Overview, CLI, Features, Agent) |

## Open questions

- Is there a simple `--read-only` flag for CLI sessions?
- How to check specific quota percentages non-interactively?

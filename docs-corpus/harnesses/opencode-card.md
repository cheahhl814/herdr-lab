# opencode — harness card

Written by the herdr-lab induction sub-skill. `TODO` means not yet established.

| Field | Value |
|:------|:------|
| Kind / executable | `opencode` / `opencode` |
| Version captured | opencode 1.19.3 (2026-11-19) |
| herdr integration | not installed |
| Live test | `pass-flaky-state` (2026-11-19, model `anthropic/claude-sonnet-5-5` via OpenCode) |
| List models | `opencode models [provider]` |
| Model flag | `-m, --model provider/model`; variant can be set via `--variant <level>` (e.g. high, max, minimal) |
| Permission: intermediate | TODO (no CLI flag found; uses `opencode.jsonc` for fine-grained rules) |
| Permission: full auto | `--auto` (auto-approves permissions not explicitly denied) |
| Permission: read-only | TODO (agents can be defined as read-only in Markdown, but no session-level CLI flag found) |
| Quota surface | `opencode stats` (token usage and cost) |
| Login check | `opencode providers` (manage credentials) |
| Transcript reader (herdr-convo) | supported via `opencode export [sessionID]` (JSON export) |
| Online docs source | `opencode.ai/docs/` (Intro, Agents, CLI, Config, Permissions, Models, Providers) |

## Open questions

- How to launch a session in "read-only" mode from the CLI without defining a custom agent?
- Is there an intermediate approval flag (like "ask for everything except Git") that can be passed at launch?

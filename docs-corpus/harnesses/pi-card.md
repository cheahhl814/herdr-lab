# pi — harness card

Written by the herdr-lab induction sub-skill. `TODO` means not yet established.

| Field | Value |
|:------|:------|
| Kind / executable | `pi` / `pi` |
| Version captured | pi 1.5.2 (2026-11-19) |
| herdr integration | current v8 |
| Live test | `pass` (2026-11-19, model `minimax-m3.1-flash` via ollama-cloud) |
| List models | `pi --list-models [search]` |
| Model flag | `--model <pattern>` (supports `provider/id` and `:thinking`); reasoning via `--thinking <level>` (off, minimal, low, medium, high, xhigh, max) |
| Permission: intermediate | TODO (no specific "ask" flag; achieve via restricted tools `--tools read,grep,find,ls`) |
| Permission: full auto | Default (pi does not ask for approval before tool calls) |
| Permission: read-only | `--tools read,grep,find,ls` (restricted to read-only tools) |
| Quota surface | In-TUI footer (for supported providers) or via `pi-sub-quota` extension |
| Login check | `pi auth check` |
| Transcript reader (herdr-convo) | `--export <file>` (outputs HTML) |
| Online docs source | `pi.dev` (Intro, Configuration, How Pi Works, Models) |

## Open questions

- Is there a way to enforce a "confirm before bash" mode via CLI flags without manually restricting the tool list?
- How to check quota non-interactively (outside of TUI footer)?

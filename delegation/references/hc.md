# `hc` and `herdr-app` reference

Read before the first launch of a session. Section numbers refer to `SKILL.md`.

Herdr desktop is **two programs**:

| Program           | Job                                                             | Manual (live)                             | Offline copy                                                         |
| ----------------- | --------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| `hc` (herdr-core) | runs terminals and agents, keeps them alive, messages and waits | `hc --skill`, `hc <cmd> --help`           | `../docs-corpus/herdr-desktop/hc-skill.md`, `help-hc.md`                |
| `herdr-app`       | the window: spaces, tabs, panes, layouts, mods                  | `herdr-app --skill`, `herdr-app commands` | `herdr-app-skill.md`, `herdr-app-commands.md`, `installed-AGENTS.md` |

## Command map

| Intent         | Command |
| -------------- | ------- |
| New seat       | `hc run --bg --name <slug> [--cwd D] <harness> <approval-flag> "<task>"`; **hidden by default** (other placements: "Seat placement" below) |
| Send prompt    | first task inside `run`; later `hc send <t> "text"` |
| Wait           | `hc wait <t>`, `hc wait <t> --output X`, `hc wait --children all\|any` — never sleep or poll |
| Read result    | `hc read <t> --lines N`; ask for long answers in a file + `hc send $HC_TERMINAL_ID <path>` |
| Interrupt      | `hc interrupt <t>` (stops the turn, not the process) |
| Press keys     | `hc keys <t> down enter` |
| List           | `hc ls` (all live work, including the user's) and `herdr-app ls` (window tree) |
| Close          | `hc kill <t>; hc rm <t>` (your own children only) |
| Worktree       | `git worktree add` + `hc run --cwd <wt>`; the shipped `worktree` mod does it from the window |
| Remote         | `hc run --on <machine>`, `hc exec --on`, `hc file read\|write\|edit --on` |
| Labels         | `hc label <t> k=v` |
| Quota meters   | no shipped mod; see `desktop-mods/SKILL.md` |

## Launch details (§1 step 3)

- For **template** launches, check `first_message.sent` in the reply (a plain `hc run --bg <agent> "<task>"` has no `first_message`: the text is the agent's own start argument, and the seat's `hc get` shows `status` instead). If false, the task was **not** delivered: `hc get <t>`, `hc read <t>`, clear any dialog, then send. Do not blindly resend.
- Never `-p` / `--print` / `exec` / piped modes (absolute ban, `SKILL.md` §1). Codex runs natively in hc; add `--no-daemon` only together with `--disable` feature flags, as `codex-lean` does (codex 0.173.0 accepts it; 0.154.0 rejected it). Codex approval flags come with it: `-s workspace-write -a never` (intermediate) or `--dangerously-bypass-approvals-and-sandbox` (yolo).
- **First message:** a trailing argument is not the task on every harness: `opencode` reads it as a folder (use `--prompt "<task>"`), and `agy` takes `-i "<task>"`.
- **PATH:** a seat may not inherit yours (`opencode` in `~/.opencode/bin` exits 127). For a local direct launch, prefix the harness with `env PATH="$PATH"`.
- **Read the screen once after launch** (`hc read <t>`): a missing or non-`blocked` status does not prove there is no dialog (Codex's folder-trust dialog was not reported; `opencode mini` reported no status).
- For **template** launches, the approval flag belongs in the template's `command` frontmatter (it also holds the model), not on the `hc run` line — flags after a template name are the task.
- Do not let children start more agents unless you assigned that.

## Seat placement — hidden by default

**Standing preference: delegated seats stay hidden**, which works better when the person already has several agents running. A hidden seat is a sub-agent: it sits under its parent's tab without a pane, the `agents` mod lists it, and the person can open it as a floating peek (Ctrl-click, Cmd-click on macOS, a live terminal address). Give every address and name in your summary.

| Situation                                              | Placement            | How                                                                                                                          |
| ------------------------------------------------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Default, including batches                             | Hidden               | plain `hc run --bg`; no `herdr.*` labels                                                                                     |
| The person wants a quick look                          | Floating peek        | `herdr-app do terminal.peek --terminal <t>`                                                                                  |
| The person wants to watch or steer one seat beside you | Split pane           | `herdr-app do terminal.keep --terminal <t> --place right` (or `down`)                                                        |
| The person wants to follow a seat in full width        | New tab              | `terminal.keep --place tab`, or `hc label <t> herdr.space=<space-id>` (add `herdr.tab=<tab-id>` to place it in an existing tab) |
| The person has to type into the seat (password, 2FA)   | Tab or split         | as above                                                                                                                     |
| Done looking, seat still working                       | Back to hidden       | `herdr-app do terminal.park --terminal <t>`                                                                                  |

- **A hidden seat cannot ask for attention on screen.** Launch it with an approval flag (§1 step 3), and when one reports `blocked`, tell the person at once with its name and address.
- A hidden seat ends when its parent's program ends, unless launched with `--outlive-parent`.
- Giving a seat a pane also enables core keep (a lost program is replaced with a shell); `terminal.park` disables it.
- `terminal.keep` takes no target pane, so check where focus is (`herdr-app ls`) before splitting. Name new tabs explicitly.
- `herdr-app do tab.new --name <slug> --argv '["<agent>"]' --task "<scope>"` launches straight into a tab; use it only when a tab was asked for. It gives no first-message stream or completion signal, so pair it with `hc ls`; watch for the exit-127 bashrc bug ([recovery.md](recovery.md)).
- `peek`, `keep` and `park` are taken from the `herdr-app` 0.1.18 command list and installed guide, not yet live-tested here.

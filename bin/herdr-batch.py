#!/usr/bin/env python3
"""herdr-batch.py — interruption-survivable batch ledger for herdr-lab §1.6.

One JSON file per delegation batch. One row per delegated agent. The ledger,
not the calling agent's context, is the source of truth once a batch outgrows
a single turn (context compaction, detach).

Standard library only (json, argparse, pathlib, datetime). Python >= 3.8.

Row fields:
  agent_name    join key — must match the hc seat name (§1 step 3)
  task          one-line task description
  tier          §4.6 task tier: T0 | T1 | T2 | T3
  harness       agent kind (claude, codex, opencode, pi, ...)
  model         the model actually selected for this seat (§4.7 per-seat
                assignment) — provider-qualified when it matters
                (e.g. "claude:opus", "ollama:qwen3-coder:30b")
  terminal      hc terminal address (t7, or machine/t7)
  worktree      worktree path if §1 isolation applied one
  session_id    harness session ID, if saved
  state         pending | working | blocked | done | idle | lost | merged
  verified      §2 output check passed (bool)
  role          what the seat is for, free text (optional; shown under the seat in the
                plan pane). Suggested: builder, reviewer, goldfish, scout (delegation);
                worker, merger (parallel); breadth, juror, goldfish (brainstorm)
  after         comma list of agent_names this row waits for (optional;
                drives the flow diagram of the `plan` pane)
  round         brainstorming sub-skill: last completed round (r0/r1/r2/synthesis);
                setting it also appends to the row's `rounds` history, so the plan
                pane can tell a skipped round from a completed one
  pin_code      commit SHA of the code under test (optional)
  pin_pipeline  pipeline/tool identity + version, free-form
                (e.g. "nf-core/rnaseq 3.14.0") (optional)
  pin_data      sha256 of the input manifest (optional)
  The pin_* fields are optional provenance, never required for verified=true.

Seat cap (§4.7.2): `set` refuses to create a row past 5 concurrent seats
(hard cap = active rows, i.e. not merged/lost). That is the ledger-facing
form of the §4.7.6 ask-user gate: above 5 the orchestrator must have
explicitly asked; once the user approves, re-run `set` with
--user-approved and the exception is recorded in the ledger
(cap_exception_utc). Sequential waves are fine — merged/lost rows free
their seat for the next wave.

Subcommands:
  new   [--dir DIR] [--mode delegation|parallel|brainstorm|team] [--team TEAM_JSON]
                              create a ledger, print its path; the mode picks
                              the `plan` pane's diagram (default delegation)
  set   FILE --agent NAME [--field NAME=VALUE ...] [--verified BOOL]
                              [--pin-code SHA] [--pin-pipeline TEXT] [--pin-data SHA256]
                              [--user-approved]
                              create/update a row; NAME=VALUE where NAME is any
                              field except agent_name/verified. --user-approved
                              records a user-approved over-cap seat (§4.7.2/§4.7.6).
  show  FILE [--md]           print all rows (markdown table with --md)
  todo  FILE                  print rows still needing work (not verified/merged/lost)
  plan  FILE                  install the batch-plan desktop mod and open it beside
                              the focused pane (live, read-only; run once per batch)

Examples:
  python3 bin/herdr-batch.py new --dir .herdr-batch
  python3 bin/herdr-batch.py set .herdr-batch/<id>.json --agent refactor-tests \
      --field task="port test suite" --field tier=T1 --field harness=claude \
      --field terminal=t7 \
      --field worktree=../repo-wt-refactor-tests --field state=working
  python3 bin/herdr-batch.py show .herdr-batch/<id>.json --md   # relay table
"""

import argparse
import datetime
import json
import os
import pathlib
import shutil
import subprocess
import sys
import time

FIELDS = (
    "task",
    "role",
    "tier",
    "harness",
    "model",
    "terminal",
    "worktree",
    "session_id",
    "state",
    "round",
    "after",
    "pin_code",
    "pin_pipeline",
    "pin_data",
)
PINS = ("pin_code", "pin_pipeline", "pin_data")
TERMINAL_STATES = {"merged", "lost"}
MAX_SEATS = 5  # §4.7.2 hard cap — CONCURRENT seats, not lifetime batch rows


def _now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _load(path: pathlib.Path) -> dict:
    try:
        with path.open() as fh:
            data = json.load(fh)
    except FileNotFoundError:
        sys.exit(f"error: ledger not found: {path}")
    except json.JSONDecodeError as exc:
        sys.exit(f"error: corrupt ledger {path}: {exc}")
    if "rows" not in data or not isinstance(data["rows"], dict):
        sys.exit(f"error: {path} is not a herdr-batch ledger (missing 'rows')")
    return data


def _save(path: pathlib.Path, data: dict) -> None:
    data["updated"] = _now()
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")
    tmp.replace(path)  # atomic-ish write; a crash never truncates the ledger


def _team_rows(team_file: str) -> dict:
    """One idle row per seat of a saved team (delegation §6 team.json)."""
    try:
        seats = json.loads(pathlib.Path(team_file).expanduser().read_text())["seats"]
        return {s["nick"]: {"agent_name": s["nick"], "role": s.get("role", ""), "harness": s.get("harness", ""),
                            "worktree": s.get("worktree") or "", "session_id": s.get("session_id") or "",
                            "state": "idle", "verified": False} for s in seats}
    except (OSError, ValueError, KeyError, TypeError) as exc:
        sys.exit(f"error: {team_file} is not a saved team (.agent-team/team.json): {exc}")


def cmd_new(args) -> None:
    if args.team and args.mode != "team":
        sys.exit("error: --team needs --mode team")
    if args.mode == "team" and not args.team:
        sys.exit("error: --mode team needs --team .agent-team/team.json")
    directory = pathlib.Path(args.dir).expanduser()
    directory.mkdir(parents=True, exist_ok=True)
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    path = directory / f"batch-{stamp}.json"
    if path.exists():
        sys.exit(f"error: refusing to overwrite existing ledger {path}")
    _save(path, {"batch_id": path.stem, "created": _now(), "mode": args.mode,
                 "rows": _team_rows(args.team) if args.team else {}})
    print(path)


def cmd_set(args) -> None:
    path = pathlib.Path(args.file).expanduser()
    data = _load(path)
    rows = data["rows"]
    if args.agent not in rows:
        active = sum(
            1 for r in rows.values() if r.get("state") not in TERMINAL_STATES
        )
        if active >= MAX_SEATS:
            if not args.user_approved:
                sys.exit(
                    f"error: adding {args.agent!r} would run {active + 1} concurrent seats — "
                    f"herdr-batch enforces the §4.7.2 hard cap of {MAX_SEATS}; beyond it "
                    "the user must be asked (§4.7.6). Ask, then re-run with --user-approved."
                )
            data.setdefault("cap_exception_utc", _now())
            print(
                f"note: over-cap seat {args.agent!r} recorded with user approval "
                f"({active + 1} concurrent seats; §4.7.2/§4.7.6)",
                file=sys.stderr,
            )
    row = rows.setdefault(
        args.agent,
        {"agent_name": args.agent, "state": "pending", "verified": False},
    )
    updates = dict(f.split("=", 1) for f in args.field)
    for pin in PINS:
        if getattr(args, pin) is not None:
            updates[pin] = getattr(args, pin)
    unknown = set(updates) - set(FIELDS)
    if unknown:
        sys.exit(
            f"error: unknown field(s) {sorted(unknown)}; valid: {', '.join(FIELDS)}"
        )
    if updates.get("round") and not updates["round"].startswith("excluded"):
        # history of completed rounds, kept in order and without repeats; seeded from
        # the previous `round` so older ledgers keep their first entry
        prev = row.get("round", "")
        hist = row.get("rounds") or ([prev] if prev and not prev.startswith("excluded") else [])
        if updates["round"] not in hist:
            hist = [*hist, updates["round"]]
        row["rounds"] = hist
    row.update(updates)
    if args.verified is not None:
        row["verified"] = args.verified.strip().lower() in ("1", "true", "yes")
    if updates.get("state") == "merged":
        row["verified"] = True  # merging implies the §2 check passed
    _save(path, data)
    print(json.dumps(row, sort_keys=True))


def cmd_show(args) -> None:
    data = _load(pathlib.Path(args.file).expanduser())
    rows = sorted(data["rows"].values(), key=lambda r: r["agent_name"])
    cols = ["agent_name", "harness", "model", "tier", "round", "state", "verified",
            "terminal", "worktree", "task"]
    if any(row.get(p) for row in rows for p in PINS):
        cols += PINS
    if args.md:
        print("| " + " | ".join(cols) + " |")
        print("|" + "|".join([" --- "] * len(cols)) + "|")
    for row in rows:
        vals = [str(row.get(col, "")) for col in cols]
        print(("| " + " | ".join(vals) + " |") if args.md else "\t".join(vals))
    print(f"({len(rows)} agent(s); batch {data['batch_id']}, "
          f"created {data['created']}, updated {data['updated']})",
          file=sys.stderr)


def cmd_todo(args) -> None:
    data = _load(pathlib.Path(args.file).expanduser())
    open_rows = [
        row
        for row in data["rows"].values()
        if not row.get("verified") and row.get("state") not in TERMINAL_STATES
    ]
    if not open_rows:
        print("all rows verified/merged/lost — batch complete or escalated")
        return
    for row in sorted(open_rows, key=lambda r: r["agent_name"]):
        print(f"{row['agent_name']}: state={row.get('state', 'pending')} "
              f"terminal={row.get('terminal', '?')} task={row.get('task', '?')}")


def cmd_plan(args) -> None:
    ledger = pathlib.Path(args.file).expanduser().resolve()
    _load(ledger)  # fail here, not inside the pane
    source = pathlib.Path(__file__).resolve().parent.parent / "mods/batch-plan"
    home = pathlib.Path(os.environ.get("HERDR_APP_HOME") or "~/.config/herdr-app").expanduser()
    # The repo copy is the source: it overwrites the installed one, unless the
    # installed folder is a link to it (a dev setup), where there is nothing to copy.
    dest = home / "mods/batch-plan"
    if dest.resolve() != source.resolve():
        shutil.copytree(source, dest, dirs_exist_ok=True)
    cmd = ["herdr-app", "do", "pane.split", "--direction", "right", "--mod", "batch-plan",
           "--props", json.dumps({"ledger": str(ledger)})]
    for _ in range(10):
        try:
            r = subprocess.run(cmd, capture_output=True, text=True)
        except FileNotFoundError:
            sys.exit("error: herdr-app not found; the plan pane needs the Herdr desktop app")
        if "no mod" not in r.stdout + r.stderr:
            break
        time.sleep(0.5)  # a freshly copied mod takes a moment to be noticed
    if r.returncode or "no mod" in r.stdout + r.stderr:
        sys.exit(f"error: could not open the plan pane: {(r.stdout + r.stderr).strip()}")
    print(r.stdout.strip())


def main() -> None:
    parser = argparse.ArgumentParser(
        description="herdr-lab §1.6 batch ledger (see module docstring)"
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_new = sub.add_parser("new", help="create a new batch ledger")
    p_new.add_argument("--dir", default=".herdr-batch")
    p_new.add_argument("--mode", default="delegation",
                       choices=("delegation", "parallel", "brainstorm", "team"),
                       help="which diagram the plan pane draws")
    p_new.add_argument("--team", metavar="TEAM_JSON",
                       help="--mode team: seed one idle row per seat of a saved team")
    p_new.set_defaults(func=cmd_new)

    p_set = sub.add_parser("set", help="create/update one agent row")
    p_set.add_argument("file")
    p_set.add_argument("--agent", required=True,
                       help="agent name (§1 step 3 naming = join key)")
    p_set.add_argument("--field", action="append", default=[], metavar="NAME=VALUE",
                       help=f"set one field; repeatable; names: {', '.join(FIELDS)}")
    for pin in PINS:
        p_set.add_argument("--" + pin.replace("_", "-"), dest=pin, metavar="TEXT",
                           help=f"set {pin} (same as --field {pin}=TEXT)")
    p_set.add_argument("--verified", metavar="BOOL",
                       help="§2 output check passed (true/false)")
    p_set.add_argument("--user-approved", action="store_true",
                       help="record a user-approved over-cap seat (§4.7.2 hard cap; "
                            "ask first per §4.7.6, then pass this flag)")
    p_set.set_defaults(func=cmd_set)

    p_show = sub.add_parser("show", help="print all rows")
    p_show.add_argument("file")
    p_show.add_argument("--md", action="store_true",
                        help="markdown table (for relaying to the user)")
    p_show.set_defaults(func=cmd_show)

    p_todo = sub.add_parser("todo", help="rows still open (unverified)")
    p_todo.add_argument("file")
    p_todo.set_defaults(func=cmd_todo)

    p_plan = sub.add_parser("plan", help="open the live plan pane (Herdr desktop)")
    p_plan.add_argument("file")
    p_plan.set_defaults(func=cmd_plan)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
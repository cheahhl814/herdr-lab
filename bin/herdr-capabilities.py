#!/usr/bin/env python3
"""herdr-capabilities.py — machine-local fleet probe for herdr-lab §4.6 / §4.7.

Documentation says what a harness *supports*. It cannot say what
*this* machine has installed, authenticated, and model-equipped. This probe
answers that question locally, so the seat-count and model decisions in §4.7
are made against reality instead of against another box's documentation.

Two signals:

  1. command -v <executable>    -> what is actually installed on PATH.
  2. per-harness model listing  -> what models each installed harness can
                                   use (pi --list-models, opencode models,
                                   ollama list). Harnesses with no CLI list
                                   (claude/codex/copilot/agy/gemini) report
                                   their in-TUI probe instead.

It then checks ~/.config/herdr/routing.json against those signals, per tier:

  ok          harness installed, model listed here (or `default`)
  unverified  harness installed, model can't be listed (in-TUI / --no-models)
  no-harness  harness not on PATH -> do not honour this tier
  no-model    model not in the live list -> do not honour this tier

`stale` is true when `_updated` is older than ROUTING_MAX_AGE_DAYS. Each
entry in its optional `subscriptions` list gets flags (harness not installed,
renewal date passed, `checked` stale) and a per-model status: ok, unverified,
no-model, or expired (`until` passed). Read-only.

Usage:
  python3 bin/herdr-capabilities.py              # human table
  python3 bin/herdr-capabilities.py --json       # machine-readable
  python3 bin/herdr-capabilities.py --no-models  # skip model listing (fast)
  python3 bin/herdr-capabilities.py --timeout 20 # per-command timeout, seconds

Standard library only. Python >= 3.8. Never prints secrets, tokens, or
credential values — only executable paths, hook paths, and model names.
"""

import argparse
import datetime
import fnmatch
import json
import os
import re
import shutil
import subprocess
import sys

# Harnesses to look for on PATH.
KINDS = ["agy", "amp", "claude", "cmd", "codex", "copilot", "cursor", "droid", "gemini",
         "grok", "hermes", "kilo", "kimi", "maki", "muse", "opencode", "pi",
         "qodercli", "qwen"]

# Executables whose name differs from the harness name, with fallbacks.
EXE_CANDIDATES = {
    "qodercli": ["qodercli", "qoder"],
    "agy": ["agy", "antigravity-cli"],
    "kimi": ["kimi", "kimi-code"],
    "droid": ["droid", "factory"],
    "cursor": ["cursor", "cursor-agent"],
}

# How to list models per harness. `cmd` is run as a subprocess; `parse` shapes
# the output. `None` means the harness has no CLI model list — the model is
# chosen in-TUI, so the probe reports the in-TUI command to use instead.
MODEL_SOURCES = {
    "pi": {
        "cmd": ["pi", "--list-models"],
        "mode": "table",
        "note": "provider-qualified; `--provider` + `--model` at launch",
    },
    "cmd": {
        "cmd": ["cmd", "--list-models"],
        "mode": "cmd",
        "note": "Command Code; `-m <id>` at launch",
    },
    "opencode": {
        "cmd": ["opencode", "models"],
        "mode": "lines",
        "note": "provider/model lines; `-m <name>` at launch",
    },
}

# Model listing for harnesses whose provider is Ollama (not a harness itself).
OLLAMA_CMD = ["ollama", "list"]

IN_TUI_MODEL_PROBE = {
    "claude": ("/model (choose), /usage or /status (quota)", "in-tui"),
    "codex": ("/model (choose), /status (quota)", "in-tui"),
    "copilot": ("/model (default `auto`)", "in-tui"),
    "agy": ("/usage or /status (quota)", "in-tui"),
    "gemini": ("/model (choose), /usage (quota)", "in-tui"),
    "cursor": ("/model (choose)", "in-tui"),
    "devin": ("/model (choose)", "in-tui"),
    "cline": ("/model (choose)", "in-tui"),
    "omp": ("/model (choose)", "in-tui"),
    "mastracode": ("/model (choose)", "in-tui"),
    "kimi": ("/model (choose)", "in-tui"),
    "kiro": ("/model (choose)", "in-tui"),
    "droid": ("/model (choose)", "in-tui"),
    "amp": ("/model (choose)", "in-tui"),
    "grok": ("/model (choose)", "in-tui"),
    "hermes": ("/model (choose)", "in-tui"),
    "kilo": ("/model (choose)", "in-tui"),
    "qodercli": ("/model (choose)", "in-tui"),
    "qwen": ("/model (choose)", "in-tui"),
    "maki": ("/model (choose)", "in-tui"),
    "muse": ("/model (choose)", "in-tui"),
}


ROUTING_PATH = os.path.expanduser("~/.config/herdr/routing.json")
ROUTING_MAX_AGE_DAYS = 60
ROUTING_TIERS = ("T0", "T1", "T2", "T3")


def run(cmd, timeout):
    """Run a command, returning (ok, stdout, stderr). Never raises."""
    try:
        proc = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=timeout,
            check=False,
        )
    except FileNotFoundError:
        return False, "", "command not found"
    except subprocess.TimeoutExpired:
        return False, "", f"timeout after {timeout}s"
    except OSError as exc:
        return False, "", str(exc)
    out = proc.stdout.decode("utf-8", "replace")
    err = proc.stderr.decode("utf-8", "replace")
    return proc.returncode == 0, out, err


def find_executable(kind):
    for candidate in EXE_CANDIDATES.get(kind, [kind]):
        path = shutil.which(candidate)
        if path:
            return path, candidate
    return None, None


def parse_pi_models(text):
    models = []
    lines = [ln for ln in text.splitlines() if ln.strip()]
    for line in lines[1:]:  # drop the header row
        parts = line.split()
        if len(parts) >= 2:
            models.append(f"{parts[0]}:{parts[1]}")
    return models


def parse_cmd_models(text):
    """`cmd --list-models`: `<id>  <description>` rows under vendor headings.
    Prefixed `command-code:` so routing entries match the way pi's rows do."""
    return [f"command-code:{m.group(1)}" for line in text.splitlines()
            if (m := re.match(r"(\S+)\s{2,}\S", line.strip()))]


def parse_lines(text):
    return [ln.strip() for ln in text.splitlines() if ln.strip()]


def parse_ollama(text):
    models = []
    for line in parse_lines(text)[1:]:
        parts = line.split()
        if parts:
            models.append(parts[0])
    return models


def model_source_for(kind, timeout, with_models):
    """Return (mode, models_or_note, error)."""
    source = MODEL_SOURCES.get(kind)
    if source is None:
        note, mode = IN_TUI_MODEL_PROBE.get(kind, ("/model (choose)", "in-tui"))
        return mode, note, None
    if not with_models:
        return "cli-list", "skipped (--no-models)", None
    ok, out, err = run(source["cmd"], timeout)
    if not ok:
        return "cli-list", None, err.strip() or "listing failed"
    parse = {"table": parse_pi_models, "cmd": parse_cmd_models}.get(source["mode"], parse_lines)
    models = parse(out)
    return "cli-list", models, None


def distinct_families(models):
    """Heuristic family key = leading alpha token of the model name.

    Deliberately coarse: it is a diversity *hint* for §4.7.3, not a taxonomy.
    "gemma4:31b-cloud" -> "gemma"; "tev1:0.8b" -> "tev"; "d3:2b" -> "d".
    """
    keys = set()
    noise = {"latest", "cloud", "free", "preview", "beta", "auto", "default"}
    for model in models:
        name = model.split(":", 1)[-1]
        name = name.split("/")[-1]
        name = name.replace(":cloud", "")
        token = name.split(":")[0].split("-")[0]
        token = re.sub(r"[^A-Za-z].*$", "", token)
        if token and token.lower() not in noise:
            keys.add(token.lower())
    return sorted(keys)


def probe(timeout, with_models):
    report = {"errors": [], "harnesses": []}

    all_models = []
    for kind in KINDS:
        path, exe = find_executable(kind)
        entry = {
            "kind": kind,
            "executable": exe,
            "path": path,
            "installed": bool(path),
            "model_source": None,
            "models": None,
            "model_note": None,
            "error": None,
        }

        if not entry["installed"]:
            # Not on PATH: no model listing, no in-TUI probe — nothing to say.
            report["harnesses"].append(entry)
            continue

        mode, payload, err = model_source_for(kind, timeout, with_models)
        entry["model_source"] = mode
        if err:
            entry["error"] = err
        elif isinstance(payload, list):
            entry["models"] = payload
            all_models.extend(payload)
        else:
            entry["model_note"] = payload

        report["harnesses"].append(entry)

    report["installed_kinds"] = [h["kind"] for h in report["harnesses"] if h["installed"]]
    ollama_models = []
    if with_models and shutil.which(OLLAMA_CMD[0]):
        ok, out, err = run(OLLAMA_CMD, timeout)
        if ok:
            ollama_models = parse_ollama(out)
        else:
            report["errors"].append(f"ollama list: {err.strip()}")
    report["ollama_models"] = ollama_models

    families = distinct_families(all_models + ollama_models)
    report["distinct_model_families_heuristic"] = families
    report["distinct_model_family_count_heuristic"] = len(families)
    report["routing"] = check_routing(report)
    return report


def check_routing(report, path=ROUTING_PATH, today=None):
    """Check the user's routing profile against this probe. None if absent."""
    if not os.path.exists(path):
        return None
    try:
        with open(path, encoding="utf-8") as fh:
            profile = json.load(fh)
    except (OSError, ValueError) as exc:
        return {"error": f"unreadable: {exc}", "tiers": {}, "stale": False,
                "updated": None}

    harnesses = {h["kind"]: h for h in report["harnesses"]}
    tiers = {}
    for tier in ROUTING_TIERS:
        entry = profile.get(tier)
        if not entry:
            continue
        seat = harnesses.get(entry.get("harness"))
        pattern = entry.get("model_pattern", "default")
        if not seat or not seat["installed"]:
            status = "no-harness"
        elif pattern == "default":
            status = "ok"
        elif seat["models"] is None:
            status = "unverified"
        else:
            # pi lists provider:model, opencode lists provider/model.
            wanted = [f"{entry.get('provider')}{sep}{pattern}" for sep in ":/"]
            hit = any(fnmatch.fnmatchcase(m, w) for m in seat["models"] for w in wanted)
            status = "ok" if hit else "no-model"
        tiers[tier] = {**entry, "status": status}

    today = today or datetime.date.today()
    updated = _date(profile.get("_updated"))
    # undated picks can't be trusted as current
    stale = updated is None or (today - updated).days > ROUTING_MAX_AGE_DAYS
    return {"error": None, "tiers": tiers, "stale": stale,
            "updated": profile.get("_updated"),
            "subscriptions": check_subscriptions(profile, harnesses, today)}


def _date(value):
    try:
        return datetime.date.fromisoformat(value or "")
    except (TypeError, ValueError):
        return None


def _listed(models, provider, pattern):
    # pi lists provider:model, opencode provider/model, cmd command-code:model.
    wanted = [f"{provider}{sep}{pattern}" for sep in ":/"]
    return any(fnmatch.fnmatchcase(m, w) for m in models for w in wanted)


def check_subscriptions(profile, harnesses, today):
    """Check the user's `subscriptions` claims: only dates and model names are
    machine-checked; limits/overflow text is for the agent to read."""
    out = []
    for sub in profile.get("subscriptions", []):
        kinds = sub.get("harnesses", [])
        seats = [harnesses[k] for k in kinds if (harnesses.get(k) or {}).get("installed")]
        flags = [f"not installed: {k}" for k in kinds if harnesses.get(k) not in seats]
        renews = _date(sub.get("renews"))
        if renews and renews < today:
            flags.append(f"renewal date {sub['renews']} passed: re-check the plan")
        checked = _date(sub.get("checked"))
        if checked is None or (today - checked).days > ROUTING_MAX_AGE_DAYS:
            flags.append("stale: `checked` missing or older than "
                         f"{ROUTING_MAX_AGE_DAYS} days")
        lists = [s["models"] for s in seats if s["models"] is not None]
        models = []
        for m in sub.get("models", []):
            until, pattern = _date(m.get("until")), m.get("pattern", "default")
            if until and until < today:
                status = "expired"
            elif pattern == "default":
                status = "ok"
            elif not lists:
                status = "unverified"
            else:
                hit = any(_listed(ms, sub.get("provider"), pattern) for ms in lists)
                status = "ok" if hit else "no-model"
            models.append({**m, "status": status})
        out.append({**sub, "flags": flags, "models": models})
    return out


def print_table(report):
    header = f"{'KIND':<12} {'INSTALLED':<10} {'MODELS':<10} NOTE"
    print(header)
    print("-" * len(header))
    for h in report["harnesses"]:
        installed = "yes" if h["installed"] else "no"
        if not h["installed"]:
            models = "-"
        elif h["model_source"] == "cli-list" and h["models"] is not None:
            models = f"{len(h['models'])} listed"
        elif h["model_source"] == "cli-list" and (h["model_note"] or "").startswith("skipped"):
            models = "skipped"
        elif h["model_source"] == "cli-list":
            models = "err"
        else:
            models = h["model_source"] or "-"
        note = h["model_note"] or h["error"] or (h["path"] or "")
        print(f"{h['kind']:<12} {installed:<10} {models:<10} {note}")
    print()
    print(f"installed here: {', '.join(report.get('installed_kinds', [])) or 'none'}")
    if report.get("ollama_models"):
        print(f"ollama models: {len(report['ollama_models'])} "
              f"(e.g. {', '.join(report['ollama_models'][:3])})")
    count = report.get("distinct_model_family_count_heuristic", 0)
    print(f"distinct model families (heuristic): {count}")
    routing = report.get("routing")
    if routing is None:
        print()
        print(f"routing profile: none at {ROUTING_PATH} (optional). Copy "
              "bin/routing.example.json there to pin tier picks and record your "
              "subscriptions.")
    if routing:
        print()
        age = "STALE, review picks" if routing["stale"] else "fresh"
        print(f"routing profile: updated {routing['updated']} ({age})")
        if routing["error"]:
            print(f"  {routing['error']}")
        for tier, e in routing["tiers"].items():
            print(f"  {tier}: {e['status']:<11} {e.get('harness')} "
                  f"{e.get('provider')} {e.get('model_pattern')}")
        for sub in routing.get("subscriptions") or []:
            ok = sum(m["status"] == "ok" for m in sub["models"])
            print(f"  subscription {sub.get('provider')} {sub.get('plan')} "
                  f"[{', '.join(sub.get('harnesses', []))}] {sub.get('billing')}: "
                  f"{ok}/{len(sub['models'])} models ok")
            for flag in sub["flags"]:
                print(f"    ! {flag}")
            for m in sub["models"]:
                if m["status"] != "ok":
                    print(f"    {m['status']:<11} {m.get('pattern')}")
    if report.get("errors"):
        print()
        print("errors:")
        for err in report["errors"]:
            print(f"  - {err}")


def main():
    parser = argparse.ArgumentParser(
        description="Probe this machine's harness + model fleet (§4.6 / §4.7)."
    )
    parser.add_argument("--json", action="store_true", help="machine-readable output")
    parser.add_argument("--no-models", action="store_true",
                        help="skip per-harness model listing (fast)")
    parser.add_argument("--timeout", type=float, default=20.0,
                        help="per-command timeout in seconds (default 20)")
    args = parser.parse_args()

    report = probe(args.timeout, not args.no_models)
    if args.json:
        print(json.dumps(report, indent=2, sort_keys=True))
    else:
        print_table(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())

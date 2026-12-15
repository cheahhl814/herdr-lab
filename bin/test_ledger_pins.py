#!/usr/bin/env python3
"""Self-check for herdr-batch pin fields: python3 bin/test_ledger_pins.py"""
import json
import os
import subprocess
import sys
import tempfile

BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "herdr-batch.py")


def run(*a):
    return subprocess.run([sys.executable, BIN, *a], capture_output=True, text=True)


with tempfile.TemporaryDirectory() as tmp:
    led = run("new", "--dir", tmp).stdout.strip()

    # no pins: no pin columns anywhere
    assert run("set", led, "--agent", "a", "--field", "task=t").returncode == 0
    for extra in ([], ["--md"]):
        out = run("show", led, *extra).stdout
        assert "pin_code" not in out, out
    plain = run("show", led).stdout
    assert plain == "a\t\t\t\t\tpending\tFalse\t\t\tt\n", repr(plain)

    # pin flags round-trip in plain and md
    r = run("set", led, "--agent", "b", "--pin-code", "abc123",
            "--pin-pipeline", "nf-core/rnaseq 3.14.0", "--pin-data", "deadbeef")
    assert r.returncode == 0, r.stderr
    row = json.loads(r.stdout)
    assert row["pin_code"] == "abc123" and row["verified"] is False
    md = run("show", led, "--md").stdout
    assert "| pin_code | pin_pipeline | pin_data |" in md, md
    assert "nf-core/rnaseq 3.14.0" in md and "deadbeef" in md
    plain = run("show", led).stdout
    assert "abc123\tnf-core/rnaseq 3.14.0\tdeadbeef" in plain, plain
    assert plain.splitlines()[0].endswith("t\t\t\t"), plain  # pinless row padded

    # --field pin_code works
    run("set", led, "--agent", "c", "--field", "pin_code=abc123")
    with open(led) as fh:
        assert json.load(fh)["rows"]["c"]["pin_code"] == "abc123"

    # unknown flag fails
    assert run("set", led, "--agent", "d", "--pin-bogus", "x").returncode != 0

    # `after` (plan-pane dependencies) round-trips
    r = run("set", led, "--agent", "c", "--field", "after=a,b")
    assert json.loads(r.stdout)["after"] == "a,b", r.stderr

    # --mode is stored; unknown modes are rejected
    with open(run("new", "--dir", os.path.join(tmp, "m"), "--mode", "brainstorm").stdout.strip()) as fh:
        assert json.load(fh)["mode"] == "brainstorm"
    assert run("new", "--dir", tmp, "--mode", "swarm").returncode != 0

    # round history: appended once, in order; a skipped round leaves a gap; excluded is not a round
    bl = run("new", "--dir", os.path.join(tmp, "r"), "--mode", "brainstorm").stdout.strip()
    for rd in ("r0", "r1", "r1", "synthesis"):
        out = json.loads(run("set", bl, "--agent", "s", "--field", f"round={rd}").stdout)
    assert out["rounds"] == ["r0", "r1", "synthesis"] and out["round"] == "synthesis", out
    out = json.loads(run("set", bl, "--agent", "x", "--field", "round=excluded-r0").stdout)
    assert "rounds" not in out, out
    # a ledger written before `rounds` existed seeds the history from its latest round
    with open(bl) as fh:
        d = json.load(fh)
    d["rows"]["old"] = {"agent_name": "old", "state": "working", "verified": False, "round": "r0"}
    with open(bl, "w") as fh:
        json.dump(d, fh)
    assert json.loads(run("set", bl, "--agent", "old", "--field", "round=r1").stdout)["rounds"] == ["r0", "r1"]
    # role is free text and round-trips
    assert json.loads(run("set", bl, "--agent", "s", "--field", "role=juror").stdout)["role"] == "juror"
    # a saved team seeds one idle row per seat; --team needs --mode team and the reverse
    tj = os.path.join(tmp, "team.json")
    open(tj, "w").write(json.dumps({"team": "t", "goal": "g", "seats": [
        {"nick": "rev", "role": "Reviewer", "harness": "claude", "session_id": "abc"},
        {"nick": "scout", "role": "Scout", "harness": "pi", "session_id": None}]}))
    tl = subprocess.run([sys.executable, BIN, "new", "--dir", os.path.join(tmp, "t"), "--mode", "team", "--team", tj],
                        capture_output=True, text=True, check=True).stdout.strip()
    td = json.load(open(tl))
    assert td["mode"] == "team" and sorted(td["rows"]) == ["rev", "scout"], td
    assert td["rows"]["rev"]["state"] == "idle" and td["rows"]["rev"]["session_id"] == "abc"
    for bad in (["--mode", "team"], ["--team", tj]):
        r = subprocess.run([sys.executable, BIN, "new", "--dir", os.path.join(tmp, "t")] + bad, capture_output=True, text=True)
        assert r.returncode and "Traceback" not in r.stderr, bad
    # plan with the mod already linked to the repo copy must not try to copy it onto itself
    home = os.path.join(tmp, "home")
    os.makedirs(os.path.join(home, "mods"))
    os.symlink(os.path.join(os.path.dirname(BIN), "..", "mods", "batch-plan"), os.path.join(home, "mods", "batch-plan"))
    r = subprocess.run([sys.executable, BIN, "plan", bl], capture_output=True, text=True,
                       env={"PATH": "", "HERDR_APP_HOME": home})
    assert "herdr-app not found" in r.stderr and "Traceback" not in r.stderr, r.stderr
print("ok")

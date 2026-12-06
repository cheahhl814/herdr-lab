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
print("ok")

#!/usr/bin/env python3
"""Self-check for check_routing: python3 bin/test_routing_check.py"""
import datetime
import importlib.util
import json
import os
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("caps", os.path.join(here, "herdr-capabilities.py"))
caps = importlib.util.module_from_spec(spec)
spec.loader.exec_module(caps)

report = {"harnesses": [
    {"kind": "pi", "installed": True, "models": ["ollama-cloud:glm-5.3", "ollama-cloud:kimi-k3.1-pro"]},
    {"kind": "opencode", "installed": True, "models": ["ollama-cloud/glm-5.3"]},
    {"kind": "claude", "installed": True, "models": None},
    {"kind": "cmd", "installed": True, "models": ["command-code:deepseek/deepseek-v4.1-flash"]},
    {"kind": "gone", "installed": False, "models": None},
]}
profile = {
    "_updated": "2026-01-01",
    "T0": {"harness": "pi", "provider": "ollama-cloud", "model_pattern": "glm-5.3"},
    "T1": {"harness": "pi", "provider": "ollama-cloud", "model_pattern": "delisted"},
    "T2": {"harness": "gone", "provider": "x", "model_pattern": "default"},
    "T3": {"harness": "claude", "provider": "anthropic-native", "model_pattern": "opus*"},
}
with tempfile.TemporaryDirectory() as tmp:
    path = os.path.join(tmp, "routing.json")
    assert caps.check_routing(report, path) is None

    with open(path, "w") as fh:
        json.dump(profile, fh)
    out = caps.check_routing(report, path, datetime.date(2026, 3, 1))
    assert {t: e["status"] for t, e in out["tiers"].items()} == {
        "T0": "ok", "T1": "no-model", "T2": "no-harness", "T3": "unverified"}
    assert out["stale"] is False  # exactly 59 days
    assert caps.check_routing(report, path, datetime.date(2026, 3, 3))["stale"] is True

    with open(path, "w") as fh:
        json.dump({"T0": {"harness": "opencode", "provider": "ollama-cloud",
                          "model_pattern": "glm-*"}}, fh)
    out = caps.check_routing(report, path)
    assert out["tiers"]["T0"]["status"] == "ok"  # glob + provider/model form
    assert out["stale"] is True  # undated

    with open(path, "w") as fh:
        json.dump({"_updated": "2026-12-01", "subscriptions": [
            {"provider": "command-code", "harnesses": ["cmd", "gone"],
             "renews": "2026-12-10", "checked": "2026-12-01", "models": [
                 {"pattern": "deepseek/*"}, {"pattern": "z-ai/glm-9"},
                 {"pattern": "free-thing", "until": "2026-12-15"}]},
            {"provider": "anthropic-native", "harnesses": ["claude"],
             "models": [{"pattern": "default"}, {"pattern": "opus*"}]},
        ]}, fh)
    subs = caps.check_subscriptions(json.load(open(path)), {h["kind"]: h for h in report["harnesses"]},
                                    datetime.date(2026, 12, 20))
    assert [m["status"] for m in subs[0]["models"]] == ["ok", "no-model", "expired"]
    assert len(subs[0]["flags"]) == 2  # gone not installed, renewal passed
    assert [m["status"] for m in subs[1]["models"]] == ["ok", "unverified"]
    assert subs[1]["flags"] == ["stale: `checked` missing or older than 60 days"]
    assert caps.parse_cmd_models("Available models  ·  2 models\n\nOpen Source\n\n"
                                 "deepseek/deepseek-v4-pro    long context\n") == [
        "command-code:deepseek/deepseek-v4-pro"]

    with open(path, "w") as fh:
        fh.write("{broken")
    assert caps.check_routing(report, path)["error"]
print("ok")

// Run: node bin/test_plan_logic.mjs
import assert from "node:assert/strict";
import { waves, status, byUrgency, attention, tones, tint, luminance, sizes, phase, look, links, centre, rowWidth, enter } from "../mods/batch-plan/plan.js";

const row = (agent_name, o = {}) => ({ agent_name, state: "pending", verified: false, ...o });
const st = (r) => status(r, r.live && { status: r.live });

// status: finished is not verified
assert.equal(st(row("a", { state: "done" })), "check");
assert.equal(st(row("a", { state: "working", live: "idle" })), "check");
assert.equal(st(row("a", { state: "done", verified: true, live: "working" })), "done");
assert.equal(st(row("a", { live: "idle" })), "pending");
assert.equal(st(row("a", { round: "excluded-r0" })), "excluded");
assert.equal(look("odd")[2], "odd");

// order: urgent first, then name; an unknown state sorts with pending and the input is not changed
const all = [row("z-done", { verified: true }), row("b-pend"), row("a-odd", { state: "odd" }), row("w", { state: "working" }),
  row("x", { state: "done" }), row("y", { live: "blocked" }), row("e", { state: "excluded" })];
const before = all.map((r) => r.agent_name);
assert.deepEqual(byUrgency(all, st).map((r) => r.agent_name), ["y", "x", "w", "a-odd", "b-pend", "z-done", "e"]);
assert.deepEqual(all.map((r) => r.agent_name), before);

assert.deepEqual(attention(all, st, "parallel"), [["blocked", ["y"]], ["check", ["x"]]]);
assert.deepEqual(attention(all, st, "brainstorm"), [["blocked", ["y"]]]);

// graph: a cycle ends, and a missing dependency is ignored
assert.equal(waves({ a: row("a", { after: "b" }), b: row("b", { after: "a" }) }).flat().length, 2);
assert.deepEqual(waves({ a: row("a"), b: row("b", { after: "a, gone" }) }).map((w) => w.length), [1, 1]);
assert.equal(phase([row("a", { round: "r0" }), row("b", { round: "excluded-r0" })]), 1);

// tones stay readable as text on their background, also on the tinted pill
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (c, bg, a) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * a + parseInt(bg.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, "0")).join("");
for (const bg of ["#17191d", "#21252b", "#ffffff", "#f5f5f5"]) for (const [name, c] of Object.entries(tones(bg)))
  assert.ok(contrast(c, over(c, bg, 0x26 / 255)) >= 4.5, `${name} on ${bg}: ${contrast(c, over(c, bg, 0x26 / 255)).toFixed(2)}`);
assert.equal(tint("red", "26"), "red");

assert.equal(sizes(undefined).compact, false);
assert.equal(sizes(300).compact, true);
assert.equal(sizes(500).compact, false);
assert.equal(sizes(90).per, 1);
assert.equal(sizes(24 + rowWidth(3, 132)).per, 3);

// connectors: only real dependencies on the row above, lit once the one above is verified
const g = { a: row("a", { verified: true }), b: row("b"), c: row("c", { after: "a" }), d: row("d", { after: "a,b" }), e: row("e", { after: "a,d" }) };
const [w0, w1, w2] = waves(g);
assert.deepEqual(links(w0, w1, g), [{ from: 0, to: 0, lit: true, flow: true }, { from: 0, to: 1, lit: true, flow: true }, { from: 1, to: 1, lit: false, flow: false }]);
assert.deepEqual(links(w1, w2, g).map((l) => [l.from, l.to]), [[1, 0]]);
assert.equal(centre(0, 1, 132, 132), 50);
assert.equal(centre(0, 2, 132, 270) + centre(1, 2, 132, 270), 100);
assert.deepEqual(enter(0, 0, 0, -100, { left: -10, right: 10, top: -120, bottom: -60 }), [0, -60]);
assert.deepEqual(enter(0, 0, 100, 0, { left: 70, right: 130, top: -20, bottom: 20 }), [70, 0]);
console.log("ok");

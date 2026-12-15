// Batch plan: a live side pane over a herdr-batch ledger (props: { ledger: "/abs/batch-*.json" }).
// Shows progress, a diagram for the ledger's `mode` and the task list:
//   delegation  waves of seats (from each row's `after`), arrows light up as steps are verified
//   parallel    seats feed a barrier that fills as they're verified, then the merge
//   brainstorm  round timeline over seats around the lead (from each row's `round`)
// Read-only: the lead writes the ledger with bin/herdr-batch.py. All motion is native (loop, spin).
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, readTextFile, agents, terminals, run, checking } from "herdr";

const SPINNER = "mods/workspace-chrome/spinner.svg";
const ICONS = { claude: "claude", codex: "codex", pi: "pi", opencode: "opencode", gemini: "gemini", copilot: "copilot", agy: "antigravity" };
// One-colour glyphs, drawn in the text colour. The others are pictures with their own colours.
const TINTED = new Set(["opencode", "copilot", "pi"]);

const FIXTURE = { batch_id: "demo", rows: {
  api: { agent_name: "api", harness: "claude", model: "sonnet", tier: "T2", task: "port endpoints", state: "done", verified: true },
  tests: { agent_name: "tests", harness: "pi", tier: "T1", task: "port test suite", state: "working" },
  docs: { agent_name: "docs", harness: "codex", tier: "T1", task: "update docs", state: "blocked" },
  merge: { agent_name: "merge", harness: "claude", tier: "T2", task: "merge outputs", state: "pending", after: "api,tests,docs" },
} };

const names = (row) => String(row.after ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const deps = (row, rows) => names(row).filter((n) => rows[n]);

// Rows grouped by depth in the `after` graph. `seen` stops a dependency cycle from recursing forever.
function waves(rows) {
  const memo = {};
  const depth = (name, seen) => {
    if (memo[name] !== undefined) return memo[name];
    if (seen.has(name)) return 0;
    seen.add(name);
    const d = Math.max(0, ...deps(rows[name], rows).map((n) => depth(n, seen) + 1));
    seen.delete(name);
    return (memo[name] = d);
  };
  const out = [];
  for (const name of Object.keys(rows).sort()) (out[depth(name, new Set())] ??= []).push(rows[name]);
  return out.filter(Boolean);
}

// Narrowest the pane draws before it scrolls sideways. Herdr has no minimum-width setting for a split pane.
const MIN_W = 340;

const PHASES = [["r0", "R0", "independent drafts"], ["r1", "R1", "cross-critique"], ["r2", "R2", "decision, if split"], ["synthesis", "Σ", "synthesis"]];
const excluded = (row) => String(row.round ?? "").startsWith("excluded") || String(row.state ?? "").startsWith("excluded");
const phaseIndex = (k) => PHASES.findIndex(([p]) => p === k);
// Did this seat complete phase k? Ledgers from before `rounds` existed only have the latest round, so earlier ones count as done.
const recorded = (row, k) => (Array.isArray(row.rounds) ? row.rounds.includes(k) : phaseIndex(k) <= phaseIndex(row.round));
// Index of the phase in progress: one past the last round every active seat completed (4 = all done).
const phase = (all) => {
  const active = all.filter((r) => !excluded(r) && r.state !== "lost");
  return active.length ? 1 + Math.min(...active.map((r) => PHASES.findIndex(([k]) => k === r.round))) : 0;
};

const isDone = (row) => Boolean(row.verified) || row.state === "merged";

// What to draw: the ledger wins for verified/lost, else the live agent status, else the ledger state.
// A seat that says done/idle but is not verified is "check", never done (delegation §2).
function status(row, live) {
  if (isDone(row) || row.round === "synthesis") return "done"; // a brainstorm seat has nothing left to verify
  if (row.state === "lost") return "lost";
  const s = live?.status;
  if (s === "working" || s === "blocked") return s;
  if (s === "done" || (s === "idle" && row.state !== "pending") || row.state === "done") return "check";
  return row.state || "pending";
}

const LOOK = {
  done: ["✓", "done"], working: ["●", "working"], blocked: ["!", "blocked"],
  check: ["?", "accent"], lost: ["✗", "blocked"], idle: ["◌", "idle"], pending: ["○", "dim"],
};

export default class BatchPlan extends View {
  init(p, cx) {
    this.path = p?.ledger ?? props()?.ledger;
    this.data = checking() ? FIXTURE : null;
    this.raw = null;
    this.err = this.path || checking() ? "" : "No ledger. Open with: herdr-batch.py plan <ledger.json>";
    if (checking() || !this.path) return;
    this.load(cx);
    cx.timer.every(1500, (cx) => this.load(cx));
  }

  load(cx) {
    cx.spawn(async (cx) => {
      const raw = await readTextFile(this.path).catch(() => null);
      if (raw === this.raw && raw !== null) return;
      this.raw = raw;
      try {
        const data = JSON.parse(raw ?? "");
        if (!data?.rows) throw new Error("no rows");
        this.data = data;
        this.err = "";
      } catch { this.err = `Cannot read ledger ${this.path}`; }
      cx.notify();
    });
  }

  avatar(row, st, live, t) {
    const color = t[LOOK[st]?.[1] ?? "dim"] ?? t.dim;
    const prog = live?.program;
    const icon = prog?.icon ?? (ICONS[row.harness] ? `icons/${ICONS[row.harness]}.svg` : null);
    const face = !icon ? div().text_size(17).font_bold().child((row.harness || row.agent_name).slice(0, 1).toUpperCase())
      : (prog ? prog.tint : TINTED.has(row.harness)) ? svg(icon).size(22).text_color(t.foreground) : image(icon).size(22);
    return div().relative().size(52).flex_none()
      .when(st === "blocked" || st === "check", (x) => x.child(
        div().absolute().left(0).top(0).size(52).rounded(26).bg(color + "55").loop("opacity", { from: 0.15, to: 1, period: 1100 })))
      .child(div().absolute().left(6).top(6).size(40).rounded(20).bg(t.raised).border_2().border_color(color)
        .flex().items_center().justify_center().child(face))
      .when(st === "working", (x) => x.child(svg(SPINNER).absolute().left(1).top(1).size(50).text_color(color).spin(1100)))
      .child(div().absolute().left(34).top(34).size(17).rounded(9).bg(color).text_color(t.background)
        .flex().items_center().justify_center().text_size(10).font_bold().child(LOOK[st]?.[0] ?? "○"));
  }

  // A downward arrow. `lit` once what is above it is verified; a dot runs while `flowing`.
  link(lit, flowing, t) {
    const color = lit ? t.done : t.border;
    return v_flex().items_center().flex_none()
      .child(div().relative().w(8).h(24)
        .child(div().absolute().left(3).top(0).w(2).h(24).bg(color))
        .when(flowing, (x) => x.child(div().absolute().left(1).top(0).size(6).rounded(3).bg(t.working)
          .loop("top", { from: 0, to: 18, period: 900 }))))
      .child(div().text_size(10).text_color(lit ? t.done : t.dim).child("▼"));
  }

  delegation(rows, node, t) {
    const out = [];
    let above = [];
    waves(rows).forEach((wave, i) => {
      if (i) {
        const lit = above.every(isDone);
        out.push(this.link(lit, lit && wave.some((r) => !isDone(r)), t));
      }
      out.push(h_flex().w_full().flex_none().flex_wrap().justify_center().gap(6).children(wave.map((r) => node(r))));
      above = wave;
    });
    return out;
  }

  // Rows with `after` are merge seats; without one, the lead merges.
  parallel(rows, node, st, t) {
    const all = Object.values(rows).sort((a, b) => a.agent_name.localeCompare(b.agent_name));
    const workers = all.filter((r) => !deps(r, rows).length);
    const merges = all.filter((r) => deps(r, rows).length);
    const done = workers.filter(isDone).length;
    const open = done === workers.length;
    return [
      h_flex().w_full().flex_none().flex_wrap().justify_center().items_start().gap(6).children(
        workers.map((r) => v_flex().items_center().child(node(r)).child(this.link(isDone(r), st(r) === "working", t)))),
      v_flex().w_full().flex_none().gap(3).px(8)
        .child(h_flex().w_full().h(10).gap(3).children(workers.map((r) =>
          div().flex_1().h(10).rounded(3).bg(isDone(r) ? t.done : t.raised)
            .when(!isDone(r), (x) => x.border_1().border_color(t.border))
            .when(st(r) === "working", (x) => x.loop("opacity", { from: 0.35, to: 1, period: 1200 })))))
        .child(div().text_center().text_size(10.5).text_color(open ? t.done : t.dim)
          .child(`barrier ${done}/${workers.length}${open ? " · open" : ""}`)),
      h_flex().w_full().flex_none().justify_center().child(this.link(open, open && merges.some((r) => !isDone(r)), t)),
      h_flex().w_full().flex_none().flex_wrap().justify_center().gap(6).children(merges.length
        ? merges.map((r) => node(r))
        : [v_flex().items_center().gap(3).when(!open, (x) => x.opacity(0.5))
          .child(div().size(40).rounded(20).bg(t.raised).border_2().border_color(open ? t.accent : t.border)
            .flex().items_center().justify_center().child("◆"))
          .child(div().text_size(11).child("lead merges"))]),
    ];
  }

  // Seats around the lead. Critiques are relayed through the lead, so dots run on the spokes.
  brainstorm(rows, node, t) {
    const all = Object.values(rows).sort((a, b) => a.agent_name.localeCompare(b.agent_name));
    const now = phase(all);
    const active = all.filter((r) => !excluded(r) && r.state !== "lost");
    // passed but nobody recorded it: skipped (R2 when the seats agreed after R1)
    const skipped = (i) => i < now && !active.some((r) => recorded(r, PHASES[i][0]));
    const timeline = h_flex().w_full().flex_none().justify_center().items_start().gap(4).children(
      PHASES.map(([, label, name], i) => v_flex().w(82).items_center().gap(3).when(skipped(i), (x) => x.opacity(0.45))
        .child(div().relative().size(30)
          .when(i === now, (x) => x.child(div().absolute().left(0).top(0).size(30).rounded(15).bg(t.working + "66")
            .loop("opacity", { from: 0.2, to: 1, period: 1100 })))
          .child(div().absolute().left(3).top(3).size(24).rounded(12).border_2()
            .border_color(skipped(i) ? t.dim : i < now ? t.done : i === now ? t.working : t.border).bg(i < now && !skipped(i) ? t.done : t.raised)
            .text_color(i < now && !skipped(i) ? t.background : t.foreground).text_size(10).font_bold()
            .flex().items_center().justify_center().child(label)))
        .child(div().w(82).text_center().text_size(9.5).text_color(i === now ? t.foreground : t.dim).child(skipped(i) ? "skipped" : name))));

    const W = 340, H = 300, cx = W / 2, cy = H / 2, radius = 108;
    const relaying = now === 1 || now === 2 || now === 3;
    const spots = all.map((r, i) => {
      const a = (2 * Math.PI * i) / all.length - Math.PI / 2;
      return { r, x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
    });
    const ring = div().relative().flex_none().w(W).h(H);
    for (const { r, x, y } of spots) {
      if (excluded(r) || r.state === "lost") continue;
      // the spoke: small beads, since there are no rotated boxes
      for (let k = 1; k < 8; k++) ring.child(div().absolute().left(cx + ((x - cx) * k) / 8 - 1).top(cy + ((y - cy) * k) / 8 - 1).size(2).rounded(1).bg(t.dim));
      if (relaying) ring.child(div().absolute().size(8).rounded(4).bg(now === 3 ? t.accent : t.working)
        .loop("left", { from: x - 4, to: cx - 4, period: 1100 })
        .loop("top", { from: y - 4, to: cy - 4, period: 1100 }));
    }
    ring.child(div().absolute().left(cx - 20).top(cy - 20).size(40).rounded(20).bg(t.raised).border_2()
      .border_color(now >= 4 ? t.done : now === 3 ? t.accent : t.border)
      .flex().items_center().justify_center().child(now >= 4 ? "✓" : "◆"));
    for (const { r, x, y } of spots) {
      ring.child(div().absolute().left(x - 66).top(y - 26).child(node(r).when(excluded(r), (n) => n.opacity(0.35))));
    }
    return [timeline, h_flex().w_full().flex_none().justify_center().child(ring)];
  }

  // A saved team. The lead hands each seat its task; each seat records its result in handoff.md.
  // Seats never talk to each other, so there are no seat-to-seat links. Idle seats are on call (dimmed).
  team(rows, node, st, t) {
    const all = Object.values(rows).sort((a, b) => a.agent_name.localeCompare(b.agent_name));
    const active = (r) => ["working", "blocked", "check"].includes(st(r));
    return [
      h_flex().w_full().flex_none().justify_center().child(v_flex().items_center().gap(3)
        .child(div().size(40).rounded(20).bg(t.raised).border_2().border_color(all.some(active) ? t.accent : t.border)
          .flex().items_center().justify_center().child("◆"))
        .child(div().text_size(11).child("lead"))
        .child(div().px(7).rounded(8).bg(t.raised).border_1().border_color(t.border).text_size(9.5).text_color(t.muted).child("you"))),
      h_flex().w_full().flex_none().flex_wrap().justify_center().items_start().gap(6).children(all.map((r) =>
        v_flex().items_center().child(this.link(active(r), st(r) === "working", t)).child(node(r)).child(this.link(active(r), false, t)))),
      div().flex_none().px(8).py(5).mx(8).rounded(6).bg(t.raised).border_1().border_color(t.border)
        .text_center().text_size(10.5).text_color(t.muted).whitespace_normal().child("handoff.md · shared project state"),
    ];
  }

  render() {
    const t = theme();
    const root = v_flex().id("batch-plan").size_full().min_w(MIN_W).min_h(0).bg(t.background).text_color(t.foreground).text_size(12);
    const rows = this.data?.rows;
    if (!rows) return div().id("bp-x").size_full().overflow_x_hidden().child(root.p(14).child(div().whitespace_normal().text_color(t.muted).child(this.err || "Loading…")));

    const live = {};
    // Hidden seats are sub-agents: they are only in terminals(), not in agents().
    for (const k of terminals()) if (k.state === "live") live[k.address] = { ...k, status: k.status === "error" ? "blocked" : k.status };
    for (const a of agents()) live[a.address] = a;
    const all = Object.values(rows);
    const st = (r) => status(r, live[r.terminal]);
    const done = all.filter(isDone).length;
    const peek = (r) => (_e, _cx) => { if (live[r.terminal]) run("terminal.peek", { terminal: r.terminal }); };

    const node = (r) => v_flex().id(`n-${r.agent_name}`).w(132).items_center().gap(3).cursor_pointer().on_click(peek(r))
      .when(st(r) === "pending" || (this.data.mode === "team" && st(r) === "idle"), (x) => x.opacity(0.5))
      .child(this.avatar(r, st(r), live[r.terminal], t))
      .child(div().w(132).text_center().truncate().text_size(11).child(r.agent_name))
      .when(Boolean(r.role), (x) => x.child(div().max_w(132).truncate().px(7).rounded(8).bg(t.raised).border_1().border_color(t.border)
        .text_size(9.5).text_color(t.muted).child(r.role)));

    const mode = this.data.mode ?? (all.some((r) => r.round) ? "brainstorm" : "delegation");
    const flow = mode === "brainstorm" ? this.brainstorm(rows, node, t)
      : mode === "parallel" ? this.parallel(rows, node, st, t)
      : mode === "team" ? this.team(rows, node, st, t)
      : this.delegation(rows, node, t);
    const now = phase(all);
    const running = all.filter((r) => ["working", "blocked", "check"].includes(st(r))).length;
    const summary = mode === "team" ? `${running} running · ${all.length} seats`
      : mode !== "brainstorm" ? `${done}/${all.length} verified`
      : now >= PHASES.length ? "synthesis reported" : `${PHASES[now][1]} · ${PHASES[now][2]}`;

    const item = (r) => {
      const s = st(r), [glyph, key] = LOOK[s] ?? LOOK.pending;
      const waiting = s !== "pending" ? [] : names(r).filter((n) => !rows[n] || !isDone(rows[n])).map((n) => rows[n] ? n : `${n} (no such row)`);
      const meta = [r.role, r.tier, r.model || r.harness, mode === "team" && (r.session_id ? "session saved" : "no session yet"), r.round && `${r.round}${excluded(r) ? "" : " done"}`, waiting.length ? `waits for ${waiting.join(", ")}` : s === "check" ? "awaiting check" : s]
        .filter(Boolean).join(" · ");
      return h_flex().id(`i-${r.agent_name}`).gap(8).px(8).py(5).rounded(6).flex_none().cursor_pointer()
        .hover((x) => x.bg(t.hover)).on_click(peek(r))
        .child(div().flex_none().w(12).text_color(t[key] ?? t.dim).child(glyph))
        .child(v_flex().flex_1().min_w(0)
          .child(div().whitespace_normal().child(`${r.agent_name}  ${r.task ?? ""}`))
          .child(div().whitespace_normal().text_size(10.5).text_color(t.dim).child(meta)));
    };

    const body = root
      .child(v_flex().flex_none().px(14).py(10).gap(7).border_b(1).border_color(t.border)
        .child(h_flex().gap(8)
          .child(div().flex_1().min_w(0).truncate().font_semibold().child(`${mode} · ${this.data.batch_id ?? "batch"}`))
          .child(div().flex_none().text_color(t.muted).child(summary)))
        .when(mode !== "brainstorm" && mode !== "team", (x) => x.child(h_flex().w_full().h(6).gap(2).children(
          all.map((r) => ({ r, s: st(r) })).sort((a, b) => (b.s === "done") - (a.s === "done")).map(({ s }) =>
            div().flex_1().h(6).rounded(3).bg(s === "pending" ? t.raised : t[LOOK[s]?.[1]] ?? t.raised)
              .when(s === "working", (x) => x.loop("opacity", { from: 0.35, to: 1, period: 1200 })))))))
      .child(v_flex().id("bp-scroll").flex_1().min_h(0).overflow_y_scrollbar().p(10).gap(4)
        .children(flow)
        .child(div().flex_none().h(1).my(8).bg(t.border))
        .children(all.slice().sort((a, b) => a.agent_name.localeCompare(b.agent_name)).map(item)))
      .when(Boolean(this.err), (x) => x.child(div().flex_none().px(14).py(8).text_color(t.blocked).whitespace_normal().child(`⚠ ${this.err}`)));
    return div().id("bp-x").size_full().overflow_x_hidden().child(body);
  }
}

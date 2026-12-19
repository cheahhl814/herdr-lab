// Batch plan: a live side pane over a herdr-batch ledger (props: { ledger: "/abs/batch-*.json" }).
// Shows progress, a diagram for the ledger's `mode` and the task list:
//   delegation  waves of seats (from each row's `after`), arrows light up as steps are verified
//   parallel    seats feed a barrier that fills as they're verified, then the merge
//   brainstorm  round timeline over seats around the lead (from each row's `round`)
// Read-only: the lead writes the ledger with bin/herdr-batch.py. All motion is native (loop, spin).
// A spinner means working and a pulse means blocked; nothing else on a seat moves. Logic and tones: plan.js.
import { View, div, svg, image, PathBuilder } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, readTextFile, agents, terminals, run, checking, settings } from "herdr";
import { names, deps, waves, PHASES, excluded, recorded, phase, isDone, status, look, byUrgency, attention, tones, tint, sizes, GAP, rowWidth, centre, links, enter } from "./plan.js";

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
    const [glyph, tone] = look(st), color = t.tone[tone] ?? t.dim;
    const prog = live?.program;
    const icon = prog?.icon ?? (ICONS[row.harness] ? `icons/${ICONS[row.harness]}.svg` : null);
    const face = !icon ? div().text_size(17).font_bold().child((row.harness || row.agent_name).slice(0, 1).toUpperCase())
      : (prog ? prog.tint : TINTED.has(row.harness)) ? svg(icon).size(22).text_color(t.foreground) : image(icon).size(22);
    return div().relative().size(52).flex_none()
      .when(st === "blocked", (x) => x.child(
        div().absolute().left(0).top(0).size(52).rounded(26).bg(tint(color, "55")).loop("opacity", { from: 0.15, to: 1, period: 1100 })))
      .child(div().absolute().left(6).top(6).size(40).rounded(20).bg(t.raised).border_2().border_color(color)
        .flex().items_center().justify_center().child(face))
      .when(st === "working", (x) => x.child(svg(SPINNER).absolute().left(1).top(1).size(50).text_color(color).spin(1100)))
      .child(div().absolute().left(34).top(34).size(17).rounded(9).bg(color).text_color(t.background)
        .flex().items_center().justify_center().text_size(10).font_bold().child(glyph));
  }

  // Curved links between two centred rows of `n` and `m` seats, which must each fit on one line.
  // edges: { from, to, lit, flow }. Solid and coloured once lit, dashed before; a dot runs into a seat that can work.
  wires(n, m, edges, size, t, color = t.tone.success) {
    const H = 44, W = rowWidth(Math.max(n, m), size.node), pc = (v) => `${v}%`;
    const layer = (path, c) => window.paint_path(path, c).absolute().top(0).left(0).size_full();
    const band = div().relative().flex_none().w(W).h(H);
    for (const e of edges.slice().sort((a, b) => a.lit - b.lit)) { // lit ones on top
      const a = pc(centre(e.from, n, size.node, W)), b = pc(centre(e.to, m, size.node, W));
      const p = PathBuilder.stroke(e.lit ? 2 : 1.5);
      if (!e.lit) p.dash_array([4, 4]);
      band.child(layer(p.move_to(a, "2%").cubic_bezier_to(b, "60%", a, "40%", b, "22%").line_to(b, "84%").build(), e.lit ? color : t.dim));
    }
    for (const to of new Set(edges.map((e) => e.to))) {
      const into = edges.filter((e) => e.to === to), x = centre(to, m, size.node, W), half = 500 / W;
      band.child(layer(PathBuilder.fill().move_to(pc(x - half), "80%").line_to(pc(x + half), "80%").line_to(pc(x), "98%").close().build(), into.every((e) => e.lit) ? color : t.dim));
      if (into.every((e) => e.lit) && into.some((e) => e.flow)) band.child(div().absolute().left(pc(x)).ml(-3).top(0).size(6).rounded(3).bg(t.tone.warning)
        .loop("top", { from: H * 0.55, to: H * 0.8, period: 900 }));
    }
    return h_flex().w_full().flex_none().justify_center().child(band);
  }

  // A plain downward arrow, for rows that wrap. `lit` once what is above it is verified; a dot runs while `flowing`.
  link(lit, flowing, t, on = t.tone.success) {
    const color = lit ? on : t.border;
    return v_flex().items_center().flex_none()
      .child(div().relative().w(8).h(24)
        .child(div().absolute().left(3).top(0).w(2).h(24).bg(color))
        .when(flowing, (x) => x.child(div().absolute().left(1).top(0).size(6).rounded(3).bg(t.tone.warning)
          .loop("top", { from: 0, to: 18, period: 900 }))))
      .child(div().text_size(10).text_color(lit ? on : t.dim).child("▼"));
  }

  delegation(rows, node, t, size) {
    const out = [];
    let above = [];
    waves(rows).forEach((wave, i) => {
      if (i) {
        const lit = above.every(isDone), edges = links(above, wave, rows);
        out.push(edges.length && Math.max(above.length, wave.length) <= size.per ? this.wires(above.length, wave.length, edges, size, t)
          : this.link(lit, lit && wave.some((r) => !isDone(r)), t));
      }
      out.push(h_flex().w_full().flex_none().flex_wrap().justify_center().items_start().gap(GAP).children(wave.map((r) => node(r, wave))));
      above = wave;
    });
    return out;
  }

  // Rows with `after` are merge seats; without one, the lead merges.
  parallel(rows, node, st, t, size) {
    const all = Object.values(rows).sort((a, b) => a.agent_name.localeCompare(b.agent_name));
    const workers = all.filter((r) => !deps(r, rows).length);
    const merges = all.filter((r) => deps(r, rows).length);
    const done = workers.filter(isDone).length;
    const open = done === workers.length;
    const fits = workers.length <= size.per, seats = Math.max(1, merges.length);
    // On one line the barrier is as wide as the workers, so each seat feeds the segment right below it.
    return [
      h_flex().w_full().flex_none().flex_wrap().justify_center().items_start().gap(GAP).children(
        workers.map((r) => fits ? node(r, workers) : v_flex().items_center().child(node(r, workers)).child(this.link(isDone(r), st(r) === "working", t)))),
      ...(fits && workers.length ? [this.wires(workers.length, workers.length, workers.map((r, i) => ({ from: i, to: i, lit: isDone(r) })), size, t)] : []),
      (fits ? v_flex().mx("auto").w(rowWidth(Math.max(1, workers.length), size.node)) : v_flex().w_full().px(8)).flex_none().gap(3)
        .child(h_flex().w_full().h(10).gap(fits ? GAP : 3).children(workers.map((r) =>
          div().flex_1().h(10).rounded(3).bg(isDone(r) ? t.tone.success : t.raised)
            .when(!isDone(r), (x) => x.border_1().border_color(t.border)))))
        .child(div().text_center().text_size(10.5).text_color(open ? t.tone.success : t.dim)
          .child(`barrier ${done}/${workers.length}${open ? " · open" : ""}`)),
      seats <= size.per ? this.wires(1, seats, Array.from({ length: seats }, (_, to) => ({ from: 0, to, lit: open, flow: Boolean(merges[to]) && !isDone(merges[to]) })), size, t)
        : h_flex().w_full().flex_none().justify_center().child(this.link(open, open && merges.some((r) => !isDone(r)), t)),
      h_flex().w_full().flex_none().flex_wrap().justify_center().gap(GAP).children(merges.length
        ? merges.map((r) => node(r, merges))
        : [v_flex().items_center().gap(3).when(!open, (x) => x.opacity(0.5))
          .child(div().size(40).rounded(20).bg(t.raised).border_2().border_color(open ? t.accent : t.border)
            .flex().items_center().justify_center().child("◆"))
          .child(div().text_size(11).child("lead merges"))]),
    ];
  }

  leadBadge(now, t) {
    return div().size(40).flex_none().rounded(20).bg(t.raised).border_2()
      .border_color(now >= 4 ? t.tone.success : now === 3 ? t.accent : t.border)
      .flex().items_center().justify_center().child(now >= 4 ? "✓" : "◆");
  }

  // Seats around the lead. Critiques are relayed through the lead, so dots run on the spokes.
  brainstorm(rows, node, t, size) {
    const { compact } = size;
    const all = Object.values(rows).sort((a, b) => a.agent_name.localeCompare(b.agent_name));
    const now = phase(all);
    const active = all.filter((r) => !excluded(r) && r.state !== "lost");
    // passed but nobody recorded it: skipped (R2 when the seats agreed after R1)
    const skipped = (i) => i < now && !active.some((r) => recorded(r, PHASES[i][0]));
    const timeline = h_flex().w_full().flex_none().justify_center().items_start().gap(4).children(
      PHASES.map(([, label, name], i) => v_flex().when(!compact, (x) => x.w(82)).items_center().gap(3).when(skipped(i), (x) => x.opacity(0.45))
        .child(div().relative().size(30)
          .when(i === now, (x) => x.child(div().absolute().left(0).top(0).size(30).rounded(15).bg(tint(t.tone.warning, "40"))))
          .child(div().absolute().left(3).top(3).size(24).rounded(12).border_2()
            .border_color(skipped(i) ? t.dim : i < now ? t.tone.success : i === now ? t.tone.warning : t.border).bg(i < now && !skipped(i) ? t.tone.success : t.raised)
            .text_color(i < now && !skipped(i) ? t.background : t.foreground).text_size(10).font_bold()
            .flex().items_center().justify_center().child(label)))
        .when(!compact, (x) => x.child(div().w(82).text_center().text_size(10).text_color(i === now ? t.foreground : t.muted).child(skipped(i) ? "skipped" : name)))));
    // Too narrow for the ring: the lead on top, the seats in rows below. The header names the round.
    if (compact) return [timeline, h_flex().w_full().flex_none().justify_center().child(this.leadBadge(now, t)),
      ...(all.length <= size.per ? [this.wires(1, all.length, all.map((r, to) => ({ from: 0, to, lit: now < 4 && active.includes(r) })), size, t, now === 3 ? t.accent : t.tone.warning)] : []),
      h_flex().w_full().flex_none().flex_wrap().justify_center().items_start().gap(GAP).children(all.map((r) => node(r)))];

    const W = 340, H = 300, cx = W / 2, cy = H / 2, radius = 108;
    const relaying = now === 1 || now === 2 || now === 3;
    const spots = all.map((r, i) => {
      const a = (2 * Math.PI * i) / all.length - Math.PI / 2;
      return { r, x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
    });
    const ring = div().relative().flex_none().w(W).h(H);
    for (const { r, x, y } of spots) {
      if (excluded(r) || r.state === "lost") continue;
      // the spoke, from the lead's edge to the seat's box (avatar, name and role label)
      const [ex, ey] = enter(cx, cy, x, y, { left: x - 36, right: x + 36, top: y - 30, bottom: y + (r.role ? 64 : 44) });
      const far = Math.hypot(ex - cx, ey - cy), sx = cx + ((ex - cx) * 24) / far, sy = cy + ((ey - cy) * 24) / far;
      if (far < 30) continue;
      const live = relaying ? (now === 3 ? t.accent : t.tone.warning) : null, px = (v) => `${(v / W) * 100}%`, py = (v) => `${(v / H) * 100}%`;
      const path = PathBuilder.stroke(1.5);
      if (!live) path.dash_array([4, 4]);
      ring.child(window.paint_path(path.move_to(px(sx), py(sy)).line_to(px(ex), py(ey)).build(), live ? tint(live, "80") : t.dim).absolute().top(0).left(0).size_full());
      if (live) ring.child(div().absolute().size(6).rounded(3).bg(live)
        .loop("left", { from: ex - 3, to: sx - 3, period: 1100 })
        .loop("top", { from: ey - 3, to: sy - 3, period: 1100 }));
    }
    ring.child(this.leadBadge(now, t).absolute().left(cx - 20).top(cy - 20));
    for (const { r, x, y } of spots) {
      ring.child(div().absolute().left(x - 66).top(y - 26).child(node(r)));
    }
    return [timeline, h_flex().w_full().flex_none().justify_center().child(ring)];
  }

  // A saved team. The lead hands each seat its task; each seat records its result in handoff.md.
  // Seats never talk to each other, so there are no seat-to-seat links. Idle seats are on call (dimmed).
  team(rows, node, st, t, size) {
    const all = Object.values(rows).sort((a, b) => a.agent_name.localeCompare(b.agent_name));
    const active = (r) => ["working", "blocked", "check"].includes(st(r));
    const n = all.length, fits = n > 0 && n <= size.per;
    const wire = (down) => this.wires(down ? 1 : n, n, all.map((r, i) => ({ from: down ? 0 : i, to: i, lit: active(r), flow: down && st(r) === "working" })), size, t, t.accent);
    return [
      h_flex().w_full().flex_none().justify_center().child(v_flex().items_center().gap(3)
        .child(div().size(40).rounded(20).bg(t.raised).border_2().border_color(all.some(active) ? t.accent : t.border)
          .flex().items_center().justify_center().child("◆"))
        .child(div().text_size(11).child("lead"))
        .child(div().px(7).rounded(8).bg(t.raised).border_1().border_color(t.border).text_size(9.5).text_color(t.muted).child("you"))),
      ...(fits ? [wire(true)] : []),
      h_flex().w_full().flex_none().flex_wrap().justify_center().items_start().gap(GAP).children(all.map((r) => fits ? node(r)
        : v_flex().items_center().child(this.link(active(r), st(r) === "working", t, t.accent)).child(node(r)).child(this.link(active(r), false, t, t.accent)))),
      ...(fits ? [wire(false)] : []),
      div().flex_none().px(8).py(5).mx(8).rounded(6).bg(t.raised).border_1().border_color(t.border)
        .text_center().text_size(10.5).text_color(t.muted).whitespace_normal().child("handoff.md · shared project state"),
    ];
  }

  render() {
    const t = { ...theme(), tone: tones(theme().background) };
    const size = sizes(this.width), { compact, node: nodeW } = size;
    const root = v_flex().id("batch-plan").size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(12);
    // The pane's own width (window px) decides the layout; redraw only when the layout changes.
    const frame = () => div().id("bp-x").size_full().overflow_x_hidden().on_size_change((size, cx) => {
      const width = size.width / (settings()?.zoom || 1), was = sizes(this.width), now = sizes(width);
      this.width = width;
      if (now.compact !== was.compact || now.per !== was.per) cx.notify();
    });
    const rows = this.data?.rows;
    if (!rows) return frame().child(root.p(14).child(div().whitespace_normal().text_color(t.muted).child(this.err || "Loading…")));

    const live = {};
    // Hidden seats are sub-agents: they are only in terminals(), not in agents().
    for (const k of terminals()) if (k.state === "live") live[k.address] = { ...k, status: k.status === "error" ? "blocked" : k.status };
    for (const a of agents()) live[a.address] = a;
    const all = Object.values(rows);
    const st = (r) => status(r, live[r.terminal]);
    const done = all.filter(isDone).length;
    const peek = (r) => (_e, _cx) => { if (live[r.terminal]) run("terminal.peek", { terminal: r.terminal }); };

    const node = (r, peers = all) => v_flex().id(`n-${r.agent_name}`).w(nodeW).items_center().gap(3).cursor_pointer().on_click(peek(r))
      .when(st(r) === "pending" || (this.data.mode === "team" && st(r) === "idle"), (x) => x.opacity(0.5))
      .when(st(r) === "excluded", (x) => x.opacity(0.35))
      .child(this.avatar(r, st(r), live[r.terminal], t))
      .child(div().w(nodeW).text_center().truncate().text_size(11).child(r.agent_name))
      // same height with or without a role, so the connectors below start at one level
      .when(!r.role && peers.some((o) => o.role), (x) => x.child(div().h(18)))
      .when(Boolean(r.role), (x) => x.child(div().h(18).max_w(nodeW).truncate().px(7).rounded(8).bg(t.raised).border_1().border_color(t.border)
        .text_size(9.5).text_color(t.muted).child(r.role)));

    const mode = this.data.mode ?? (all.some((r) => r.round) ? "brainstorm" : "delegation");
    const flow = mode === "brainstorm" ? this.brainstorm(rows, node, t, size)
      : mode === "parallel" ? this.parallel(rows, node, st, t, size)
      : mode === "team" ? this.team(rows, node, st, t, size)
      : this.delegation(rows, node, t, size);
    const now = phase(all);
    const running = all.filter((r) => ["working", "blocked", "check"].includes(st(r))).length;
    const summary = mode === "team" ? `${running} running · ${all.length} seats`
      : mode !== "brainstorm" ? `${done}/${all.length} verified`
      : now >= PHASES.length ? "synthesis reported" : `${PHASES[now][1]} · ${PHASES[now][2]}`;

    const pill = (s) => {
      const [glyph, tone, label] = look(s), color = t.tone[tone];
      return div().flex_none().px(8).py(1).rounded(999).text_size(10.5).font_semibold()
        .bg(color ? tint(color, "26") : t.raised).text_color(color ?? t.muted).child(`${glyph} ${label}`);
    };
    const item = (r) => {
      const s = st(r);
      const waiting = s !== "pending" ? [] : names(r).filter((n) => !rows[n] || !isDone(rows[n])).map((n) => rows[n] ? n : `${n} (no such row)`);
      const meta = [r.role, r.tier, r.model || r.harness, mode === "team" && (r.session_id ? "session saved" : "no session yet"), r.round && s !== "excluded" && `${r.round} done`, waiting.length && `waits for ${waiting.join(", ")}`]
        .filter(Boolean).join(" · ");
      return h_flex().id(`i-${r.agent_name}`).items_start().gap(8).px(8).py(6).rounded(6).flex_none().cursor_pointer()
        .hover((x) => x.bg(t.hover)).on_click(peek(r))
        .child(v_flex().flex_1().min_w(0).gap(2)
          .child(div().whitespace_normal().child(`${r.agent_name}  ${r.task ?? ""}`))
          .child(div().whitespace_normal().text_size(11).text_color(t.muted).child(meta))
          .when(compact, (x) => x.child(h_flex().child(pill(s)))))
        .when(!compact, (x) => x.child(pill(s)));
    };
    const needs = attention(all, st, mode);
    const callout = v_flex().flex_none().mx(10).mt(10).px(10).py(7).gap(3).rounded(6).children(needs.map(([s, who]) =>
      div().whitespace_normal().text_color(t.tone[look(s)[1]]).child(`${look(s)[0]} ${who.length} ${look(s)[2]}: ${who.join(", ")}`)))
      .bg(tint(t.tone[look(needs[0]?.[0])[1]] ?? t.raised, "1f"));

    const body = root
      .child(v_flex().flex_none().px(14).py(10).gap(7).border_b(1).border_color(t.border)
        .child((compact ? v_flex().gap(2) : h_flex().gap(8))
          .child(div().when(!compact, (x) => x.flex_1()).min_w(0).truncate().font_semibold().child(`${mode} · ${this.data.batch_id ?? "batch"}`))
          .child(div().flex_none().text_color(t.muted).whitespace_normal().child(summary)))
        .when(mode !== "brainstorm" && mode !== "team", (x) => x.child(h_flex().w_full().h(6).gap(2).children(
          all.map((r) => ({ r, s: st(r) })).sort((a, b) => (b.s === "done") - (a.s === "done")).map(({ s }) =>
            div().flex_1().h(6).rounded(3).bg(t.tone[look(s)[1]] ?? t.raised))))))
      .when(needs.length > 0, (x) => x.child(callout))
      .child(v_flex().id("bp-scroll").flex_1().min_h(0).overflow_y_scrollbar().p(10).gap(4)
        .children(flow)
        .child(div().flex_none().h(1).my(8).bg(t.border))
        .children(byUrgency(all, st).map(item)))
      .when(Boolean(this.err), (x) => x.child(div().flex_none().px(14).py(8).text_color(t.tone.danger).whitespace_normal().child(`⚠ ${this.err}`)));
    return frame().child(body);
  }
}

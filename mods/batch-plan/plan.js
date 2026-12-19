// Pure logic for the batch-plan pane: no imports, so node can test it (bin/test_plan_logic.mjs).
export const names = (row) => String(row.after ?? "").split(",").map((s) => s.trim()).filter(Boolean);
export const deps = (row, rows) => names(row).filter((n) => rows[n]);

// Rows grouped by depth in the `after` graph. `seen` stops a dependency cycle from recursing forever.
export function waves(rows) {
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

export const PHASES = [["r0", "R0", "independent drafts"], ["r1", "R1", "cross-critique"], ["r2", "R2", "decision, if split"], ["synthesis", "Σ", "synthesis"]];
export const excluded = (row) => String(row.round ?? "").startsWith("excluded") || String(row.state ?? "").startsWith("excluded");
const phaseIndex = (k) => PHASES.findIndex(([p]) => p === k);
// Did this seat complete phase k? Ledgers from before `rounds` existed only have the latest round, so earlier ones count as done.
export const recorded = (row, k) => (Array.isArray(row.rounds) ? row.rounds.includes(k) : phaseIndex(k) <= phaseIndex(row.round));
// Index of the phase in progress: one past the last round every active seat completed (4 = all done).
export const phase = (all) => {
  const active = all.filter((r) => !excluded(r) && r.state !== "lost");
  return active.length ? 1 + Math.min(...active.map((r) => phaseIndex(r.round))) : 0;
};

export const isDone = (row) => Boolean(row.verified) || row.state === "merged";

// What to draw: the ledger wins for verified/lost/excluded, else the live agent status, else the ledger state.
// A seat that says done/idle but is not verified is "check", never done (delegation §2).
export function status(row, live) {
  if (isDone(row) || row.round === "synthesis") return "done"; // a brainstorm seat has nothing left to verify
  if (row.state === "lost") return "lost";
  if (excluded(row)) return "excluded";
  const s = live?.status;
  if (s === "working" || s === "blocked") return s;
  if (s === "done" || (s === "idle" && row.state !== "pending") || row.state === "done") return "check";
  return row.state || "pending";
}

// status: [glyph, tone, label]. A null tone is drawn in the theme's muted colour.
export const LOOK = {
  blocked: ["!", "danger", "blocked"], lost: ["✗", "danger", "lost"], check: ["?", "note", "awaiting check"],
  working: ["●", "warning", "working"], idle: ["◌", null, "idle"], pending: ["○", null, "pending"],
  done: ["✓", "success", "done"], excluded: ["–", null, "excluded"],
};
export const look = (s) => LOOK[s] ?? ["○", null, s];

// Most urgent first (the order of LOOK), then by name.
const ORDER = Object.keys(LOOK);
const rank = (s) => (ORDER.includes(s) ? ORDER.indexOf(s) : ORDER.indexOf("pending"));
export const byUrgency = (all, st) => all.slice().sort((a, b) => rank(st(a)) - rank(st(b)) || a.agent_name.localeCompare(b.agent_name));

// Seats someone must act on, as [status, names]. A brainstorm seat between rounds is not waiting for a check.
export const attention = (all, st, mode) => ["blocked", "lost", ...(mode === "brainstorm" ? [] : ["check"])]
  .map((s) => [s, all.filter((r) => st(r) === s).map((r) => r.agent_name).sort()]).filter(([, who]) => who.length);

// Fixed tones, because a theme's own done and accent can be nearly the same blue. One set per background.
const DARK = { success: "#6fcf97", warning: "#e5c07b", note: "#c98be0", danger: "#ec7f87" };
const LIGHT = { success: "#176b3a", warning: "#7a4f00", note: "#7a2fa8", danger: "#b3242f" };
export function luminance(hex) {
  const m = /^#([0-9a-f]{6})/i.exec(hex ?? "");
  if (!m) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const tones = (background) => (luminance(background) > 0.3 ? LIGHT : DARK);
export const tint = (c, alpha) => (/^#[0-9a-f]{6}$/i.test(c) ? c + alpha : c);

// Below COMPACT the brainstorm ring does not fit: seats get narrower and the ring becomes rows.
// `per`: how many seats fit side by side (the body has 10 px padding each side; 4 px spare).
export const COMPACT = 380, GAP = 6;
export function sizes(width = 600) {
  const compact = width < COMPACT, node = compact ? 84 : 132;
  return { compact, node, per: Math.max(1, Math.floor((width - 24 + GAP) / (node + GAP))) };
}

// Connectors sit in a band as wide as the wider of the two centred rows they join.
export const rowWidth = (n, node) => n * node + (n - 1) * GAP;
// Centre of seat i of n, in percent of a band `width` wide.
export const centre = (i, n, node, width) => 50 + ((i - (n - 1) / 2) * (node + GAP) * 100) / width;

// Links between two neighbouring waves, from each row's real `after`. A link that skips a wave is left to the list's "waits for".
export const links = (above, below, rows) => below.flatMap((r, to) => deps(r, rows)
  .map((n) => above.indexOf(rows[n])).filter((from) => from >= 0)
  .map((from) => ({ from, to, lit: isDone(above[from]), flow: isDone(above[from]) && !isDone(r) })));

// Where the line from (cx, cy) to (x, y) enters the box, so a spoke stops at a seat's label instead of crossing it.
export function enter(cx, cy, x, y, box) {
  const at = (c, d, lo, hi) => (d === 0 ? (c >= lo && c <= hi ? 0 : 1) : Math.min((lo - c) / d, (hi - c) / d));
  const k = Math.min(1, Math.max(0, at(cx, x - cx, box.left, box.right), at(cy, y - cy, box.top, box.bottom)));
  return [cx + (x - cx) * k, cy + (y - cy) * k];
}

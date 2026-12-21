---
name: herdr-lab-desktop-mods
description: herdr-lab desktop mods and layouts. Use when the user asks to customize, restyle or extend the Herdr app window (herdr-app) - write or clone a mod (gpui-kit JavaScript panel) or layout, rebind keys, add a program entry, install a community layout/mod from herdr.dev, or build usage/quota meters and status widgets. Edits files under ~/.config/herdr-app with the check, status, shot verification loop and the clone-before-edit rule. Not for delegating agents (herdr-lab-desktop).
version: 0.47.0
updated: "2026-12-21"
triggers:
  - customize / restyle / extend the Herdr desktop app
  - write, clone, check or install a herdr-app mod or layout
  - add a usage, quota or context meter to the desktop app
  - make a mod's UI look modern (tabs, switches, colour, collapsible sections) or render rich text in one
requires:
  - herdr-app >= 0.1.13 with a running window (for status and shot)
  - ~/.config/herdr-app/AGENTS.md and herdr.d.ts (the app rewrites them on every start; they are the truth)
  - ../docs-corpus/herdr-desktop/ present (at the herdr-lab root, one level above this skill's real folder)
disable-model-invocation: true
---

# herdr-lab desktop mods

The app's whole interface is files in `~/.config/herdr-app` (`HERDR_APP_HOME` overrides). Edits apply live. Full guide: the installed `AGENTS.md`; offline copy `../docs-corpus/herdr-desktop/installed-AGENTS.md` (may be older than the install, so prefer the live file). API types: `herdr.d.ts` (offline copy in the corpus). Never edit either, the app rewrites them. This file only orders the steps.

## Procedure

1. **Read first.** Live `~/.config/herdr-app/AGENTS.md` and `herdr.d.ts`; `herdr-app commands` for command arguments. Look at the closest shipped mod in `mods/` as the example.
2. **Do not edit shipped files.** Clone, then edit the clone (shipped layouts/mods are replaced on every start; an edited one is moved to `<name>-edited`):

   ```sh
   herdr-app do mod.clone '{"name":"workspace-status","as":"my-status"}'
   herdr-app do layout.clone '{"name":"main","as":"my-layout"}'   # also switches to it
   ```

   A cloned layout still points at the old mod: change its `content.mod` to the clone.
3. **Write the smallest mod that does the thing.** `mods/<name>/main.js` (default-exported `View` class) + `mod.json` (`{"place":"none"}` unless it should dock). Hard rules from the guide: no HTML/CSS/DOM/Node/`setTimeout`; never keep a `cx` past its callback; poll only for data, with `cx.timer.every`; animate with `.frames`/`.loop`/`.spin`, not redraw timers; use `theme()` colors; keep top-level side effects out of the module.
4. **Verify, every time:**

   ```sh
   herdr-app check ~/.config/herdr-app/mods/<name>   # exits nonzero with the exact error
   herdr-app status                                  # errors[] must be empty
   herdr-app shot /tmp/<name>.png                    # then LOOK at the picture
   ```

   `check` renders once; it does not run later async states. A working screen is not proof the edit worked (a broken save keeps the old version). Do not claim a visual check you did not make.

   **Screenshots: `herdr-app shot` only.** It saves just the Herdr window frame. Never use `spectacle`, `grim`, `import` or any other full-screen capture: they grab the whole desktop, other apps and private pages included. If one slips through, delete the file at once and tell the user. Save shots in the session scratchpad, delete any in the project (`Screenshot_*.png`, `*.webm`), and never commit them. Wait 3-5 s after a change before shooting (live panes re-read their file about every 1.5 s). You cannot scroll or click a pane, so to see a lower part write a short spec holding just that part. Opening a pane again (e.g. `sidecard show`) adds a second pane: rewrite the file the open one reads instead.
5. **Change only what was asked.** No edits to other mods, settings or keys.
6. **Escape hatch to tell the user about:** `ctrl-alt-shift-escape` resets layout and keys to the default.
7. **Do not automate the real display** with pointer/key tools. So interactions (clicks, toggles, typing) are untested by you: list them for the user to click through, and say which handlers you left unchanged on purpose.

## Making a mod look good (lessons from the sidecard mod)

The type declarations hold the API (`grep -n 'export const Tabs' ~/.config/herdr-app/gpui-kit.d.ts`); these are the things they do not make obvious.

- **`gpui-base` components are headless** (Tabs, Tab, Switch, Checkbox, Radio, Progress, Accordion, Select, Popover…): they give the role, state and keyboard, never the picture. Draw the track, thumb, box or chevron yourself, and read each doc comment first (e.g. `Progress` needs a `ProgressTrack` and `ProgressIndicator`; `Select` leaves focus handles and arrow keys to you). A control you swap in without being able to click it is a regression risk: add primitives for new options, and leave working `on_click` handlers alone.
- **You cannot add Rust crates from a mod.** A mod only sees `gpui-kit`, `gpui-base` and `herdr`; libraries such as gpui-component matter only if Herdr itself adopts them. No design templates exist for gpui-kit or gpui-base; the references are gpui-component's docs and story gallery.
- **Colour:** `theme()` returns colours only (no spacing or radius tokens), and its accent can be a near-white slate, so an accent-only UI looks grey. Keep a small fixed palette of semantic tones (info, success, warning, danger, note) for callouts, badges, bars and selection. Tints are `#rrggbbaa` strings: append alpha to a six-digit hex and fall back to the plain colour otherwise. Keep a local spacing and radius scale for consistency.
- **Look that worked:** underlined tabs; tinted callouts with an icon; status words in tables (ok, failed, pending…) as coloured pills with a tinted header and faint row stripes; a coloured bar beside section titles; a filled primary button; a tinted selected option; sections that fold; green at 100% on progress.
- **Motion:** `.transition(prop, {duration, easing})` works on `opacity`, `width`, `height`, `left` and `top` only (a sliding switch thumb, a growing bar). Nothing animates a content swap.
- **Text:** `TextView.markdown` gives headers, lists, quotes, strike, code and links; underline has no syntax (map your own marker to `<u>`). Bold and italic showed as regular weight until the root set a font that has those faces (`.font_family("Noto Sans")` here), so test them in a shot. Use separate id prefixes for html and markdown views and keep ids stable: a reused id carried the other kind's state and one table row showed raw backticks.
- **Untrusted text in a markdown view is an injection surface** (raw HTML, remote images, `javascript:` links). Sanitise in a pure module: entities (`&lt;`, `&#33;`), never backslashes, which input can cancel; break `](` to non-http targets and `]:` without deleting text (deleting joins neighbours into a new link); leave only one-line code spans alone; if any span is ambiguous (newline, `|`, escaped backtick) escape the whole string. Add tests with hostile strings.
- **Test logic outside the app:** `main.js` cannot be imported by `node` (it imports the runtime), so put pure logic in a sibling file with no imports and test it with a small `node` script. An installer that copies the whole mod folder picks it up.
- **Table columns:** size them from content (strip markup, count code wider), not equal `flex_1`, or an index column gets as wide as the text.

## Installing someone else's layout or mod

(`herdr.dev/layouts/<owner>/<name>`, `herdr.dev/mods/<owner>/<name>`, or a GitHub folder.) Follow the guide's six steps. Agent-relevant parts:

- Read `RECIPE.md` and **every file** before copying anything. These are trusted JavaScript with command and network access.
- Tell the user up front if the mod reaches the network, runs programs (`exec`, `hc`) or reads files outside its folder, and wait for a go.
- Copy layout → `layouts/`, mods → `mods/`; leave `RECIPE.md`/`preview.png` out; never overwrite (rename on clash, including the `mod` names inside the layout).
- Merge a mod's `keys.json`; ask before replacing a key the user already uses.
- `herdr-app check` each mod; for a layout, `layout.switch {name}`. `ctrl-shift-l` switches back; deleting the files removes it.

## Usage and context meters

Checked 2026-11-09: no shipped desktop mod shows provider quota or context meters. Building one is a **new mod**:

- Data source: reuse a cache some other tool already writes (`exec`/`readTextFile`), or call the provider API with `fetch`.
- Placement: a clone of `workspace-status` (status bar) or the `pane` header mod (per-pane meter). Per-agent identity comes from `agents()`/`panes()`; match meters to terminals by `terminal` address.
- Poll gently (`cx.timer.every` ≥ 30 s for quota); never poll live Herdr data, `render` already re-runs on it.
- Before building, search herdr.dev/gallery (`?type=mods`) and the `herdr-mod` GitHub topic for an existing one, then follow the install rules above.

## Sharing a mod

Public GitHub repo with the folder, a `RECIPE.md` written from the real files (regions, behaviour per agent status, built-from, watch-out, done-when), a `preview.png`, and the topic `herdr-mod` / `herdr-layout`. Only on the user's request.

Drift rule: do not restate the gpui-kit or `herdr` module API here; point to the `.d.ts` files.

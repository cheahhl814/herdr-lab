# herdr-lab-desktop-mods

**Skill name**: `herdr-lab-desktop-mods` · **Version**: 0.45.0 · **Type**: agent skill (workflow-only)

Customize the Herdr desktop app by editing files under `~/.config/herdr-app`: write or clone mods and layouts, install community ones, verify with `check` → `status` → `shot`, build meters such as quota usage, and make mod UIs look modern (headless components, colour, motion, safe rich text).

> This is a **sub-skill** of [herdr-lab](https://github.com/cheahhl814/herdr-lab). It has its own frontmatter and can be symlinked on its own. It targets the **Herdr desktop app** (`herdr-app` + `herdr-core`/`hc`).

## When it fires

```text
- customize / restyle / extend the Herdr desktop app
- write, clone, check or install a herdr-app mod or layout
- add a usage, quota or context meter to the desktop app
- make a mod's UI look modern or render rich text in one
```

## Sources

Offline copies live in `../docs-corpus/herdr-desktop/` (see its provenance table in [docs-corpus/README.md](../docs-corpus/README.md)). Live manuals: `hc --skill`, `herdr-app --skill`, `herdr-app commands`, the guide installed in `~/.config/herdr-app`.

## Install

```bash
ln -sf "$(pwd)/herdr-lab/desktop-mods" ~/.agents/skills/herdr-lab-desktop-mods
```

## License

MIT, see [LICENSE](../LICENSE).

# docs-corpus — offline documentation snapshots for herdr-lab

Offline Markdown snapshots of upstream docs so agents consult real flags instead of
hallucinating them. Regenerate captures rather than hand-editing them.

Two provenance tiers:
- **Source 1 — verbatim captures:** `hc` / `herdr-app` `--help`, `--skill`, `commands`, `status`, plus the installed `~/.config/herdr-app/AGENTS.md` and `herdr.d.ts` (captured 2026-11-09 from herdr-app 0.1.13 / hc 0.1.18; `$HOME` genericized). Authoritative for that version.
- **Source 2 — online docs** (`herdr-desktop/online-docs/`): `herdrdev/herdr-app` and `herdrdev/herdr-core` (`master`) README, AGENTS, CHANGELOG, `docs/*.md`, the shipped `herdr-core` SKILL, and text from herdr.dev/guide and /core. May be newer or older than the installed binary. The 789 KB `gpui-kit.d.ts` is deliberately not copied; read it live beside `AGENTS.md`.

## Layout

```
docs-corpus/
├── README.md               this index
└── herdr-desktop/          Herdr desktop app (herdr-app + herdr-core `hc`)
    ├── help-hc.md, help-herdr-app.md, hc-skill.md, herdr-app-skill.md,
    │   herdr-app-commands.md, status.md   verbatim captures (source 1)
    ├── installed-AGENTS.md, herdr.d.ts    the app's own interface guide and API types
    └── online-docs/{app,core,herdr.dev}/  upstream repo docs (source 2)
```

Local edits to the copies: relative links in `online-docs/{app,core}/*.md` were repointed to the flattened file names (or upstream URLs), and one image example in `installed-AGENTS.md` was reworded so it is not read as a link. Re-apply after recapturing.

No harness or provider docs are kept here: run the local `<harness> --help`.

# CLAUDE.md

**EIXO DO MAL** — a DOS text-mode "world domination" strategy sim: 16-color VGA palette, vendored IBM VGA bitmap font, letterboxed 640–800×400 text canvas, fully keyboard-driven. No build step, no framework, no package.json. External CDNs: Firebase (online multiplayer only) + Twemoji (flag icons).

## File map

```
index.html          — markup + 2 small inline scripts: canvas fit/scale (80–100 cols
                       tracking window aspect ratio) and the theme picker
                       (root location required by GitHub Pages)
css/styles.css      — 16-color VGA palette tokens, fixed canvas + letterbox, 4 themes
                       (DOS Blue / VS Code Dark / Sepia / Modern Terminal), DOS chrome
fonts/              — vendored Web437 IBM VGA 8x16 bitmap font (+ ATTRIBUTION.md)
js/                 — 10 scripts, one per layer: config, economy, combat, ai, actions,
                       keynav, render, tabs, screens, multiplayer
img/                — attack-cinema overlays + nuke flash (JS-set backgrounds)
tests/tests.html    — 27-case browser smoke suite (+ ci-run-tests.mjs, CI-only Playwright runner)
.github/workflows/tests.yml — CI: node --check on js/*.js + headless test run on push/PR
```

- Scripts load in order `config → economy → combat → ai → actions → keynav → render → tabs → screens → multiplayer`, sharing ONE global scope — no `import/export`, no bundler. `H` is `const H={}` in config.js, accreted via `Object.assign(H,{...})` in economy.js and actions.js. The bootstrap call at the end of screens.js must stay last among UI scripts (multiplayer.js loads after purely for its override hooks).
- **Never use a leading-slash absolute path** — it breaks only on the GitHub Pages subpath (`/eixo-do-mal/`). CSS `url()` uses `../img/…` / `../fonts/…` (stylesheet-relative); JS-set `backgroundImage` uses `img/…` (document-relative). Don't mix them up.

## Commands

- **Run:** `python3 -m http.server 8080` → http://localhost:8080/ (flags render blank on bare `file://` — CDN fetch blocked)
- **Tests:** http://localhost:8080/tests/tests.html — all 27 green before every commit
- **CI:** `.github/workflows/tests.yml` on every push/PR; fails unless "ALL n TESTS PASSED" appears. Playwright is CI-only — `.gitignore` excludes `node_modules/` + `package*.json`; the repo stays npm-less locally.
- **Manual smoke:** pick a faction, take a few actions, watch EVENT LOG (`L`) + WORLD RANKING (`R`) update
- **Hard-refresh** (Ctrl+Shift+R) after edits — browser caches JS aggressively
- **Cheat:** Konami code (↑↑↓↓←→←→BA) = +9,999 gold for fast-forwarding to late game
- **Live:** https://dennyscottjupiter-spec.github.io/eixo-do-mal/
- **Max 1 concurrent shell/background process** (server, install, test run) at a time — sequence commands, don't parallelize shell spawns.

## Workflow — GitHub issues first

All coding work goes through GitHub issues, UNLESS the user explicitly says to skip issues and code directly.

1. Before coding: reference an existing issue, or create one via `gh issue create` (concise title, short body: problem → approach).
2. Reference it in commits with closing keywords (`fixes #N` / `closes #N`) so merges auto-close it.
3. One issue per coherent change; trivial follow-ups to the same issue don't need a new one.

## Editing conventions

- **State → render, never DOM-first.** Mutate `G`, then call `render()`. Never hand-patch DOM nodes.
- **Player is `P()`** — never hardcode `G.nations[0]`.
- **Win/lose flows through `checkDestroyed` → `checkAll`.** Never set `G.over` directly.
- **Difficulty gates:** use `DCfg()` — never hardcode threshold numbers.
- **Balance numbers live in `CONFIG`** (config.js), not in logic. New building/unit/tech/faction = a CONFIG entry; render loops iterate CONFIG generically.
- **New player action = 3 edits:** `H` handler (actions.js), button with `data-a="key"` in a render function, `spend(n)` gate if it costs an action. View-state-only handlers just update `UI.*` + `render()`.
- **Keyboard and mouse share one dispatch path:** the click delegator and keynav's Enter both call `H[el.dataset.a](p,q)`, so any `[data-a]` button gets arrow-key selection for free. Never wire a key directly to an `H` handler.
- **Attack calls always pass `mode`:** `resolveAttack(att,def,pct,mode)` with `'ground'|'air'|'marine'`.
- **Code style is terse and dense** (single-letter locals, packed one-liners). Match it — do not clean up or reformat existing lines. The DOS text-mode aesthetic (VGA palette tokens, bitmap font, ASCII box-art) is intentional; preserve it.

## Detail rules (path-scoped, auto-load on file touch)

Deep per-file docs live in `.claude/rules/` and load only when Claude works on matching files:

- `gameplay.md` — config/economy/combat/ai/actions internals, balance mechanics, win conditions
- `ui.md` — render/tabs/screens/keynav/styles internals, overlay bookkeeping, canvas/letterbox layout, asset-path bases
- `multiplayer.md` — MP architecture + the critical override-assignment (hoisting) pattern

**Modularity principle for this file:** CLAUDE.md holds only what every session needs — commands, load order, cross-cutting conventions, gotchas. Anything file-specific or rarely needed goes into a path-scoped rule in `.claude/rules/` (with `paths:` frontmatter), not inline here. `@imports` are not de-bloat (they still load at launch) — use rules. Version history lives in git tags (`git tag -n`), not here.

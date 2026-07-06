# EIXO DO MAL — World Domination Terminal

A 2003-style amber-phosphor text terminal strategy game. Six rogue nations, one throne. Build, spy, invade, nuke.

## How to play locally

Run a local server (required for Twemoji flag icons and the TV background image):

```
python3 -m http.server 8080
```

Then open `http://localhost:8080/`. Flags/background render blank on bare `file://` because the CDN asset fetch is blocked.

**Keyboard shortcuts**
- `Enter` — end turn
- `Space` — collect income · `X` — explore land · `1`–`7` — switch tabs · `?` — help
- `↑↑↓↓←→←→BA` (Konami code) — +9,999 gold cheat

## How to deploy to GitHub Pages

1. Push this repo to GitHub.
2. Go to **Settings → Pages → Source** and set the branch to `master` / `main`, folder `/` (root).
3. GitHub Pages will serve `index.html` at `https://<user>.github.io/<repo>/`.

The `.nojekyll` file in this repo tells GitHub Pages to skip Jekyll processing, which keeps asset paths clean.

Live: https://dennyscottjupiter-spec.github.io/eixo-do-mal/

## Testing

Open `http://localhost:8080/tests/tests.html` — a 26-case browser smoke suite that drives the real game in a hidden iframe. All green before every commit. GitHub Actions (`.github/workflows/tests.yml`) runs the same suite headlessly on every push/PR.

## File structure

```
index.html          — markup only; links all JS files (js/) + stylesheet (css/)
css/
  styles.css         — design tokens, layout, widgets, 3 themes, TV frame
js/
  config.js          — CONFIG (balance numbers), state, H stub, DCfg, utils
  economy.js         — incomes/upkeep/econTick + collect/explore/market/loan/repay
  combat.js          — resolveAttack/defPower/scudStrike/spyMission/deployNuke
  ai.js              — AI decision brains (aiMicro/aiMacro/aiConsiderAttack/...)
  actions.js         — win/lose flow, shared build/train/research helpers, turn loop,
                        remaining player action handlers (H)
  render.js          — core in-game rendering, showBlast()/showAttackResult()/playBroadcast()
  tabs.js            — the 7 tab content renderers
  screens.js         — overlays, boot screen, click/keyboard wiring, bootstrap
  multiplayer.js     — Firebase Realtime Database online multiplayer (additive, SP-safe)
img/                 — old-TV.jpg, tv-landcape-new.png, nuclear_blast.jpg, zzz.jpg,
                        air_invasion.jpg, mar_assault.jpg
tests/
  tests.html         — browser smoke-test suite (open at localhost:8080/tests/tests.html)
  ci-run-tests.mjs   — headless Playwright runner for tests.html, used by CI only
.github/workflows/   — GitHub Actions: syntax check + headless test run
.nojekyll            — empty; prevents GitHub Pages Jekyll build
```

Nine JS files under `js/`, no build step, no bundler — plain `<script src>` tags sharing one global scope. `index.html`, `README.md`, `CLAUDE.md`, and config dotfiles stay at the repo root; everything else is foldered by type. See `CLAUDE.md` for the full developer guide.

## Win conditions

| Mode | Condition |
|------|-----------|
| Domination | Ranked #1 + you/allies/vassals ≥ 4 of 6 nations, with at least 1 conquered vassal (or eliminate every rival) |
| Nuclear | Deploy a warhead while ranked #1 |

## Architecture (quick ref)

Nine files map to the 9 layer comments inside them — economy, combat, AI, shared action helpers, player handlers, core rendering, tab rendering, overlays/wiring, and multiplayer. Load order matters: `config → economy → combat → ai → actions → render → tabs → screens → multiplayer`. Read `CLAUDE.md` for the full developer guide.

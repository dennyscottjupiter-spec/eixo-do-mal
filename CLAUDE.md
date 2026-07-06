# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**EIXO DO MAL** is a 2003-style amber-phosphor terminal strategy game ("world domination" sim). No build step, no framework, no package.json. Firebase CDN is the only external dependency (online multiplayer only).

```
index.html          — markup only; links all JS files (js/) + stylesheet (css/)
css/styles.css      — design tokens, layout, widgets, 3 themes, TV frame, blink (~370 lines)
js/config.js        — Layer 1: CONFIG (balance numbers), state, H stub, DCfg, utils, accessors
js/economy.js       — Layer 2: incomes/upkeep/econTick + H: collect/explore/market/loan/repay
js/combat.js        — Layer 3: resolveAttack/defPower/scudStrike/spyMission/deployNuke
js/ai.js            — Layer 5: aiMicro/aiMacro/aiConsiderAttack/aiDiplomacy/aiNukeStep
js/actions.js       — Layer 4+6: checkAll/win-lose, doBuild/doTrain helpers, spend/afterAction/
                       endTurn(Resolve), remaining H handlers (build/train/attack/diplo/tech/…)
js/render.js        — Layer 7: core in-game rendering + showBlast()/playBroadcast()
js/tabs.js          — Layer 7b: the 7 tab content renderers (renderTabBuild…Diplo) + dispatcher
js/screens.js       — Layer 8: overlays, boot screen, click/keyboard, bootstrap (stays last UI script)
js/multiplayer.js   — Layer 9: Firebase Realtime Database online MP (additive, SP-safe, loads last)
img/                — old-TV.jpg/tv-landcape-new.png (TV frame), nuclear_blast.jpg (nuke flash),
                       zzz.jpg/air_invasion.jpg/mar_assault.jpg (attack-cinema overlays)
tests/tests.html    — browser smoke-test suite; open at localhost:8080/tests/tests.html
tests/ci-run-tests.mjs — headless Playwright runner for tests.html; used only by CI
.github/workflows/tests.yml — GitHub Actions: syntax check + headless test run on push/PR
.gitignore          — excludes node_modules/ + package*.json (CI-only, repo stays npm-less)
FIREBASE-SETUP.md   — 5-min guide to wire up Firebase for online play
.nojekyll           — empty; prevents GitHub Pages Jekyll build
```

`index.html`, `README.md`, `CLAUDE.md`, `.gitignore`, and `.nojekyll` stay at the repo root (GitHub Pages serves root `index.html`; GitHub renders root `README.md`; Claude Code auto-loads root `CLAUDE.md`). Everything else lives in `css/`, `js/`, `img/`, or `tests/`. All paths are root-relative so the game works identically on `localhost`, `file://`, and the GitHub Pages project subpath (`/eixo-do-mal/`) — **never use a leading-slash absolute path** anywhere in this repo, it would break only on Pages.

⚠️ **Two different relative bases, don't mix them up:** CSS `url()` in `css/styles.css` resolves relative to that *stylesheet's own folder*, so images are `../img/name.jpg`. The `backgroundImage` set from JS in `js/render.js` (`showAttackResult`'s `IMG` map) resolves relative to the *document* (`index.html` at root), so those paths are plain `img/name.jpg` — no `../`. Adding buildings/images that reference assets: pick the right prefix for where the reference actually lives.

Scripts load in order `config.js → economy.js → combat.js → ai.js → actions.js → render.js → tabs.js → screens.js → multiplayer.js` (all under `js/`) and share one global scope — no `import/export`, no bundler. `H` is declared as `const H={}` in config.js and accreted via `Object.assign(H,{...})` in economy.js and actions.js (config.js loads first, so `H` always exists when those run). The bootstrap `applyTheme(); UI.broadcast=…; render();` call is at the end of `screens.js` — screens.js must stay the last **UI** script (multiplayer.js loads after it purely for its override hooks).

## Running / testing

- **Run with a local server** (required for Twemoji flag images and the TV background): `python3 -m http.server 8080` then open `http://localhost:8080/`. Flags are blank on bare `file://` because the CDN asset fetch is blocked.
- **Automated tests:** open `http://localhost:8080/tests/tests.html` — 26 cases covering every core action path (build, train, attack, diplo, endTurn, spend, MP guard) plus regression coverage for every v4.3.0+ fix (news-cap, diplo gold-loss, explore cost, turret cap, SCUD, resolveAttack stats shape, vassalize, IMF austerity, wipeout message, over-capacity message, theme cycling, attack overlay). All must be green before committing. The suite loads the real game via `../index.html` in a hidden iframe and drives `H` handlers directly against live state.
- **CI:** `.github/workflows/tests.yml` runs on every push/PR — a `syntax` job (`node --check` on every file in `js/*.js`) followed by a `browser` job that installs Playwright (CI-only dependency, never committed locally — see `.gitignore`), serves the repo, and runs `tests/ci-run-tests.mjs` against `tests/tests.html` headless. Fails the build on any ❌ or if "ALL n TESTS PASSED" doesn't appear.
- **Verify a change manually:** pick a faction, take a few actions, watch the EVENT LOG + WORLD RANKING update.
- **Hard-refresh** (Ctrl+Shift+R) after edits — the browser caches JS aggressively.
- **Cheats for testing:** Konami code (↑↑↓↓←→←→BA) grants +9,999 gold. Useful for fast-forwarding to late-game states (nukes, coalition). Other shortcuts: Space=Collect, X=Explore, 1–7=tabs, Enter=End Turn, ?=Help, Esc=close overlay.
- **GitHub Pages live URL:** https://dennyscottjupiter-spec.github.io/eixo-do-mal/

## Architecture

The nine JS files map to the 9 layer comments inside them (one or two files per layer). Read layers top-to-bottom — each builds on the last.

### config.js — Layer 1
`CONFIG` holds **every** balance number (buildings, units, factions, techs, AI profiles, **difficulty levels**, `diploCost`). Tune gameplay here, not in logic. `G` is the single source of truth (one mutable game-state object); `UI` holds view-only state (`tab`, `attackTarget`, `difficulty`, `broadcast`). `newNation()` / `initGame()` build `G`.

**Difficulty system:** `CONFIG.difficulty` has four entries (`easy`, `medium`, `hard`, `extreme`). Each entry has: `label`, `aiStart` (multiplier on rival starting gold+army — *player untouched*), `playerBonus` (head-start on easy only), `coalition` (streak threshold or `false`), `atkGrace` (turns before AI attacks), `aiAtk` (attack probability), `aiBudget` (decision count), `blurb`. In engine.js, `DCfg()` returns the current difficulty config; `G.difficulty` stores it. `UI.difficulty` is set on the start screen and written to `G.difficulty` in `initGame`.

**Faction pool is 12** (iran, iraq, northkorea, cuba, libya, syria, brazil, usa, russia, china, netherlands, pakistan) but each game seats exactly **6** (player + 5 random rivals via `others.slice(0,5)`). Every faction entry has: `flag`, `bonus`, `tip` (one-liner shown on the start screen), and one wired bonus key (`gold`, `oil`, `pop`, `atk`, `def`, `spyCost`, or `trainCost`). Only these 7 keys are wired in engine calculations — new factions must use only them.
- `trainCost` (multiplier <1 = cheaper): applied in `unitGoldCost()` (engine.js) to infantry/tank/jet/marine batch cost. Example: China `trainCost:0.85` → 15% off all combat-unit training.

**Units** (8 total in `CONFIG.units`): infantry, tank, jet, spy, turret, marine, scud, warhead.
- `marine` — amphibious elite troops (atk 3, def 3, batch 5, 90g). Used by the Marine Assault attack mode which bypasses half of the defender's turret/bunker fortifications. Counts toward `troopCap` (barracks cap) same as infantry/tank/jet.
- `turret` — capped at 1 per acre of land (`turretCap = n=>n.land`, config.js). Applies to AI too.
- `scud` — 900g (raised from 500 to curb building-razing cost-efficiency); increments the target's `hitThisCycle` on impact.

**EXPLORE cost:** `50 + land*2` gold + 1 action (was free — a former infinite-land exploit). Yield still diminishes with land size.

**Vassalize:** works whenever target `score < 25%` of yours, **regardless of war status** (previously required an active war, which could soft-lock the Domination path against defensive AIs that always sue for peace before dropping that low).

**Diplomacy costs:** `CONFIG.diploCost = { ally:300, peace:200 }` — gold envoy fee deducted before the action spend(1). Show in button labels.

**IMF state:** `G.imfRate` (starts 0.08, drifts 0.04–0.16 each turn); `n.debt` on each nation (only player debt is ever non-zero). `score()` subtracts `n.debt` so borrowed gold can't fake a win. **Austerity:** if `P().debt > incomes(P()).gold*2` for 3 consecutive turns (`G.imfStress` counter), the IMF seizes 30% of gold toward debt and spikes the rate to 16%.

**Turn news buffer:** `G.turnEvents` is reset to `[]` at the top of `endTurnResolve()` and every `log()` call appends to it. `pickHeadlines(G.turnEvents)` (actions.js) curates the broadcast reel from it — immune to `G.log`'s 200-entry cap, unlike the old `G.log.slice()` approach it replaced. Picks 3–7 headlines per turn: up to 3 about the player + up to 4 about rivals, prioritized nuke > war > diplo > spy/intel > eco, deduped by text, with synthetic fillers (rank report, strongest rival, IMF/markets blurb) so quiet turns still get a reel.

**Multiplayer state:** `G.activeSeat` (int, defaults 0) — which seat's turn it is; `G._ver` / `G._writer` — echo-prevention for Firebase sync.

### economy.js — Layer 2
- **Economy** — `incomes()`, `upkeep()`, `econTick()` run per-nation each turn.
- **IMF loans** — `H.loan(amt)` borrows gold + adds to `P().debt`; `H.repay(amt|'all')` pays down; `endTurnResolve` (actions.js) accrues compound interest on debt and drifts `G.imfRate`.
- Also owns `H.collect`, `H.explore`, `H.market` (appended via `Object.assign(H,{...})`).

### combat.js — Layer 3
- **Combat** — `resolveAttack(att, def, pct, mode)` where `mode` ∈ `'ground'|'air'|'marine'`:
  - `ground` — infantry+tanks, seizes land 12% + loot 10% + raze 1–2 bldgs.
  - `air` — jets only, razes 2–4 bldgs, no land, jets risk interception.
  - `marine` — marines only, bypasses half turrets/bunkers, seizes 10% land + loots 8%.
  - `defPower(n, mode)` varies by doctrine.
  - **Return value:** `false` if the attack couldn't launch (no valid units); otherwise `{ win, mode, attLoss, defLoss, loot, land, razed }`. `H.attack` (actions.js) uses this to call `showAttackResult(mode, r)` — AI callers (`aiConsiderAttack`) ignore the return value.
- **SCUD/nuke** — `scudStrike()`, `deployNuke()`. `deployNuke` calls `showBlast()` (render.js).
- **Espionage** — `spyMission(att, def, mission)` where `mission` ∈ `'steal'|'sabotage'|'killpop'|'intel'`.

### ai.js — Layer 5
- **AI brains** — `aiMicro()` = one cheap move after each player action; `aiMacro()` = `DCfg().aiBudget` decisions per AI at end of turn. AI picks attack mode (ground/air/marine) based on available units.
- `aiConsiderAttack`, `aiNukeStep`, `aiDiplomacy` — the three end-of-turn AI decision branches.

### actions.js — Layers 4 + 6
- **Shared action helpers** — `doBuild`/`doTrain`/`doResearch` and their `*CostOk` guards. **Both the player and the AI call these** — keep them side-effect-only on `G`.
- **Endings** — `checkDestroyed`, `winGame`, `loseGame`, `checkAll` (called after every action and at end of turn).
- **Player handlers** — the `H` object (declared in config.js, appended to here and in economy.js). Each key maps to a `data-a` attribute in the DOM.
- **Turn split:** `endTurnResolve()` runs all synchronous logic and returns the highlight entries; `endTurn()` calls it then feeds highlights to `playBroadcast()` (or `finish()` if broadcast is off).
- **COLLECT rates:** `[1.0, 0.75, 0.5, 0.25, 0.1]` per use this turn (resets in `endTurn`). Counter: `G.collectsThisTurn`.
- **Diplomacy costs:** `H.diplo` deducts `CONFIG.diploCost.ally` or `.peace` gold before `spend(1)` on alliance/peace proposals.

### render.js — Layer 7 (core in-game only)
`render()` rewrites the **entire** UI from `G` on every call. No partial DOM updates — mutate state, then call `render()`. Also contains:
- `$` helper, `REL_ICON` constant, `showBlast()`, `showAttackResult()`, `playBroadcast()` — shared utilities.
- `showAttackResult(mode, stats)` — player-attack-only full-screen overlay (`#attackOverlay`, bespoke like `#blastOverlay`, not in the `.overlay` bookkeeping list). Background image is `zzz.jpg`/`air_invasion.jpg`/`mar_assault.jpg` by mode; a bottom `.atk-bar` shows win/loss + casualties/loot/land/razed. Auto-fades after 3.5s; click/Enter/Escape dismisses early via a capture-phase listener (same `stopPropagation()` trick as `playBroadcast`, so Enter can't also end the turn).
- `renderDefcon`, `renderHud`, `renderDetail`, `renderCmd`, `renderTabs` — the main game panel chrome. `renderTabContent` now lives in tabs.js.
- `renderLog`, `renderRank` — sidebar/log.
- `renderCmd` shows a "⏳ WAITING FOR …" banner when `MP.enabled && !MP.canAct()`.

### tabs.js — Layer 7b
- `intelStr`, `targetsOf` — shared tab helpers.
- `renderTabBuild/Train/Market/Attack/Spy/Tech/Diplo` — one function per tab, each returns an HTML string for `$('tabContent')`.
- `TAB_RENDERERS` dispatch map + `renderTabContent()` — the one-line dispatcher `render()` (render.js) calls.

**Keyboard badge:** `renderTabs` adds `<span class="kbd">${i+1}</span>` before each tab label. `renderCmd` adds `<span class="kbd">␣</span>` / `<span class="kbd">X</span>` / `<span class="kbd">⏎</span>` to COLLECT / EXPLORE / END TURN.

**ATTACK tab** has three assault rows: GROUND INVASION (25/50/75/100% → `data-q="ground"`), AIR STRIKE (50/100% → `data-q="air"`), MARINE ASSAULT (50/100% → `data-q="marine"`), plus SCUD and NUCLEAR unchanged.

**Cross-file forward calls:** `render()` calls `renderFactionOverlay()` and `renderOver()` (screens.js) and `playBroadcast()` is called from engine.js — all safe because all scripts are parsed before any user interaction.

### screens.js — Layer 8 (overlays, wiring, boot)
All non-game screens and the DOM wiring live here:
- `renderFactionOverlay()` — boot menu with DIFFICULTY, BACKGROUND, WORLD NEWS (broadcast toggle), and faction grid.
- `renderMenu` — now includes 🌍 ONLINE MULTIPLAYER and BROADCAST ON/OFF toggle.
- `renderHelp`, `renderKeys`, `renderFirstMoves`, `renderOver`, `renderStats` — overlays.
- `bootSequence()` — staggered teletype boot lines.
- `applyTheme(t)` — sets `body.theme-{t}` class + persists to `localStorage['eixo-theme']`.
- ONE delegated `click` listener (reads `data-a`/`data-p`/`data-q`) and full keyboard handler.
- Bootstrap: `applyTheme(…); UI.broadcast=…; render();` at the very end (must remain last).

### multiplayer.js — Layer 9 (online MP, additive)
- `MP` object: `{ enabled, seat, host, roomCode, ref, canAct() }`. Default `enabled:false` — zero impact on single-player.
- `P()` in config.js reads `MP.seat` when `MP.enabled`; `G.activeSeat` tracks whose turn it is.
- Host is authoritative: runs `aiMacro` + end-of-round logic; pushes `G` to Firebase after each action/turn.
- Non-host clients are pure mirrors; their `afterAction` also pushes local changes.
- `renderLobby()` provides HOST / JOIN UI. Needs Firebase config in `FIREBASE_CONFIG` block (see `FIREBASE-SETUP.md`).
- **⚠️ Override pattern (critical):** `afterAction` and `endTurn` are patched here using **assignments** (`afterAction = function(){…}`), NOT `function` declarations. Function declarations are hoisted over the `const _orig* = X` capture lines, making them self-referential (infinite recursion). Assignments run at call-site after the originals are captured. Never change these back to declarations.

### Win conditions

`checkAll()` is called after every action and at end of turn:

- **Domination** (`winGame('domination')`) — either: ranked **#1** + you + allies + vassals ≥ 4 of the 6 nations + **at least 1 vassal** (pure alliances alone don't win), OR you eliminate every rival.
- **Nuclear** (`winGame('nuclear')`) — player deploys a warhead while ranked #1.
- **Defeat** — player's population hits 0 or all buildings destroyed.

**Coalition mechanic:** after ≥ `DCfg().coalition` consecutive turns at #1 (`G.streak >= threshold`), `G.coalition` is set; AI nations may declare war on the player (30% chance per turn via `aiDiplomacy`). Under coalition, allied AIs may also betray the player (20% chance, `aiDiplomacy`). Disabled on EASY (`coalition:false`); threshold shrinks on HARD (4) and EXTREME (3).

**Alliance acceptance** ramps from 25% → 100% of base chance over the first 8 turns (`earlyWary = clamp(G.turn/8, 0.25, 1)`) so turn-1 alliance spamming doesn't trivially win.

### Themes

Three themes, all using CSS design tokens on `body.theme-X`:
- `amber` (default) — classic phosphor CRT, no class added.
- `nasa` / `body.theme-nasa` — deep-space starfield with drift animation.
- `vscode` / `body.theme-vscode` — VSCode-dark NEON palette with cyan/teal accents.

`applyTheme(t)` is the only way to switch. Add a 4th theme: CSS `body.theme-X {}` block + a `.tpick` button in `renderFactionOverlay`, and add it to the `T` array in `H.cycleTheme` (actions.js).

**Switching mid-game:** the 🎨 button is static HTML in `#topbar` (index.html) — it survives `render()` because `render()` only rewrites `#defcon-inner`/`#hud`, never the static header buttons. `H.cycleTheme` steps through `['amber','nasa','vscode']` via `applyTheme`; works before and during a game. The start-screen `.tpick` picker (renderFactionOverlay) still works too — both call the same `applyTheme`.

### TV frame (EVENT LOG)

`#log` (`.tv-screen`) sits inside `.tv-frame` which displays `old-TV.jpg` as a `background-size:100% 100%` image. The glass overlay (`.tv-screen`) is absolutely positioned at `top:12%;left:12%;right:27%;bottom:22%` — these insets align with the screen cut-out of the 614×427 px JPEG. Wood control panel occupies the right ~26% of the image.

**Responsive swap:** `@media (min-width:841px) and (orientation:landscape)` (styles.css, near the bottom) swaps `.tv-frame`'s background to `tv-landcape-new.png` (a flat-screen TV, 495×363 px, no side control panel) with its own insets `top:8%;left:4%;right:4%;bottom:22%`. The two inset sets are **not interchangeable** — each is tuned to its image's bezel geometry. Adjusting either image requires re-tuning its matching inset block visually (verified via browser screenshot at both a wide and narrow viewport).

### Key conventions when editing

- **State → render, never DOM-first.** Mutate `G` then call `render()`. Never hand-patch DOM nodes.
- **New player action = 3 edits:** add a handler to `H` (engine.js), emit a button with `data-a="yourKey"` in the appropriate render function, gate with `spend(n)` if it costs an action. Exception: view-state-only handlers like `H.setDifficulty`, `H.setTheme`, `H.setBroadcast` just update `UI.*` and call `render()` — no `spend()`.
- **New building/unit/tech/faction = a CONFIG entry** (config.js); render loops iterate `CONFIG` generically. New factions also need a `tip:` field and must use only the 7 wired bonus keys. New units need to be added to `newNation.army`, `troopCnt` (if combat), and `UW` description map (render.js TRAIN tab).
- **Player is `P()`** (`G.nations[MP.seat]` in MP, `G.nations[0]` in SP). Never hardcode `G.nations[0]`.
- **Win/lose flows through `checkDestroyed` → `checkAll`.** Never set `G.over` directly.
- **Overlays:** `menuOverlay`, `helpOverlay`, `keysOverlay`, `firstMovesOverlay`, `overOverlay`, `statsOverlay`, `broadcastOverlay`, `lobbyOverlay`. Every new overlay in this list must be registered in `H.closeOverlay` (actions.js), `H.loadGame`, the Esc key handler, `renderOver()` hide list, and any button that opens it. **Bespoke exception:** `blastOverlay` and `attackOverlay` are self-managing (own timeout + capture-phase Esc/Enter/click dismiss) and are deliberately NOT in that bookkeeping list — they can never get stuck open.
- **Difficulty gates:** use `DCfg()` (engine.js) — never hardcode threshold numbers.
- **Attack mode:** always pass `mode` to `resolveAttack(att,def,pct,mode)`. AI picks mode in `aiConsiderAttack`. The three modes use distinct unit pools and distinct `defPower(n,mode)` formulas.

## Version history (tags)
- `v1.2.0` — polish: keycap badges, [T#] color, scroll flash, diplo costs, collect 100/75/50/25%
- `v2.0.0` — Total War: Marine unit + ground/air/marine attack doctrines
- `v3.0.0` — World News: Elifoot-style full-screen turn-end broadcast reel
- `v4.0.0` — The World Stage: Firebase Realtime Database online multiplayer
- `v4.1.0-fix-hoisting` — fix: multiplayer.js function declarations → assignments (killed silent infinite recursion on every action + Enter)
- `v4.1.1-fix-reel` — fix: World News reel holds on last headline with CONTINUE ▸ (Enter) gate instead of auto-closing
- `v4.1.2-test-suite` — test: iframe-driven smoke-test suite in tests.html (10 cases, all green)
- `v4.2.0-modular` — refactor: engine.js/render.js split into economy.js/combat.js/ai.js/actions.js/tabs.js (9 files total, same global scope, no logic changes)
- `v4.3.0-balance` — fix: news-buffer 200-cap bug, diplo gold-loss-when-broke bug, wipeout win message, EXPLORE cost, turret cap, SCUD cost+hitThisCycle, IMF austerity, vassalize-without-war, over-capacity messages, marine barracks-cap hole, dead code removed
- `v4.4.0-news` — feat: World News reel now shows 3-7 curated headlines/turn (was 1-2) via `pickHeadlines()`
- `v4.5.0-attack-cinema` — feat: player attacks show a full-screen result image (ground/air/marine) + casualty bar, auto-fades 3.5s
- `v4.6.0-ui` — feat: 🎨 topbar theme switcher (works mid-game), responsive TV frame image, sleek full-width menu buttons
- `v5.0.0` — TOTAL OVERHAUL: 9-file modularization, 11 balance/logic fixes, 3-7 headline news reel, attack-cinema overlays, UI polish, 26-test suite + GitHub Actions CI

## Conventions

Code style is terse and dense (single-letter locals, packed one-liners, `var`-free). Match it — do not clean up or reformat existing lines. The amber-terminal aesthetic (CSS `:root` design tokens, CRT scanline overlay, ASCII box-art) is intentional; preserve it.

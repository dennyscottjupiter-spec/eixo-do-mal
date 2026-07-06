---
paths:
  - "js/render.js"
  - "js/tabs.js"
  - "js/screens.js"
  - "css/styles.css"
  - "index.html"
---

# UI & rendering (render / tabs / screens / styles)

## render.js — Layer 7 (core in-game only)
`render()` rewrites the **entire** UI from `G` on every call. No partial DOM updates — mutate state, then call `render()`. Also holds:
- `$` helper, `REL_ICON`, `showBlast()`, `showAttackResult()`, `playBroadcast()`.
- `showAttackResult(mode, stats)` — player-attack-only full-screen overlay (`#attackOverlay`, bespoke like `#blastOverlay`, NOT in the `.overlay` bookkeeping list). Background image via `IMG` map: `img/zzz.jpg` (ground) / `img/air_invasion.jpg` (air) / `img/mar_assault.jpg` (marine) — **document-relative, no `../`**. Bottom `.atk-bar` shows win/loss + casualties/loot/land/razed. Auto-fades 3.5s; click/Enter/Escape dismisses early via capture-phase listener (`stopPropagation()` so Enter can't also end the turn — same trick as `playBroadcast`).
- `renderDefcon/Hud/Detail/Cmd/Tabs` — main panel chrome. `renderLog`, `renderRank` — sidebar.
- `renderCmd` shows "⏳ WAITING FOR …" banner when `MP.enabled && !MP.canAct()`.

## tabs.js — Layer 7b
- `intelStr`, `targetsOf` — shared helpers.
- `renderTabBuild/Train/Market/Attack/Spy/Tech/Diplo` — each returns an HTML string for `$('tabContent')`. `TAB_RENDERERS` map + `renderTabContent()` dispatcher, called from `render()`.
- **Keyboard badges:** `renderTabs` prefixes `<span class="kbd">${i+1}</span>`; `renderCmd` adds `␣`/`X`/`⏎` badges to COLLECT/EXPLORE/END TURN.
- **ATTACK tab rows:** GROUND INVASION (25/50/75/100% → `data-q="ground"`), AIR STRIKE (50/100% → `"air"`), MARINE ASSAULT (50/100% → `"marine"`), plus SCUD and NUCLEAR.
- **Cross-file forward calls:** `render()` calls `renderFactionOverlay()`/`renderOver()` (screens.js); `playBroadcast()` is called from actions.js — safe because all scripts parse before any user interaction.

## screens.js — Layer 8
All non-game screens + DOM wiring:
- `renderFactionOverlay()` — boot menu: DIFFICULTY, BACKGROUND, WORLD NEWS toggle, faction grid.
- `renderMenu` — includes 🌍 ONLINE MULTIPLAYER and BROADCAST ON/OFF.
- `renderHelp/Keys/FirstMoves/Over/Stats`, `bootSequence()` (teletype boot lines).
- `applyTheme(t)` — sets `body.theme-{t}` + persists to `localStorage['eixo-theme']`. The ONLY way to switch themes.
- ONE delegated `click` listener (reads `data-a`/`data-p`/`data-q`) + full keyboard handler.
- Bootstrap `applyTheme(…); UI.broadcast=…; render();` at the very end — **must remain last**.

## Overlay bookkeeping
Registered overlays: `menuOverlay`, `helpOverlay`, `keysOverlay`, `firstMovesOverlay`, `overOverlay`, `statsOverlay`, `broadcastOverlay`, `lobbyOverlay`. Every new one must be added to `H.closeOverlay` (actions.js), `H.loadGame`, the Esc handler, `renderOver()`'s hide list, and its opener button. **Bespoke exceptions:** `blastOverlay` and `attackOverlay` self-manage (own timeout + capture-phase dismiss) and are deliberately NOT in that list — they can never get stuck open.

## Themes
Three themes via CSS design tokens on `body.theme-X`: `amber` (default, no class), `nasa` (starfield + drift), `vscode` (VSCode-dark NEON, cyan/teal). Add a 4th: CSS `body.theme-X {}` block + `.tpick` button in `renderFactionOverlay` + add to the `T` array in `H.cycleTheme` (actions.js).

**Mid-game switching:** the 🎨 button is static HTML in `#topbar` (index.html) — survives `render()` because `render()` never rewrites the static header buttons. `H.cycleTheme` steps `['amber','nasa','vscode']` via `applyTheme`; works before and during a game. The start-screen `.tpick` picker calls the same `applyTheme`.

## TV frame (EVENT LOG)
`#log` (`.tv-screen`) sits inside `.tv-frame` displaying `old-TV.jpg` (`background-size:100% 100%`). Glass overlay insets `top:12%;left:12%;right:27%;bottom:22%` align with the screen cut-out of the 614×427px JPEG (wood panel = right ~26%).

**Responsive swap:** `@media (min-width:841px) and (orientation:landscape)` (near the bottom of styles.css) swaps to `tv-landcape-new.png` (flat-screen, 495×363px) with its own insets `top:8%;left:4%;right:4%;bottom:22%`. The two inset sets are **not interchangeable** — each is tuned to its image's bezel. Changing either image requires visually re-tuning its matching inset block (browser screenshot at wide + narrow viewports).

## Asset path bases (the classic trap)
- CSS `url()` in `css/styles.css` resolves relative to the **stylesheet's folder** → `../img/name.jpg`.
- JS-set `backgroundImage` (render.js `IMG` map) resolves relative to the **document** (root `index.html`) → plain `img/name.jpg`, no `../`.

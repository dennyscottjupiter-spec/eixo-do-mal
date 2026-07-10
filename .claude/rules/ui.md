---
paths:
  - "js/render.js"
  - "js/tabs.js"
  - "js/screens.js"
  - "js/keynav.js"
  - "css/styles.css"
  - "index.html"
---

# UI & rendering (render / tabs / screens / keynav / styles) — DOS text-mode

The game renders as a fixed 640×400 (80×25 char) VGA text-mode canvas (`#screen`), letterboxed/scaled to the window by a tiny inline script in `index.html` (`transform:scale(min(w/640,h/400))`). Vendored bitmap font `fonts/Web437_IBM_VGA_8x16.woff` (`@font-face` in styles.css, see `fonts/ATTRIBUTION.md`). 16-color VGA palette tokens (`--vga-*`) in `:root`; the old `--amber/--panel/--line` token names are kept as aliases pointing at VGA colors so existing markup classes (`.btn`, `.row`, `.sec`, `.g/.r/.c/.v`, `.kv`, `.rrow`, `.le`) didn't need to change — only their CSS values did.

## render.js — Layer 7 (core in-game only)
`render()` rewrites the **entire** UI from `G` on every call. No partial DOM updates — mutate state, then call `render()`. Also holds:
- `$` helper, `REL_ICON`, `showBlast()`, `showAttackResult()`, `playBroadcast()`.
- `showAttackResult(mode, stats)` — player-attack-only full-screen overlay (`#attackOverlay`, bespoke like `#blastOverlay`, NOT in the `.overlay` bookkeeping list). Background image via `IMG` map: `img/zzz.jpg` (ground) / `img/air_invasion.jpg` (air) / `img/mar_assault.jpg` (marine) — **document-relative, no `../`**. Bottom `.atk-bar` shows win/loss + casualties/loot/land/razed. Auto-fades 3.5s; click/Enter/Escape dismisses early via capture-phase listener (`stopPropagation()` so Enter can't also end the turn — same trick as `playBroadcast`).
- `renderDefcon/Hud/Detail/Cmd/Tabs` — header chrome + tab strip. `renderLog`, `renderRank` — the LOG/RANK screens.
- `renderView()` — shows exactly **one** of `{#tabContent, #log, #rankView}` at a time based on `UI.view` (`'tabs'|'log'|'rank'`), toggling `.hidden`. This is what makes the UI modal/sequential instead of side-by-side panels — there is no permanent sidebar anymore.
- `renderHintbar()` — bottom yellow-on-blue key-hint row (`#hintbar`), static text, always visible.
- `renderCmd` shows "⏳ WAITING FOR …" banner when `MP.enabled && !MP.canAct()`. Button labels are deliberately short (`COLLECT`/`EXPLORE`/`END TURN`, no inline rate/cost) — full detail lives in `title=` tooltips — because the 640px-wide action bar has no room for the old verbose labels; see LEARNINGS-style note below.
- `render()` ends by calling `knSync()` (keynav.js) if defined, so the keyboard selection highlight survives a full re-render.

## tabs.js — Layer 7b
- `intelStr`, `targetsOf` — shared helpers.
- `renderTabBuild/Train/Market/Attack/Spy/Tech/Diplo` — each returns an HTML string for `$('tabContent')`. `TAB_RENDERERS` map + `renderTabContent()` dispatcher, called from `render()`. **Untouched by the DOS rewrite** — the `.row`/`.sec`/`.btn`/`.kv` class vocabulary was already consistent enough that only CSS needed to change here.
- **Keyboard badges:** `renderTabs` prefixes `<span class="kbd">${i+1}</span>` on the 7 tabs and appends two more nav buttons (`data-a="view" data-p="log"` / `"rank"`) for LOG/RANK. `renderCmd` adds `␣`/`X`/`⏎` badges to COLLECT/EXPLORE/END TURN.
- **ATTACK tab rows:** GROUND INVASION (25/50/75/100% → `data-q="ground"`), AIR STRIKE (50/100% → `"air"`), MARINE ASSAULT (50/100% → `"marine"`), plus SCUD and NUCLEAR.
- **Cross-file forward calls:** `render()` calls `renderFactionOverlay()`/`renderOver()` (screens.js); `playBroadcast()` is called from actions.js — safe because all scripts parse before any user interaction.

## screens.js — Layer 8
All non-game screens + DOM wiring:
- `renderFactionOverlay()` — boot menu: DIFFICULTY, WORLD NEWS toggle, faction grid. (The old BACKGROUND/theme-picker section is gone — themes retired on this branch.)
- `renderMenu` — includes 🌍 ONLINE MULTIPLAYER and BROADCAST ON/OFF.
- `renderHelp/Keys/FirstMoves/Over/Stats` — unchanged content, restyled by CSS only.
- `playBootIntro(cb)` — fake BIOS/DOS startup (`#bootOverlay`, black bg): staggers `CONFIG.bootLines` as typed lines, then `cb()`. Any key or click skips immediately. Replaces the old post-faction-pick `bootSequence()` teletype-into-the-log flavor (removed).
- `offerContinue()` — the boot chain's callback: if `localStorage['eixo-save']` exists, shows a yellow-on-blue "Continue saved game? [Y/N]" prompt (`#bootOverlay.prompt`, see styles.css) with a blinking `.cursor`; `Y` calls `H.loadGame()`, `N`/no-save falls through to `render()` (faction select). Bootstrap tail is `playBootIntro(offerContinue)`.
- ONE delegated `click` listener (reads `data-a`/`data-p`/`data-q`) + full keyboard handler. Hotkeys: `1-7` tabs, `L`/`R` switch `UI.view`, `Space`/`X` collect/explore, `Enter` activates the keynav selection (see below) or ends the turn if nothing is selected, `Esc` closes overlays or resets `UI.view` to `'tabs'`.
- No `applyTheme`/theme system — removed along with the 3 themes.

## keynav.js — keyboard-only selection bar (loads between actions.js and render.js)
`KeyNav.idx` + `knMove(±1)`/`knActivate()`/`knSync()`. `knCollect()` gathers the current screen's visible, enabled `[data-a]` elements — scoped to the **topmost open overlay**, else `#screen` — via `knScope()`. Arrow keys (`↑↓←→`, any direction) move the `.sel` (inverse-video) highlight; `Enter` calls `knActivate()`, which does `H[el.dataset.a](el.dataset.p, el.dataset.q)` — **the exact same dispatch the click delegator uses**. Never bypass this to call an `H` handler directly from a key handler; keyboard and mouse must stay on one path. `render()` calls `knSync()` after every repaint to keep the highlight valid (re-clamped, not reset) across state changes.

## Overlay bookkeeping
Registered overlays: `menuOverlay`, `helpOverlay`, `keysOverlay`, `firstMovesOverlay`, `overOverlay`, `statsOverlay`, `broadcastOverlay`, `lobbyOverlay`. Every new one must be added to `H.closeOverlay` (actions.js), `H.loadGame`, the Esc handler, `renderOver()`'s hide list, its opener button, and **`knScope()`'s overlay-priority list** (keynav.js) if it should capture keyboard focus while open. **Bespoke exceptions:** `blastOverlay`, `attackOverlay`, and `bootOverlay` self-manage (own timeout/keydown + capture-phase dismiss) and are deliberately NOT in that list.

## Fixed-resolution canvas & letterboxing
`#screen` is a hard 640×400px box (`position:relative;overflow:hidden`); all overlays are `position:absolute` **inside it** (not `position:fixed` on the viewport) so they scale and clip together with the canvas. The inline script in `index.html` sets `#screen{transform:scale(...)}` on load/resize — `body{background:#333}` is what shows as the letterbox bars. `#screen.ingame` toggles `display:flex;flex-direction:column` for the row-stacked game chrome; pre-game it's `display:block` (the faction overlay covers everything).

**The nowrap trap:** every fixed-height header row (`#defcon`, `#hud`, `#cmdbar`, `#tabs`, `#hintbar`) needs `white-space:nowrap` on both the row **and** its `.btn`/`.tab` children — a `<button>` doesn't inherit nowrap from a `flex-wrap:nowrap` parent, so long button text (emoji + label + qualifier) silently wraps to 2 lines internally, and `align-items:center` then centers that oversized item so it visually bleeds into the row above/below even though the row itself measures the correct height. Caught during Phase 3 visual verification — if a header row ever looks garbled again, check `white-space` first before touching layout.

## Asset path bases (the classic trap)
- CSS `url()` in `css/styles.css` resolves relative to the **stylesheet's folder** → `../img/name.jpg`, `../fonts/name.woff`.
- JS-set `backgroundImage` (render.js `IMG` map) resolves relative to the **document** (root `index.html`) → plain `img/name.jpg`, no `../`.

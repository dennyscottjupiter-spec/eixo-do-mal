---
paths:
  - "js/config.js"
  - "js/economy.js"
  - "js/combat.js"
  - "js/ai.js"
  - "js/actions.js"
---

# Gameplay logic (config / economy / combat / ai / actions)

## config.js — Layer 1
`CONFIG` holds **every** balance number (buildings, units, factions, techs, AI profiles, difficulty levels, `diploCost`). Tune gameplay here, not in logic. `G` is the single source of truth (one mutable game-state object); `UI` holds view-only state (`tab`, `attackTarget`, `difficulty`, `broadcast`). `newNation()` / `initGame()` build `G`.

**Difficulty system:** `CONFIG.difficulty` has four entries (`easy`, `medium`, `hard`, `extreme`). Each entry: `label`, `aiStart` (multiplier on rival starting gold+army — *player untouched*), `playerBonus` (easy only), `coalition` (streak threshold or `false`), `atkGrace` (turns before AI attacks), `aiAtk` (attack probability), `aiBudget` (decision count), `blurb`. `DCfg()` returns the current difficulty config; `G.difficulty` stores it. `UI.difficulty` is set on the start screen and written to `G.difficulty` in `initGame`.

**Faction pool is 12** (iran, iraq, northkorea, cuba, libya, syria, brazil, usa, russia, china, netherlands, pakistan) but each game seats exactly **6** (player + 5 random rivals via `others.slice(0,5)`). Every faction entry: `flag`, `bonus`, `tip` (start-screen one-liner), and one wired bonus key (`gold`, `oil`, `pop`, `atk`, `def`, `spyCost`, or `trainCost`). Only these 7 keys are wired in engine calculations — new factions must use only them.
- `trainCost` (multiplier <1 = cheaper): applied in `unitGoldCost()` to infantry/tank/jet/marine batch cost. Example: China `trainCost:0.85` → 15% off combat-unit training.

**Units** (8 in `CONFIG.units`): infantry, tank, jet, spy, turret, marine, scud, warhead.
- `marine` — amphibious elite (atk 3, def 3, batch 5, 90g); Marine Assault bypasses half of defender turret/bunker fortifications; counts toward `troopCap` (barracks cap) like infantry/tank/jet.
- `turret` — capped at 1 per acre (`turretCap = n=>n.land`, config.js). Applies to AI too.
- `scud` — 900g (raised from 500 to curb raze cost-efficiency); increments target's `hitThisCycle` on impact.

**New units** must be added to `newNation.army`, `troopCnt` (if combat), and the `UW` description map (TRAIN tab, tabs.js).

**EXPLORE cost:** `50 + land*2` gold + 1 action (was free — former infinite-land exploit). Yield diminishes with land size.

**Vassalize:** works whenever target `score < 25%` of yours, **regardless of war status** (a war requirement could soft-lock the Domination path against defensive AIs).

**Diplomacy costs:** `CONFIG.diploCost = { ally:300, peace:200 }` — gold envoy fee deducted before the action spend(1). Show in button labels.

**IMF state:** `G.imfRate` (starts 0.08, drifts 0.04–0.16/turn); `n.debt` per nation (only player debt is ever non-zero). `score()` subtracts `n.debt` so borrowed gold can't fake a win. **Austerity:** if `P().debt > incomes(P()).gold*2` for 3 consecutive turns (`G.imfStress`), IMF seizes 30% of gold toward debt and spikes rate to 16%.

**Turn news buffer:** `G.turnEvents` resets to `[]` at the top of `endTurnResolve()`; every `log()` call appends to it. `pickHeadlines(G.turnEvents)` (actions.js) curates the broadcast reel — immune to `G.log`'s 200-entry cap (the old `G.log.slice()` approach broke there). Picks 3–7 headlines/turn: ≤3 player + ≤4 rivals, priority nuke > war > diplo > spy/intel > eco, deduped by text, synthetic fillers (rank report, strongest rival, IMF blurb) for quiet turns.

**Multiplayer state:** `G.activeSeat` (int, default 0) — whose turn; `G._ver` / `G._writer` — Firebase echo-prevention.

## economy.js — Layer 2
`incomes()`, `upkeep()`, `econTick()` run per-nation each turn. IMF loans: `H.loan(amt)` borrows + adds to `P().debt`; `H.repay(amt|'all')`; `endTurnResolve` (actions.js) compounds interest and drifts `G.imfRate`. Also owns `H.collect`, `H.explore`, `H.market` (appended via `Object.assign(H,{...})`).

## combat.js — Layer 3
`resolveAttack(att, def, pct, mode)`, `mode` ∈ `'ground'|'air'|'marine'`:
- `ground` — infantry+tanks, seizes 12% land + loots 10% + razes 1–2 bldgs.
- `air` — jets only, razes 2–4 bldgs, no land, jets risk interception.
- `marine` — marines only, bypasses half turrets/bunkers, seizes 10% land + loots 8%.
- `defPower(n, mode)` varies by doctrine.
- **Return:** `false` if the attack couldn't launch; otherwise `{ win, mode, attLoss, defLoss, loot, land, razed }`. `H.attack` (actions.js) uses this for `showAttackResult(mode, r)`; AI callers ignore it.

`scudStrike()`, `deployNuke()` (calls `showBlast()` in render.js). `spyMission(att, def, mission)`, `mission` ∈ `'steal'|'sabotage'|'killpop'|'intel'`.

## ai.js — Layer 5
`aiMicro()` = one cheap move after each player action; `aiMacro()` = `DCfg().aiBudget` decisions per AI at end of turn. AI picks attack mode by available units. Branches: `aiConsiderAttack`, `aiNukeStep`, `aiDiplomacy`.

## actions.js — Layers 4 + 6
- `doBuild`/`doTrain`/`doResearch` + `*CostOk` guards — **both player and AI call these**; keep them side-effect-only on `G`.
- Endings: `checkDestroyed`, `winGame`, `loseGame`, `checkAll` (after every action + end of turn).
- `H` handlers — each key maps to a `data-a` attribute in the DOM.
- Turn split: `endTurnResolve()` runs sync logic and returns highlights; `endTurn()` feeds them to `playBroadcast()` (or `finish()` if broadcast off).
- COLLECT rates: `[1.0, 0.75, 0.5, 0.25, 0.1]` per use per turn (`G.collectsThisTurn`, resets in `endTurn`).
- `H.diplo` deducts `CONFIG.diploCost.ally`/`.peace` gold before `spend(1)`.

## Win conditions
`checkAll()` after every action and at end of turn:
- **Domination** — ranked #1 + you + allies + vassals ≥ 4 of 6 nations + **≥1 vassal** (alliances alone don't win), OR eliminate every rival.
- **Nuclear** — deploy a warhead while ranked #1.
- **Defeat** — player population 0 or all buildings destroyed.

**Coalition:** after ≥ `DCfg().coalition` consecutive turns at #1 (`G.streak`), `G.coalition` is set; AIs may declare war on you (30%/turn via `aiDiplomacy`); allied AIs may betray (20%). Disabled on EASY; threshold 4 on HARD, 3 on EXTREME.

**Alliance acceptance** ramps 25%→100% of base chance over the first 8 turns (`earlyWary = clamp(G.turn/8, 0.25, 1)`) so turn-1 alliance spam can't trivially win.

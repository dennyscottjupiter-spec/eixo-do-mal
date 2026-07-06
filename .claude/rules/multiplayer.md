---
paths:
  - "js/multiplayer.js"
---

# Multiplayer (Firebase Realtime Database, Layer 9)

Additive and SP-safe: `MP` object `{ enabled, seat, host, roomCode, ref, canAct() }`, default `enabled:false` — zero impact on single-player.

- `P()` in config.js reads `MP.seat` when `MP.enabled`; `G.activeSeat` tracks whose turn it is.
- Host is authoritative: runs `aiMacro` + end-of-round logic; pushes `G` to Firebase after each action/turn.
- Non-host clients are pure mirrors; their `afterAction` also pushes local changes.
- `renderLobby()` provides HOST / JOIN UI. Firebase config lives in the `FIREBASE_CONFIG` block.

## ⚠️ Override pattern (critical)
`afterAction` and `endTurn` are patched here using **assignments** (`afterAction = function(){…}`), NOT `function` declarations. Declarations are hoisted over the `const _orig* = X` capture lines, making them self-referential → silent infinite recursion on every action. Assignments run at call-site after the originals are captured. **Never change these back to declarations** (regression: v4.1.0).

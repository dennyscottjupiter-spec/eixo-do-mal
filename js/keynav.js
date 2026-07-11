'use strict';
/* =====================================================================
   EIXO DO MAL — keynav.js
   Keyboard-only selection-bar engine: arrows move a highlighted row over
   the current screen's [data-a] elements, Enter activates it by calling
   the exact same H[action](p,q) a click would. Layers on top of the
   existing click delegation and hotkeys — nothing here bypasses H.
   ===================================================================== */
const KeyNav = { idx: -1, lastScope: null };

/* Single source of truth for the dismissable overlays, highest-priority (topmost)
   first. Shared by the keyboard scope, the Esc handler, and every open/close path
   so adding a new overlay is one edit here instead of six copy-pasted hide-lists.
   overOverlay/factionOverlay are NOT dismissable (game-over / faction-select self-
   manage) — they only extend the keyboard scope below, never the hide helpers. */
const OVERLAY_PRIORITY=['lobbyOverlay','broadcastOverlay','statsOverlay','firstMovesOverlay',
                        'keysOverlay','helpOverlay','menuOverlay'];
/* id of the topmost currently-open dismissable overlay, or null */
function topOverlay(){
  for(const id of OVERLAY_PRIORITY){ const el=$(id); if(el && !el.classList.contains('hidden')) return id; }
  return null;
}
/* hide every dismissable overlay except optionally one (the one being opened/kept) */
function hideOverlays(exceptId){
  for(const id of OVERLAY_PRIORITY){ if(id===exceptId) continue; const el=$(id); if(el) el.classList.add('hidden'); }
}

/* topmost visible overlay wins the keyboard scope; else the main screen. The two
   self-managed capture-scopes (game-over, faction-select) extend the priority list. */
function knScope(){
  for(const id of [...OVERLAY_PRIORITY,'overOverlay','factionOverlay']){
    const el=$(id);
    if(el && !el.classList.contains('hidden')) return el;
  }
  return $('screen');
}

function knCollect(){
  const scope=knScope();
  if(!scope) return [];
  return Array.from(scope.querySelectorAll('[data-a]')).filter(el=>!el.disabled && el.offsetParent!==null);
}

function knClearSel(items){ items.forEach(el=>el.classList.remove('sel')); }

/* drop the selection — call whenever the visible option set changes meaning
   (tab switch, view switch, new game) so a stale index can't silently
   activate the wrong thing on the next Enter press */
function knReset(){ KeyNav.idx=-1; }

/* re-sync the highlight after any render() — keeps the same index, clamped.
   Auto-resets when the keyboard scope itself changed (overlay opened/closed,
   game started/ended) since a leftover index from a different screen is
   almost never the element the player meant to select. */
function knSync(){
  const scope=knScope();
  if(scope!==KeyNav.lastScope){ KeyNav.idx=-1; KeyNav.lastScope=scope; }
  const items=knCollect();
  knClearSel(items);
  if(!items.length){ KeyNav.idx=-1; return; }
  if(KeyNav.idx<0 || KeyNav.idx>=items.length) return; // no selection yet — wait for first arrow press
  items[KeyNav.idx].classList.add('sel');
}

function knMove(delta){
  const items=knCollect();
  if(!items.length){ KeyNav.idx=-1; return; }
  knClearSel(items);
  KeyNav.idx = KeyNav.idx<0 ? (delta>0?0:items.length-1) : (KeyNav.idx+delta+items.length)%items.length;
  const el=items[KeyNav.idx];
  el.classList.add('sel');
  el.scrollIntoView({block:'nearest'});
}

/* activates the selected item (if any) — returns true if it fired an action */
function knActivate(){
  const items=knCollect();
  if(KeyNav.idx<0 || KeyNav.idx>=items.length) return false;
  const el=items[KeyNav.idx];
  const fn=H[el.dataset.a];
  if(!fn) return false;
  fn(el.dataset.p, el.dataset.q);
  return true;
}

document.addEventListener('keydown', e=>{
  if(e.repeat) return;
  const tag=(e.target&&e.target.tagName)||'';
  if(tag==='INPUT'||tag==='TEXTAREA') return;
  if(e.key==='ArrowDown'||e.key==='ArrowRight'){ e.preventDefault(); knMove(1); }
  else if(e.key==='ArrowUp'||e.key==='ArrowLeft'){ e.preventDefault(); knMove(-1); }
});

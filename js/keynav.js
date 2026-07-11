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

/* column count of a CSS grid, read from the resolved grid-template-columns */
function gridCols(grid){
  const t=getComputedStyle(grid).gridTemplateColumns||'';
  const n=t.split(' ').filter(Boolean).length;
  return n>0?n:1;
}

/* delta = ±1; vertical = true for Up/Down (grid-aware), false for Left/Right.
   Inside a .fgrid, Up/Down jump a whole row (the grid's column count) as long as
   the landing item is still a sibling card in the same grid; at the grid edge it
   falls back to linear ±1 (existing wrap preserved). Left/Right stay ±1. */
function knMove(delta, vertical){
  const items=knCollect();
  if(!items.length){ KeyNav.idx=-1; return; }
  knClearSel(items);
  if(KeyNav.idx<0){ KeyNav.idx = delta>0?0:items.length-1; }
  else {
    let step=delta;
    if(vertical){
      const grid=items[KeyNav.idx].closest && items[KeyNav.idx].closest('.fgrid');
      if(grid){
        const cols=gridCols(grid), target=KeyNav.idx+cols*delta;
        if(target>=0 && target<items.length && items[target].closest('.fgrid')===grid) step=cols*delta;
      }
    }
    KeyNav.idx=(KeyNav.idx+step+items.length)%items.length;
  }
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
  const tag=(e.target&&e.target.tagName)||'';
  if(tag==='INPUT'||tag==='TEXTAREA') return;
  // arrow keys are allowed to auto-repeat (hold-to-scroll); every other key keeps
  // its repeat guard in the other handlers.
  if(e.key==='ArrowDown'){ e.preventDefault(); knMove(1,true); }
  else if(e.key==='ArrowUp'){ e.preventDefault(); knMove(-1,true); }
  else if(e.key==='ArrowRight'){ e.preventDefault(); knMove(1,false); }
  else if(e.key==='ArrowLeft'){ e.preventDefault(); knMove(-1,false); }
});

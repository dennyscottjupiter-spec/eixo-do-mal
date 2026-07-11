'use strict';
/* =====================================================================
   EIXO DO MAL — keynav.js
   Keyboard-only selection-bar engine: arrows move a highlighted row over
   the current screen's [data-a] elements, Enter activates it by calling
   the exact same H[action](p,q) a click would. Layers on top of the
   existing click delegation and hotkeys — nothing here bypasses H.
   ===================================================================== */
const KeyNav = { idx: -1, lastScope: null };

/* Single source of truth for overlay bookkeeping — was copy-pasted across
   6 call sites (closeOverlay, loadGame, the Esc handler, renderOver,
   renderStats, renderMenu/Help/Keys/FirstMoves). Adding a new dismissable
   overlay now means editing DISMISSABLE_OVERLAYS once, not 6 places.
   broadcastOverlay is NOT dismissable here — like blastOverlay/attackOverlay/
   bootOverlay it self-manages its own capture-phase Esc/Enter (playBroadcast
   in render.js), so escBack() (screens.js) never needs to touch it. It still
   counts toward keyboard scope priority (OVERLAY_PRIORITY) while open. */
const DISMISSABLE_OVERLAYS=['lobbyOverlay','statsOverlay',
  'firstMovesOverlay','keysOverlay','helpOverlay','menuOverlay'];
const OVERLAY_PRIORITY=['lobbyOverlay','broadcastOverlay','statsOverlay',
  'firstMovesOverlay','keysOverlay','helpOverlay','menuOverlay','overOverlay','factionOverlay'];

/* id of the topmost open overlay (keyboard-scope priority order), or null */
function topOverlay(){
  for(const id of OVERLAY_PRIORITY){
    const el=$(id);
    if(el && !el.classList.contains('hidden')) return id;
  }
  return null;
}

/* hide every dismissable overlay except exceptId — does NOT touch
   overOverlay/factionOverlay, which self-manage via their own render calls */
function hideOverlays(exceptId){
  DISMISSABLE_OVERLAYS.forEach(id=>{
    if(id===exceptId) return;
    const el=$(id);
    if(el) el.classList.add('hidden');
  });
}

/* topmost visible overlay wins the keyboard scope; else the main screen */
function knScope(){
  const id=topOverlay();
  if(id) return $(id);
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

/* vertical=true for Up/Down: inside a .fgrid (faction select), jump a whole
   row (± column count) instead of ±1 — reaching row 4 of the 3-column grid
   took ~12 presses before. Only takes the jump if the landing index is
   still a sibling card in the SAME .fgrid; otherwise falls back to the
   plain ±1 linear step (existing wrap-at-the-edges behavior, unchanged for
   Left/Right and for every non-grid screen). */
function knMove(delta,vertical){
  const items=knCollect();
  if(!items.length){ KeyNav.idx=-1; return; }
  knClearSel(items);
  if(KeyNav.idx<0){
    KeyNav.idx = delta>0?0:items.length-1;
  } else {
    let next=KeyNav.idx+delta;
    if(vertical){
      const grid=items[KeyNav.idx].closest('.fgrid');
      if(grid){
        const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length||1;
        const jump=KeyNav.idx+delta*cols;
        if(jump>=0 && jump<items.length && items[jump].closest('.fgrid')===grid) next=jump;
      }
    }
    KeyNav.idx=(next+items.length)%items.length;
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
  const isArrow=e.key==='ArrowDown'||e.key==='ArrowRight'||e.key==='ArrowUp'||e.key==='ArrowLeft';
  if(e.repeat && !isArrow) return;   // arrows allow hold-to-scroll; every other key keeps the repeat guard
  const tag=(e.target&&e.target.tagName)||'';
  if(tag==='INPUT'||tag==='TEXTAREA') return;
  if(e.key==='ArrowDown'){ e.preventDefault(); knMove(1,true); }
  else if(e.key==='ArrowUp'){ e.preventDefault(); knMove(-1,true); }
  else if(e.key==='ArrowRight'){ e.preventDefault(); knMove(1,false); }
  else if(e.key==='ArrowLeft'){ e.preventDefault(); knMove(-1,false); }
});

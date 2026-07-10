'use strict';
/* =====================================================================
   EIXO DO MAL — keynav.js
   Keyboard-only selection-bar engine: arrows move a highlighted row over
   the current screen's [data-a] elements, Enter activates it by calling
   the exact same H[action](p,q) a click would. Layers on top of the
   existing click delegation and hotkeys — nothing here bypasses H.
   ===================================================================== */
const KeyNav = { idx: -1 };

/* topmost visible overlay wins the keyboard scope; else the main screen */
function knScope(){
  const overlays=['lobbyOverlay','broadcastOverlay','statsOverlay','firstMovesOverlay',
                   'keysOverlay','helpOverlay','menuOverlay','overOverlay','factionOverlay'];
  for(const id of overlays){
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

/* re-sync the highlight after any render() — keeps the same index, clamped */
function knSync(){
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

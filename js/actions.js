'use strict';
/* =====================================================================
   EIXO DO MAL — actions.js
   Layer 4: shared action helpers (used by both player and AI)
   Layer 6: player action handlers, turn machinery, win/lose flow
   ===================================================================== */

/* ---------- destruction & endings ---------- */
function checkDestroyed(n){
  if(!n.alive) return;
  if(n.res.pop<=0 || totalBuildings(n)<=0){
    n.alive=false;
    log('nuke',`☠ THE NATION OF ${nm(n).toUpperCase()} HAS FALLEN. Its lands are ash and silence.`);
    for(const o of G.nations) if(o!==n){ delete o.relations[n.id]; }
    if(n.isPlayer) loseGame('Your nation was wiped from the map.');
    if(UI.attackTarget===n.id) UI.attackTarget=null;
  }
}
function winGame(type){
  if(G.over) return;
  G.over=true;
  const wipeout = type==='domination' && G.nations.filter(n=>!n.isPlayer&&n.alive).length===0;
  G.result={ win:true, type,
    msg: type==='nuclear' ? 'NUCLEAR VICTORY — you deployed the warhead as the world\'s #1 power.'
       : wipeout ? 'DOMINATION VICTORY — every rival nation lies in ash and silence. The world is yours alone.'
                 : 'DOMINATION VICTORY — ranked #1, you bent 4 of 6 nations to your will (allies + at least one conquered vassal).' };
  log('nuke','★★★ TOTAL VICTORY ★★★');
}
function loseGame(reason){
  if(G.over) return;
  G.over=true;
  G.result={ win:false, msg:reason };
  log('nuke','— GAME OVER —');
}
function checkAll(){
  if(G.over) return;
  for(const n of G.nations) checkDestroyed(n);
  if(G.over) return;
  // last nation standing → domination win
  const rivals=G.nations.filter(n=>!n.isPlayer&&n.alive).length;
  if(P().alive && rivals===0){ winGame('domination'); return; }
  // domination: ranked #1 + at least 1 conquered vassal + bloc of 4 of 6
  const vassals=G.nations.filter(n=>!n.isPlayer&&n.alive&&rel(P(),n)==='vassal').length;
  const allies =G.nations.filter(n=>!n.isPlayer&&n.alive&&rel(P(),n)==='alliance').length;
  const ctrl=1+vassals+allies;
  if(ctrl>=4 && vassals>=1 && rankOf(P())===1) winGame('domination');
}

/* =====================================================================
   Layer 4: shared action helpers (used by both player and AI)
   ===================================================================== */
function buildCostOk(n,key){
  const b=CONFIG.buildings[key];
  if(b.req && !hasTech(n,b.req)) return false;
  if(freeLand(n)<1) return false;
  return n.res.gold>=b.g && n.res.industry>=b.ind;
}
function doBuild(n,key){
  const b=CONFIG.buildings[key];
  if(!buildCostOk(n,key)) return false;
  n.res.gold-=b.g; n.res.industry-=b.ind; n.b[key]++;
  if(!n.isPlayer){
    if(!n._ann) n._ann={};
    if(key==='lab' && !n._ann.lab){ n._ann.lab=true; log('intel',`📡 Intel: ${nm(n)} has completed a Research Lab — the tech tree is now open to them.`); }
    if(key==='nuclearFacility' && !n._ann.nf){ n._ann.nf=true; log('intel',`☢ ALERT: ${nm(n)} has completed a Nuclear Facility — their warhead program is now active.`); }
  }
  return true;
}
function unitGoldCost(n,key){
  const u=CONFIG.units[key];
  const mult = key==='spy' ? (fb(n).spyCost||1)*gBonus(n,'spyCost')
             : ['infantry','tank','jet','marine'].includes(key) ? (fb(n).trainCost||1)*gBonus(n,'trainCost') : 1;
  return u.g * u.batch * mult;
}
function trainCostOk(n,key){
  const u=CONFIG.units[key];
  if(['infantry','tank','jet','marine'].includes(key) && troopCnt(n)+u.batch>troopCap(n)) return false;
  if(key==='turret' && n.army.turret+u.batch>turretCap(n)) return false;
  return n.res.gold>=unitGoldCost(n,key) && n.res.food>=u.f*u.batch;
}
function doTrain(n,key){
  const u=CONFIG.units[key];
  if(!trainCostOk(n,key)) return false;
  n.res.gold-=unitGoldCost(n,key); n.res.food-=u.f*u.batch; n.army[key]+=u.batch;
  return true;
}
function availTechs(n){
  return CONFIG.techs.filter(t=>{
    if(hasTech(n,t.id) || n.b.lab<1) return false;
    if(t.req && !hasTech(n,t.req)) return false;
    if(t.tier>1 && !n.techs.some(id=>techOf(id).tier===t.tier-1)) return false;
    return true;
  });
}
function doResearch(n,t){
  if(n.res.gold<t.g) return false;
  n.res.gold-=t.g; n.techs.push(t.id);
  return true;
}
function hireGeneralOk(n,id){
  const g=CONFIG.generals[id];
  if(!g || !G.generalPool.includes(id)) return false;
  if(n.generals.length>=CONFIG.generalsCfg.maxActive) return false;
  return n.res.gold>=g.g;
}
/* shared mutation — used by both H.hireGeneral (player) and aiMacro (AI) so
   the scarcity race (one shared G.generalPool) can't diverge between them */
function doHireGeneral(n,id){
  if(!hireGeneralOk(n,id)) return false;
  G.generalPool.splice(G.generalPool.indexOf(id),1);
  n.generals.push(id);
  n.res.gold-=CONFIG.generals[id].g;
  return true;
}

/* =====================================================================
   Layer 6: player action handlers (event-delegated via data-a attrs)
   ===================================================================== */
function spend(cost){
  if(G.over) return false;
  if(G.actions<cost){ log('sys',`Not enough actions (need ${cost}). End your turn.`); render(); return false; }
  G.actions-=cost; return true;
}
function afterAction(){ aiMicro(); checkAll(); render(); }

/* Pick 3-7 headlines for the World News reel: up to 3 about the player,
   up to 4 about rivals, priority nukes>wars>diplo>spy/intel>eco, with
   synthetic fillers so quiet turns still get a reel. */
function pickHeadlines(evs){
  const me=nm(P()), alive=G.nations.filter(n=>n.alive);
  const pri=e=>{
    const m=e.text.includes(me);
    if(e.type==='nuke') return m?0:1;
    if(e.type==='war')  return m?0:2;
    if(e.type==='diplo')return m?2:3;
    if(e.type==='spy'||e.type==='intel') return m?3:4;
    if(e.type==='eco')  return m?4:5;
    return 9;
  };
  const pool=[...new Map(evs.filter(e=>pri(e)<9).map(e=>[e.text,e])).values()]; // type filter + dedupe
  const mine =pool.filter(e=> e.text.includes(me)).sort((a,b)=>pri(a)-pri(b)).slice(0,3);
  const rival=pool.filter(e=>!e.text.includes(me)).sort((a,b)=>pri(a)-pri(b)).slice(0,4);
  const picks=[...mine,...rival];
  if(!mine.length) picks.push({t:G.turn,type:'intel',text:`📊 WORLD DESK: ${me} holds #${rankOf(P())} of ${alive.length} powers this turn.`});
  if(picks.length<3){
    const top=alive.filter(n=>!n.isPlayer).sort((a,b)=>rawPower(b)-rawPower(a))[0];
    if(top) picks.push({t:G.turn,type:'intel',text:`⚔ ARMS RACE: ${nm(top)} now fields the strongest rival military.`});
  }
  if(picks.length<3){
    const rich=alive.filter(n=>!n.isPlayer).sort((a,b)=>b.res.gold-a.res.gold)[0];
    if(rich) picks.push({t:G.turn,type:'eco',text:`🏦 MARKETS: IMF rate ${((G.imfRate||0.08)*100).toFixed(1)}% — ${nm(rich)} is the wealthiest rival.`});
  }
  return picks.sort((a,b)=>pri(a)-pri(b)).slice(0,7);
}

function endTurnResolve(){
  G.turnEvents=[];
  G.collectsThisTurn=0;
  for(const n of G.nations){ n.hitThisCycle=0; n.opsThisTurn={}; }
  for(const n of G.nations) if(n.alive) econTick(n);
  // vassal tribute: 10% of vassal gold flows to the master each turn
  for(const n of G.nations){
    if(!n.alive) continue;
    for(const oid in n.relations){
      if(n.relations[oid]==='master'){
        const m=byId(oid);
        if(m&&m.alive){ const tr=Math.floor(n.res.gold*0.10); n.res.gold-=tr; m.res.gold+=tr;
          if(m.isPlayer&&tr>0) log('eco',`Vassal ${nm(n)} paid ${fmt(tr)} gold in tribute.`); }
      }
    }
  }
  for(const n of G.nations) if(!n.isPlayer&&n.alive) aiMacro(n);
  // surface curated rival highlights: new #1, major tech milestone
  if(!G.over){ for(const n of G.nations.filter(x=>!x.isPlayer&&x.alive)){
    const r=rankOf(n); const was=n._lastRank||99;
    if(r===1 && was!==1 && rankOf(P())!==1) log('intel',`📡 ${nm(n)} has risen to #1 on the world ranking — they are now the dominant power.`);
    n._lastRank=r;
  }}
  // coalition pressure: dominate too long and the world turns on you
  if(!G.over && DCfg().coalition!==false){
    if(rankOf(P())===1){ G.streak++; } else G.streak=0;
    if(G.streak>=DCfg().coalition && !G.coalition){
      G.coalition=true;
      log('diplo','⚠️ WORLD ALERT: you have dominated too long. The rogue states are uniting against you — expect attacks from multiple nations.');
    }
  }
  // IMF: accrue compound interest on player debt, then drift the rate
  if((P().debt||0)>0){
    const interest=Math.ceil(P().debt*(G.imfRate||0.08));
    P().debt+=interest;
    log('eco',`🏦 IMF: interest charged ${fmt(interest)} gold (rate ${((G.imfRate||0.08)*100).toFixed(1)}%). Outstanding debt: ${fmt(P().debt)} gold.`);
  }
  // IMF austerity: debt riding over 2× income for 3 straight turns triggers a forced seizure
  if((P().debt||0) > incomes(P()).gold*2){
    G.imfStress=(G.imfStress||0)+1;
    if(G.imfStress>=3){
      const seize=Math.min(Math.floor(P().res.gold*0.30), P().debt);
      P().res.gold-=seize; P().debt-=seize; G.imfRate=0.16; G.imfStress=0;
      log('eco',`🏦 IMF AUSTERITY ENFORCED — debt exceeded 2× your income for 3 turns. ${fmt(seize)} gold seized toward debt. Rate spiked to 16%.`);
    } else log('eco',`🏦 IMF WARNING (${G.imfStress}/3): debt exceeds 2× your gold income — repay or face asset seizure.`);
  } else G.imfStress=0;
  G.imfRate=clamp((G.imfRate||0.08)+(rnd()-0.5)*0.04,0.04,0.16);
  G.turn++; G.actions=CONFIG.actionsPerTurn;
  log('sys',`— TURN ${G.turn} — Your rivals have acted. You have ${CONFIG.actionsPerTurn} fresh actions.`);
  // curated 3-7 headline reel — immune to the 200-entry G.log cap
  return pickHeadlines(G.turnEvents);
}

/* serializeSave/silentSave — shared by the manual SAVE GAME button and the
   automatic end-of-turn autosave (which swallows storage errors — manual
   save still surfaces them via alert()). */
function serializeSave(){
  return JSON.stringify({G,UIdiff:UI.difficulty,UItab:UI.tab,UIatk:UI.attackTarget});
}
function silentSave(){
  if(!G||!G.started||G.over) return;
  try{ localStorage.setItem('eixo-save',serializeSave()); }catch(e){}
}

function endTurn(){
  if(G.over) return;
  const highlights=endTurnResolve();
  const finish=()=>{ checkAll(); silentSave(); render(); };
  if(UI.broadcast!==false && highlights.length>0)
    playBroadcast(highlights, finish);
  else
    finish();
}

Object.assign(H, {
  /* ---- meta ---- */
  tab:(p)=>{ UI.tab=p; UI.attackTarget=null; UI.view='tabs'; knReset(); render(); },
  view:(p)=>{ UI.view=p; knReset(); render(); },
  newGame:()=>{ G=null; UI.tab='build'; UI.attackTarget=null; UI.view='tabs'; knReset(); render(); },
  setDifficulty:(p)=>{ UI.difficulty=p; render(); },
  pickFaction:(p)=>initGame(p),
  back:()=>{ UI.attackTarget=null; knReset(); render(); },
  menu:()=>renderMenu(),
  help:()=>renderHelp(),
  keys:()=>renderKeys(),
  helpFromMenu:()=>{ $('menuOverlay').classList.add('hidden'); renderHelp(); },
  firstMoves:()=>renderFirstMoves(),
  firstMovesFromMenu:()=>{ $('menuOverlay').classList.add('hidden'); renderFirstMoves(); },
  setBroadcast:(p)=>{
    UI.broadcast=(p==='on');
    localStorage.setItem('eixo-broadcast',UI.broadcast?'on':'off');
    render();
  },
  closeOverlay:()=>{
    $('menuOverlay').classList.add('hidden');
    $('helpOverlay').classList.add('hidden');
    $('keysOverlay').classList.add('hidden');
    $('firstMovesOverlay').classList.add('hidden');
    $('statsOverlay').classList.add('hidden');
    $('broadcastOverlay').classList.add('hidden');
    $('lobbyOverlay').classList.add('hidden');
  },
  statsFromMenu:()=>{ $('menuOverlay').classList.add('hidden'); renderStats(); },
  saveGame:()=>{
    if(!G||!G.started||G.over) return;
    try{
      localStorage.setItem('eixo-save',serializeSave());
      log('sys','💾 Game saved to browser storage.');
      $('menuOverlay').classList.add('hidden'); render();
    } catch(e){ alert('Save failed: '+e.message); }
  },
  loadGame:()=>{
    const raw=localStorage.getItem('eixo-save');
    if(!raw){ alert('No saved game found.'); return; }
    try{
      const s=JSON.parse(raw);
      G=s.G; UI.difficulty=s.UIdiff||'medium'; UI.tab=s.UItab||'build'; UI.attackTarget=s.UIatk||null;
      $('menuOverlay').classList.add('hidden'); $('helpOverlay').classList.add('hidden');
      $('keysOverlay').classList.add('hidden'); $('firstMovesOverlay').classList.add('hidden');
      $('statsOverlay').classList.add('hidden'); $('broadcastOverlay').classList.add('hidden');
      $('lobbyOverlay').classList.add('hidden');
      log('sys','📂 Game loaded from browser storage.'); render();
    } catch(e){ alert('Load failed — save data may be corrupted.'); }
  },
  restartGame:()=>{ $('menuOverlay').classList.add('hidden'); G=null; UI.tab='build'; UI.attackTarget=null; render(); },
  resignGame:()=>{ $('menuOverlay').classList.add('hidden'); if(G&&G.started&&!G.over){ loseGame('You resigned — the throne stays empty.'); render(); } },

  build:(p)=>{
    if(freeLand(P())<1){ log('sys','No free land. EXPLORE to claim acres first.'); render(); return; }
    if(!buildCostOk(P(),p)){ log('sys','Cannot afford that structure.'); render(); return; }
    if(!spend(1)) return;
    doBuild(P(),p);
    log('eco',`🏗️ Built a ${CONFIG.buildings[p].n}. ${CONFIG.buildings[p].d}.`);
    afterAction();
  },
  train:(p)=>{
    if(!trainCostOk(P(),p)){
      const u=CONFIG.units[p];
      if(['infantry','tank','jet','marine'].includes(p) && troopCnt(P())+u.batch>troopCap(P()))
        log('sys',`⚠ OVER CAPACITY — barracks support ${fmt(troopCap(P()))} troops, you have ${fmt(troopCnt(P()))} (a razed Barracks lowers the cap). Build Barracks to train more.`);
      else if(p==='turret' && P().army.turret+u.batch>turretCap(P()))
        log('sys',`⚠ TURRET LIMIT — max 1 turret per acre (${fmt(turretCap(P()))}). EXPLORE more land.`);
      else log('sys','Cannot train: check gold and food.');
      render(); return;
    }
    if(!spend(1)) return;
    doTrain(P(),p);
    log('eco',`${CONFIG.units[p].i} Trained ${CONFIG.units[p].batch}× ${CONFIG.units[p].n} — ready for deployment.`);
    afterAction();
  },
  hireGeneral:(p)=>{
    const me=P(), g=CONFIG.generals[p];
    if(!g || !G.generalPool.includes(p)){ log('sys','That commander is no longer available.'); render(); return; }
    if(me.generals.length>=CONFIG.generalsCfg.maxActive){ log('sys',`⚠ HIGH COMMAND FULL — max ${CONFIG.generalsCfg.maxActive} active commanders.`); render(); return; }
    if(me.res.gold<g.g){ log('sys','Cannot afford that commission.'); render(); return; }
    if(!spend(1)) return;
    doHireGeneral(me,p);
    log('sys',`🎖 ${g.n} assumes command — ${g.tip}`);
    afterAction();
  },

  /* ---- war ---- */
  target:(p)=>{ UI.attackTarget=p; knReset(); render(); },
  attack:(p,q)=>{
    const t=byId(UI.attackTarget); if(!t||!t.alive) return;
    const mode=q||'ground';
    const ops=(P().opsThisTurn[t.id]||0);
    if(ops>=CONFIG.maxOpsPerTarget){
      log('war',`⚔️ ${nm(t)} is on HIGH ALERT — you have hit them ${ops} times this turn. Wait until next turn to attack again.`);
      render(); return;
    }
    if(!spend(2)) return;
    P().opsThisTurn[t.id]=(ops)+1;
    const r=resolveAttack(P(),t,parseInt(p,10)/100,mode);
    if(r) showAttackResult(mode,r);
    afterAction();
  },
  scud:()=>{
    const t=byId(UI.attackTarget); if(!t||!t.alive||P().army.scud<1) return;
    if(!spend(1)) return;
    P().opsThisTurn[t.id]=(P().opsThisTurn[t.id]||0)+1;
    scudStrike(P(),t);
    afterAction();
  },
  nuke:()=>{
    const t=byId(UI.attackTarget); if(!t||!t.alive||P().army.warhead<1||!hasTech(P(),'icbm')) return;
    if(!spend(2)) return;
    deployNuke(P(),t);
    afterAction();
  },

  /* ---- espionage ---- */
  spy:(p,q)=>{
    const t=byId(p); if(!t||!t.alive) return;
    const ops=(P().opsThisTurn[t.id]||0);
    if(ops>=CONFIG.maxOpsPerTarget){
      log('spy',`🕶️ ${nm(t)} is on HIGH ALERT — your network is burned there this turn. Try a different target or end your turn.`);
      render(); return;
    }
    if(!spend(1)) return;
    P().opsThisTurn[t.id]=(ops)+1;
    spyMission(P(),t,q);
    afterAction();
  },

  /* ---- science ---- */
  tech:(p)=>{
    const t=techOf(p), me=P();
    if(!availTechs(me).includes(t)||me.res.gold<t.g){ log('sys','Research unavailable.'); render(); return; }
    if(!spend(1)) return;
    doResearch(me,t);
    log('eco',`🔬 Research complete: ${t.n} — ${t.d}`);
    afterAction();
  },
  nukeAdv:()=>{
    const me=P();
    if(me.b.nuclearFacility<1||!hasTech(me,'nuclearPhysics')||me.nukeProg>=CONFIG.warhead.researchNeeded) return;
    if(!spend(1)) return;
    me.nukeProg=Math.min(CONFIG.warhead.researchNeeded, me.nukeProg+2);
    log('eco',`☢️ Warhead research advanced: ${me.nukeProg}/${CONFIG.warhead.researchNeeded}. Keep going — you need to reach ${CONFIG.warhead.researchNeeded} to assemble.`);
    afterAction();
  },
  assemble:()=>{
    const me=P(), W=CONFIG.warhead;
    if(me.nukeProg<W.researchNeeded||me.res.gold<W.g||me.res.oil<W.oil) { log('sys','Warhead assembly requirements not met.'); render(); return; }
    if(!spend(1)) return;
    me.res.gold-=W.g; me.res.oil-=W.oil; me.army.warhead++;
    log('nuke','☢️ WARHEAD ASSEMBLED. The bomb is ready. Now research the ICBM Program tech, then deploy it while ranked #1 to win.');
    afterAction();
  },

  /* ---- diplomacy ---- */
  diplo:(p,q)=>{
    const t=byId(p), me=P();
    if(!t||!t.alive) return;
    // gold envoy cost for alliance/peace proposals — checked before spend, deducted after
    let envoyCost=0;
    if((q==='ally'||q==='peace')){
      envoyCost=CONFIG.diploCost[q==='ally'?'ally':'peace'];
      if(me.res.gold<envoyCost){ log('diplo',`🤝 Not enough gold to send an envoy — need ${fmt(envoyCost)} gold.`); render(); return; }
    }
    if(!spend(1)) return;
    if(envoyCost>0){
      me.res.gold-=envoyCost;
      log('diplo',`🤝 Spent ${fmt(envoyCost)} gold dispatching envoys to ${nm(t)}.`);
    }
    if(q==='ally'){
      const base=CONFIG.profiles[t.personality].acceptAlly;
      const ratio=score(me)/Math.max(score(t),1);
      const earlyWary=clamp(G.turn/8,0.25,1); // nations are suspicious of unknown powers early-game
      const ok = ratio>0.5 && ratio<2.5 && chance((base + (rel(me,t)==='war'?-0.3:0))*earlyWary);
      if(ok){ setRel(me,t,'alliance'); log('diplo',`🤝 ${nm(t)} accepted your alliance proposal. They count toward your Domination victory.`); }
      else log('diplo',`🤝 ${nm(t)} rejected your alliance proposal. ${G.turn<8?'Nations distrust strangers early in the game — build power and try again later.':'Try again when you are closer in power.'}`);
    } else if(q==='war'){
      setWar(me,t);
    } else if(q==='peace'){
      const ok = chance(score(t)<score(me)?0.7:0.35);
      if(ok){ setRel(me,t,'peace'); log('diplo',`🕊️ ${nm(t)} accepted a peace treaty. Hostilities have ended.`); }
      else log('diplo',`🕊️ ${nm(t)} refused your peace offer. The war continues.`);
    } else if(q==='vassal'){
      if(!['alliance','vassal','master'].includes(rel(me,t)) && score(t)<score(me)*0.25){
        setRel(me,t,'vassal','master');
        log('diplo',`♟️ ${nm(t)} capitulated — now your VASSAL. They will pay 10% of their gold as tribute each turn.`);
      } else log('diplo',`♟️ ${nm(t)} refused to surrender. Their score must be below 25% of yours to vassalize them.`);
    } else if(q==='break'){
      setRel(me,t,'peace');
      log('diplo',`You dissolved the alliance with ${nm(t)}. Relations return to neutral peace.`);
    }
    afterAction();
  },
  endTurn: ()=>endTurn()  // live-call so the MP wrapper in multiplayer.js is always used
});

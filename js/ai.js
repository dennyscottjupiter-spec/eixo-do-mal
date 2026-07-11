'use strict';
/* =====================================================================
   EIXO DO MAL — ai.js
   Layer 5: AI brains — one greedy decision function × five weight maps
   ===================================================================== */
let microIdx=0;
/* micro-turn: one cheap move by one rotating AI after each player action.
   Keeps the world feeling alive without overwhelming the player. */
function aiMicro(){
  if(G.over) return;
  const ais=G.nations.filter(n=>!n.isPlayer&&n.alive);
  if(!ais.length) return;
  const n=ais[microIdx++ % ais.length];
  const inc=incomes(n), up=upkeep(n);
  if(freeLand(n)<2){ n.land+=rint(6,12); return; }   // AIs explore for room to build
  if(inc.food-up.food<0 && doBuild(n,'farm')) return;
  if(chance(0.5)){ if(aiTrainWeighted(n)) return; }
  if(aiBuildWeighted(n)) return;
  n.res.gold += Math.floor(n.res.pop*0.12);  // hustle: minor tax collection
}
function aiBuildWeighted(n){
  const Pf=CONFIG.profiles[n.personality];
  const w={}; for(const k in Pf.build) if(buildCostOk(n,k)) w[k]=Pf.build[k];
  const key=weightedPick(w); if(!key) return false;
  return doBuild(n,key);
}
function aiTrainWeighted(n){
  const Pf=CONFIG.profiles[n.personality];
  const w={}; for(const k in Pf.train) if(trainCostOk(n,k)) w[k]=Pf.train[k];
  const key=weightedPick(w); if(!key) return false;
  return doTrain(n,key);
}
function aiResearch(n){
  const av=availTechs(n).filter(t=>n.res.gold>=t.g*1.5); // keep a cash buffer
  if(!av.length) return false;
  return doResearch(n, av.sort((a,b)=>a.g-b.g)[0]);
}
function aiSpy(n){
  if(n.army.spy<3) return false;
  const targets=G.nations.filter(x=>x!==n&&x.alive&&!['alliance','vassal','master'].includes(rel(n,x)));
  if(!targets.length) return false;
  const t=targets.sort((a,b)=>b.res.gold-a.res.gold)[0];
  spyMission(n,t, chance(0.3)?'sabotage':'steal');
  return true;
}
function aiConsiderAttack(n){
  if(G.turn<DCfg().atkGrace) return false;
  const Pf=CONFIG.profiles[n.personality];
  let targets=G.nations.filter(x=>x!==n&&x.alive&&(x.hitThisCycle||0)<2&&!['alliance','vassal','master'].includes(rel(n,x)));
  if(!targets.length) return false;
  let t=null, needed=Pf.ratio;
  if(n.personality==='defensive'){
    // defensive AIs never start wars — they only counterattack their last aggressor
    const ag = n.lastAttackedBy && byId(n.lastAttackedBy);
    if(!ag || !ag.alive || rel(n,ag)!=='war') return false;
    t=ag; needed=0.8;
  } else {
    if(G.coalition && rel(n,P())==='war' && targets.includes(P())) t=P();
    else t=targets.sort((a,b)=>score(a)-score(b))[0];        // hunt the weakest
  }
  // pick attack mode: air if lots of jets, marine if lots of marines, else ground
  let mode='ground';
  if(n.army.jet>=10 && chance(0.3)) mode='air';
  else if(n.army.marine>=10 && chance(0.25)) mode='marine';
  let commit={};
  if(mode==='air') commit={jet:Math.floor(n.army.jet*0.7)};
  else if(mode==='marine') commit={marine:Math.floor(n.army.marine*0.7)};
  else commit={infantry:Math.floor(n.army.infantry*0.7),tank:Math.floor(n.army.tank*0.7)};
  const commitTotal=Object.values(commit).reduce((s,v)=>s+v,0);
  if(atkPower(n,commit) >= defPower(t,mode)*needed && commitTotal>10){
    resolveAttack(n,t,0.7,mode);
    return true;
  }
  return false;
}
/* the long road to the bomb, step by step */
function aiNukeStep(n){
  if(n.res.gold<5000) return false;
  if(n.b.lab<1) return doBuild(n,'lab');
  if(!hasTech(n,'nuclearPhysics')){
    const av=availTechs(n).filter(t=>n.res.gold>=t.g);
    if(!av.length) return false;
    const phys=av.find(t=>t.id==='nuclearPhysics');
    return doResearch(n, phys || av.sort((a,b)=>a.g-b.g)[0]);
  }
  if(n.b.nuclearFacility<1) return doBuild(n,'nuclearFacility');
  if(!hasTech(n,'icbm')){
    const ic=availTechs(n).find(t=>t.id==='icbm');
    if(ic && n.res.gold>=ic.g) return doResearch(n,ic);
  }
  if(n.nukeProg<CONFIG.warhead.researchNeeded){ n.nukeProg=Math.min(CONFIG.warhead.researchNeeded,n.nukeProg+1); return true; }
  if(n.army.warhead<1 && hasTech(n,'icbm')){
    const W=CONFIG.warhead;
    if(n.res.gold>=W.g && n.res.oil>=W.oil){
      n.res.gold-=W.g; n.res.oil-=W.oil; n.army.warhead++;
      log('nuke',`☢ Intelligence reports: ${nm(n)} has assembled a NUCLEAR WARHEAD.`);
      return true;
    }
    return false;
  }
  if(n.army.warhead>0 && hasTech(n,'icbm')){
    const en=G.nations.filter(x=>x!==n&&x.alive&&!['alliance','vassal','master'].includes(rel(n,x)));
    if(en.length){ deployNuke(n, en.sort((a,b)=>score(b)-score(a))[0]); return true; }
  }
  return false;
}
function aiDiplomacy(n){
  // anti-player coalition: kicks in if you've been #1 for 5+ straight turns
  if(G.coalition && rel(n,P())!=='war' && rel(n,P())!=='vassal' && chance(0.30)){
    setWar(n,P());
    log('diplo',`⚠️ ${nm(n)} has joined the coalition against you!`);
    return;
  }
  // coalition betrayal: allied AI may tear up their pact under pressure
  if(G.coalition && rel(n,P())==='alliance' && chance(0.20)){
    setRel(n,P(),'peace');
    log('diplo',`💔 BETRAYAL — ${nm(n)} has torn up their alliance with you, bowing to coalition pressure. They are now neutral.`);
    return;
  }
  // occasional AI–AI alliances
  if(chance(0.10)){
    const cands=G.nations.filter(x=>x!==n&&!x.isPlayer&&x.alive&&rel(n,x)==='peace');
    if(cands.length){
      const t=pick(cands);
      if(chance(CONFIG.profiles[t.personality].acceptAlly)){
        setRel(n,t,'alliance');
        log('diplo',`${nm(n)} and ${nm(t)} signed a secret pact of alliance.`);
      }
    }
  }
  // sue for peace when badly losing a war against the player
  if(rel(n,P())==='war' && score(n)<score(P())*0.4 && chance(0.25)){
    setRel(n,P(),'peace');
    log('diplo',`${nm(n)} unilaterally sued for peace with you, fearing annihilation.`);
  }
}
/* HIGH COMMAND — rival AIs race the player for the shared, finite general pool.
   Probability comes entirely from DCfg().aiHire (no hardcoded threshold here);
   the 2× war-chest gate just keeps the AI from going broke on a commander. */
function aiHireStep(n){
  if(!(G.generalPool&&G.generalPool.length)) return false;
  if((n.generals||[]).length>=CONFIG.generalsCfg.maxActive) return false;
  const avail=G.generalPool.filter(id=>n.res.gold>=CONFIG.generals[id].g);
  if(!avail.length) return false;
  const cheapest=avail.reduce((a,b)=>CONFIG.generals[a].g<=CONFIG.generals[b].g?a:b);
  if(n.res.gold <= CONFIG.generals[cheapest].g*2) return false;   // keep a war chest
  if(!chance(DCfg().aiHire)) return false;
  const best=avail.reduce((a,b)=>CONFIG.generals[a].g>=CONFIG.generals[b].g?a:b);  // strongest affordable
  doHireGeneral(n,best);
  log('intel',`📡 Intel: ${nm(n)} has appointed ${CONFIG.generals[best].n} ("${CONFIG.generals[best].title}") to their high command.`);
  return true;
}
/* macro-turn: each AI gets a budget of decisions at end of turn (scales with difficulty) */
function aiMacro(n){
  const dc=DCfg();
  for(let i=0;i<dc.aiBudget;i++){
    if(!n.alive||G.over) return;
    const up=upkeep(n), inc=incomes(n);
    if(freeLand(n)<2){ n.land+=rint(6,12); continue; }
    if(n.res.food < up.food*2 && inc.food-up.food<0 && doBuild(n,'farm')) continue;
    if(G.turn>30 && chance(0.35) && aiNukeStep(n)) continue;
    if(chance(0.20) && aiResearch(n)) continue;
    if(chance(CONFIG.profiles[n.personality].spy) && aiSpy(n)) continue;
    if(chance(0.5) ? (aiBuildWeighted(n)||aiTrainWeighted(n)) : (aiTrainWeighted(n)||aiBuildWeighted(n))) continue;
    n.res.gold += Math.floor(n.res.pop*0.12);
  }
  if(n.alive && !G.over && chance(dc.aiAtk)) aiConsiderAttack(n);
  if(n.alive && !G.over) aiDiplomacy(n);
  if(n.alive && !G.over) aiHireStep(n);   // last, so a fresh hire can't be lost to this turn's own battle
}

'use strict';
/* =====================================================================
   EIXO DO MAL — combat.js
   Layer 3: combat, spies, missiles, nukes
   ===================================================================== */
/* mode: 'ground'|'air'|'marine' — controls which unit pools fight */
function atkPower(n,units){
  const f=fb(n), pen=n.oilShort?0.5:1;
  return ((units.infantry||0)*1 + (units.tank||0)*4*pen + (units.jet||0)*6*pen + (units.marine||0)*3)
         * (n.morale/100) * (f.atk||1) * gBonus(n,'atk') * (hasTech(n,'guided')?1.15:1);
}
function defPower(n,mode){
  const f=fb(n), pen=n.oilShort?0.5:1, gd=gBonus(n,'def');
  const lastStand = totalBuildings(n)<=3 ? 1.5 : 1;
  if(mode==='air'){
    // air attacks: ground troops don't help much, anti-air (jets+turrets) is the counter
    return (n.army.jet*6 + n.army.turret*3) * (1 + n.b.bunker*0.03) * (f.def||1) * gd * lastStand;
  }
  if(mode==='marine'){
    // marine landings: turrets halved (beach gaps), bunker bonus halved
    return (n.army.infantry*1.2 + n.army.tank*5*pen + n.army.jet*5*pen + n.army.marine*3 + n.army.turret*2)
           * (1 + n.b.bunker*0.025) * (f.def||1) * gd * lastStand;
  }
  // ground (default)
  return (n.army.infantry*1.2 + n.army.tank*5*pen + n.army.jet*5*pen + n.army.turret*4)
         * (1 + n.b.bunker*0.05) * (f.def||1) * gd * lastStand;
}
/* Battlefield mortality: the losing side rolls once to lose one random hired
   general permanently (NOT returned to the pool — dead, unlike a resignation). */
function generalCasualty(loser){
  if(!(loser.generals && loser.generals.length)) return;
  if(!chance(CONFIG.generalsCfg.deathOnDefeat)) return;
  const dead=loser.generals.splice(Math.floor(rnd()*loser.generals.length),1)[0];
  log('war',`🎖️ ${CONFIG.generals[dead].n} of ${nm(loser)} was KILLED IN ACTION — a commander lost to the enemy forever.`);
}
function lossCommit(n,commit,p){ for(const k of Object.keys(commit)) if(n.army[k]!==undefined) n.army[k]-=Math.floor((commit[k]||0)*p); }
function lossAll(n,p,keys){ const ks=keys||['infantry','tank','jet']; for(const k of ks) n.army[k]-=Math.floor(n.army[k]*p); }
function destroyRandomBuilding(n){
  const w={}; for(const k in n.b) if(n.b[k]>0) w[k]=n.b[k];
  const key=weightedPick(w); if(!key) return null;
  n.b[key]--; return CONFIG.buildings[key].n;
}

/* Resolve an attack. mode: 'ground' | 'air' | 'marine'.
   Returns false if the attack could not be launched (no valid units),
   otherwise { win, mode, attLoss, defLoss, loot, land, razed }. */
function resolveAttack(att,def,pct,mode){
  mode=mode||'ground';
  setWar(att,def);
  def.lastAttackedBy = att.id;
  def.hitThisCycle = (def.hitThisCycle||0)+1;
  const cnt=n=>n.army.infantry+n.army.tank+n.army.jet+n.army.marine;
  const a0=cnt(att), d0=cnt(def);

  // build commit pool by mode
  let commit={};
  if(mode==='air'){
    commit={jet:Math.floor(att.army.jet*pct)};
    if(commit.jet===0){ log('war',`✈️ ${nm(att)} tried an air strike but has no jets. Train Jet Fighters first.`); return false; }
  } else if(mode==='marine'){
    commit={marine:Math.floor(att.army.marine*pct)};
    if(commit.marine===0){ log('war',`⚓ ${nm(att)} tried a marine assault but has no Marines. Train some first.`); return false; }
  } else {
    commit={infantry:Math.floor(att.army.infantry*pct), tank:Math.floor(att.army.tank*pct)};
    if((commit.infantry||0)+(commit.tank||0)===0){ log('war',`${nm(att)} tried to attack but has no ground forces.`); return false; }
  }

  const ap=atkPower(att,commit)*(0.9+rnd()*0.2);
  const dp=defPower(def,mode)  *(0.9+rnd()*0.2);
  const stats=()=>({ attLoss:a0-cnt(att), defLoss:d0-cnt(def) });

  if(ap>dp){
    // ---- WIN ---- (defender is the losing side → rolls for a general casualty)
    generalCasualty(def);
    if(mode==='air'){
      // air: raze 2–4 buildings, intercept cost (jets lost ∝ defender jets)
      const jetLoss=Math.floor(commit.jet*(0.05 + def.army.jet*0.003));
      att.army.jet-=clamp(jetLoss,0,commit.jet);
      lossAll(def,0.10,['infantry','tank']);
      const nDest=rint(2,4); const destroyed=[];
      for(let i=0;i<nDest;i++){ const b=destroyRandomBuilding(def); if(b) destroyed.push(b); }
      att.morale=clamp(att.morale+8,20,150); def.morale=clamp(def.morale-12,20,150);
      log('war',`✈️ ${nm(att)} AIR STRIKE SUCCESS — ${nm(def)}'s air defenses failed! Lost ${jetLoss} jets to interception.`+
          (destroyed.length?` Razed: ${destroyed.join(', ')}.`:' No buildings hit.'));
      checkDestroyed(def); return { win:true, mode, ...stats(), loot:0, land:0, razed:destroyed };
    } else if(mode==='marine'){
      // marine: seize land 10%, loot 8%, raze 1–2 buildings, bypasses fortifications
      lossCommit(att,commit,0.15); lossAll(def,0.25,['infantry','tank','marine']);
      const loot=Math.floor(def.res.gold*0.08); def.res.gold-=loot; att.res.gold+=loot;
      const grab=Math.max(1,Math.floor(def.land*0.10)); def.land-=grab; att.land+=grab;
      const nDest=rint(1,2); const destroyed=[];
      for(let i=0;i<nDest;i++){ const b=destroyRandomBuilding(def); if(b) destroyed.push(b); }
      att.morale=clamp(att.morale+10,20,150); def.morale=clamp(def.morale-15,20,150);
      log('war',`⚓ ${nm(att)} MARINE LANDING SUCCESS — amphibious forces bypassed ${nm(def)}'s fortifications! Looted ${fmt(loot)} gold, seized ${grab} acres`+
          (destroyed.length?`. Razed: ${destroyed.join(', ')}.`:'.'));
      checkDestroyed(def); return { win:true, mode, ...stats(), loot, land:grab, razed:destroyed };
    } else {
      // ground: seize land 12%, loot 10%, raze 1–2 buildings
      lossCommit(att,commit,0.12); lossAll(def,0.30,['infantry','tank','jet']);
      const loot=Math.floor(def.res.gold*0.10); def.res.gold-=loot; att.res.gold+=loot;
      const grab=Math.max(2,Math.floor(def.land*0.12)); def.land-=grab; att.land+=grab;
      const nDest=rint(1,2); const destroyed=[];
      for(let i=0;i<nDest;i++){ const b=destroyRandomBuilding(def); if(b) destroyed.push(b); }
      att.morale=clamp(att.morale+10,20,150); def.morale=clamp(def.morale-15,20,150);
      log('war',`⚔️ ${nm(att)} WON — broke through ${nm(def)}'s defenses! Looted ${fmt(loot)} gold and seized ${grab} acres`+
          (destroyed.length?`. Razed: ${destroyed.join(', ')}.`:'.'));
      checkDestroyed(def); return { win:true, mode, ...stats(), loot, land:grab, razed:destroyed };
    }
  } else {
    // ---- LOSS ---- (attacker is the losing side → rolls for a general casualty)
    generalCasualty(att);
    if(mode==='air'){
      const jetLoss=Math.floor(commit.jet*(0.25 + def.army.jet*0.005));
      att.army.jet-=clamp(jetLoss,0,commit.jet);
      att.morale=clamp(att.morale-10,20,150); def.morale=clamp(def.morale+8,20,150);
      log('war',`✈️ ${nm(def)} AIR DEFENSE HELD — ${nm(att)}'s jets were repelled, ${jetLoss} shot down. Their AA grid is formidable.`);
    } else if(mode==='marine'){
      lossCommit(att,commit,0.35); lossAll(def,0.08,['infantry','tank','marine']);
      att.morale=clamp(att.morale-15,20,150); def.morale=clamp(def.morale+10,20,150);
      log('war',`⚓ ${nm(def)} REPELLED THE LANDING — ${nm(att)}'s marines were cut down on the beach. Heavy losses.`);
    } else {
      lossCommit(att,commit,0.30); lossAll(def,0.10,['infantry','tank','jet']);
      att.morale=clamp(att.morale-15,20,150); def.morale=clamp(def.morale+10,20,150);
      log('war',`🛡️ ${nm(def)} DEFENDED — repelled ${nm(att)}'s assault. The attackers retreated with heavy losses.`);
    }
    checkDestroyed(att); return { win:false, mode, ...stats(), loot:0, land:0, razed:[] };
  }
}

/* SCUD strike: consumes one missile, may level buildings. Jets intercept. */
function scudStrike(att,def){
  att.army.scud--; setWar(att,def); def.lastAttackedBy=att.id;
  def.hitThisCycle=(def.hitThisCycle||0)+1;
  const hitP = clamp(0.75 - def.army.jet*0.005, 0.2, 0.9);
  if(chance(hitP)){
    const destroyed=[]; const nDest=rint(2,3);
    for(let i=0;i<nDest;i++){ const b=destroyRandomBuilding(def); if(b) destroyed.push(b); }
    log('war',`🚀 SCUD missile from ${nm(att)} hit ${nm(def)}${destroyed.length?` — destroyed: ${destroyed.join(', ')}.`:' — landed in empty fields, no buildings hit.'}`);
    checkDestroyed(def);
  } else {
    log('war',`🚀 ${nm(def)}'s jets intercepted and shot down the SCUD fired by ${nm(att)}. No damage.`);
  }
}

/* Covert operation. Uses the whole spy network. */
function spyMission(att,def,mission){
  if(att.army.spy<1){ if(att.isPlayer) log('spy','You have no spies. Train some first.'); return; }
  const enc = hasTech(def,'encryption')?1.15:1;
  const p = clamp(att.army.spy/(Math.max(def.army.spy,1)*1.5*enc),0.05,0.95);
  if(chance(p)){
    if(mission==='steal'){
      const amt=Math.floor(def.res.gold*(0.05+rnd()*0.10));
      def.res.gold-=amt; att.res.gold+=amt;
      if(att.isPlayer)
        log('spy',`🕶️ Your spies stole ${fmt(amt)} gold from ${nm(def)} and wired it to your treasury.`);
      else if(def.isPlayer)
        log('spy',`🕶️ ${nm(att)} agents raided your treasury — ${fmt(amt)} gold stolen.`);
      else if(chance(0.5))
        log('intel',`📡 Reports: ${nm(att)} agents raided ${nm(def)}'s treasury.`);
    } else if(mission==='sabotage'){
      const b=destroyRandomBuilding(def);
      if(att.isPlayer)
        log('spy', b?`🕶️ Sabotage! Your agents blew up ${nm(def)}'s ${b}.`
                    :`🕶️ Your saboteurs infiltrated ${nm(def)} but found nothing left to destroy.`);
      else if(def.isPlayer)
        log('spy', b?`🕶️ ${nm(att)} saboteurs destroyed your ${b}!`
                    :`🕶️ ${nm(att)} agents infiltrated your territory but found nothing to destroy.`);
      else if(b && chance(0.5))
        log('intel',`📡 Reports: ${nm(att)} agents struck inside ${nm(def)}, destroying a ${b}.`);
      checkDestroyed(def);
    } else if(mission==='killpop'){
      const killed=Math.floor(def.res.pop*(0.05+rnd()*0.08));
      def.res.pop-=killed;
      if(att.isPlayer)
        log('spy',`🕶️ Your agents poisoned ${nm(def)}'s water supply — ${fmt(killed)} citizens died.`);
      else if(def.isPlayer)
        log('spy',`🕶️ ${nm(att)} poisoned your water supply — ${fmt(killed)} of your citizens died.`);
      checkDestroyed(def);
    } else { // intel
      att.intel[def.id]=G.turn;
      if(att.isPlayer)
        log('spy',`🕶️ Intel report acquired on ${nm(def)}: army, gold, and building counts are now visible for 5 turns.`);
    }
  } else {
    const lost=Math.max(1,Math.floor(att.army.spy*(0.1+rnd()*0.2)));
    att.army.spy-=lost;
    if(att.isPlayer)
      log('spy',`🕶️ Mission failed — ${lost} of your spies were caught and captured by ${nm(def)}.`);
    else if(def.isPlayer)
      log('intel',`📡 You caught ${lost} of ${nm(att)}'s spies trying to infiltrate your territory.`);
  }
}

/* Nuclear strike. The endgame button. */
function deployNuke(att,def){
  att.army.warhead--;
  setWar(att,def);
  def.res.pop = Math.floor(def.res.pop*0.30);
  for(const k in def.b) def.b[k] = Math.ceil(def.b[k]*0.40);
  def.morale = 20;
  log('nuke',`☢️ ${nm(att)} DETONATED A NUCLEAR WARHEAD over ${nm(def).toUpperCase()}. 70% of their population wiped out. The world holds its breath.`);
  showBlast();
  checkDestroyed(def);
  if(att.isPlayer){
    if(rankOf(att)===1) winGame('nuclear');
    else log('nuke','☢️ You deployed the bomb, but you are not ranked #1. Climb to the top and strike again for the nuclear victory.');
  } else {
    if(rankOf(att)===1 && !G.over) loseGame(`${nm(att)} achieved nuclear supremacy. Your era is over.`);
  }
}

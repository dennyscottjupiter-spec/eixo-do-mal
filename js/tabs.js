'use strict';
/* =====================================================================
   EIXO DO MAL — tabs.js
   Layer 7b: the 7 tab content renderers, split out of render.js
   ===================================================================== */
function intelStr(t){
  const fresh = P().intel[t.id]!==undefined && (G.turn-P().intel[t.id])<=5;
  if(!fresh) return `<span class="muted">army ??? · gold ??? · bldgs ??? <span class="dim">(run INTEL)</span></span>`;
  return `<span class="c">army ${fmt(troopCnt(t))} · gold ${fmt(t.res.gold)} · bldgs ${totalBuildings(t)} · spies ${fmt(t.army.spy)}</span>`;
}
function targetsOf(){ return G.nations.filter(t=>!t.isPlayer&&t.alive); }

function renderTabBuild(me){
  let h='';
  const fl=freeLand(me);
  h+=`<div class="sec">CONSTRUCT — 1 action each · <span class="${fl<1?'r':'dim'}">free land: ${fmt(fl)} acres</span></div>`;
  const BW={oilField:'Fuels tanks and jets every turn — running out cuts their combat power by 50%.',farm:'Feeds army and population. Famine kills 5% pop and collapses morale every turn — build this first.',factory:'Multiplies ALL building output up to 2×. Every bank, farm, and oil field earns more when you have factories.',bank:'Your biggest gold income source — 60 gold/turn each. Gold pays for buildings, troops, tech, and loans.',barracks:'Raises troop capacity by 100. You cannot train more infantry/tanks/jets than your barracks allow.',bunker:'Adds +5% defense per bunker. Stack them to make your territory a fortress against invasions.',lab:'Unlocks the entire tech tree. Without a lab you cannot research ANYTHING — including the nuclear path.',nuclearFacility:'Passively advances warhead research by 1 step/turn. Step 2 on the nuclear path (requires Nuclear Physics tech).'};
  for(const k in CONFIG.buildings){
    const b=CONFIG.buildings[k], lock=b.req&&!hasTech(me,b.req);
    const tip=`Build a ${b.n}: ${b.d}. Costs ${fmt(b.g)} gold and ${b.ind} industry.${lock?' Requires Nuclear Physics tech first.':''}`;
    const ltip=`${b.n} — ${BW[k]||b.d}`;
    h+=`<div class="row"><span class="grow" title="${ltip}">${b.i} <b>${b.n}</b> <span class="dim">(${me.b[k]})</span><br><span class="muted">${b.d}${lock?' — <span class="r">requires Nuclear Physics</span>':''}</span></span>`+
       `<span class="dim">${fmt(b.g)}💰 ${b.ind}⚙️</span>`+
       `<button class="btn" data-a="build" data-p="${k}" title="${tip}" ${(!buildCostOk(me,k)||G.actions<1)?'disabled':''}>BUILD</button></div>`;
  }
  return h;
}

function renderTabTrain(me){
  let h='';
  h+=`<div class="sec">TRAIN — 1 action per batch · capacity ${fmt(troopCnt(me))}/${fmt(troopCap(me))}</div>`;
  const UW={infantry:'Cheap front-line soldiers. Good in large numbers for both attack and defense. No oil upkeep.',tank:'4× attack power. Heavy armor for breakthroughs — needs oil or fights at 50% strength.',jet:'6× attack power and intercepts enemy SCUDs. Powers the AIR STRIKE mode. Oil-hungry but deadly.',spy:'Enables covert ops: steal gold, blow up buildings, poison population, gather intel. More spies = higher success rate.',turret:'Static defense tower — holds the line at no oil or food cost. Cannot attack, only defend.',marine:'Elite amphibious troops (atk 3, def 3). Marine Assault bypasses half of enemy turrets and bunker fortifications — great vs heavily-fortified nations.',scud:'One-use missile: destroys 1-2 enemy buildings from a distance. Enemy jets may intercept it.'};
  for(const k in CONFIG.units){
    const u=CONFIG.units[k];
    const desc=u.atk?`Atk ${u.atk} / Def ${u.def} — good for ground combat`:k==='spy'?'Used for covert ops: steal gold, sabotage, gather intel':k==='turret'?`Static defense tower — Def ${u.def}, cannot attack`:'Missile — destroys enemy buildings from a distance';
    const tip=`Train ${u.batch}× ${u.n}. ${desc}. Costs ${fmt(unitGoldCost(me,k))} gold.`;
    const ltip=`${u.n} — ${UW[k]||desc}`;
    const capTag=k==='turret'?` / cap ${fmt(turretCap(me))}`:'';
    h+=`<div class="row"><span class="grow" title="${ltip}">${u.i} <b>${u.n}</b> <span class="dim">(own ${fmt(me.army[k])}${capTag})</span><br><span class="muted">${u.atk?`atk ${u.atk} / def ${u.def}`:k==='spy'?'covert operations':k==='turret'?`static defense / def ${u.def}`:'destroys enemy buildings'}</span></span>`+
       `<span class="dim">${fmt(unitGoldCost(me,k))}💰 ${u.f*u.batch}🌾</span>`+
       `<button class="btn" data-a="train" data-p="${k}" title="${tip}" ${(!trainCostOk(me,k)||G.actions<1)?'disabled':''}>TRAIN ×${u.batch}</button></div>`;
  }
  h+=renderHighCommand(me);
  return h;
}

/* HIGH COMMAND — hireable named commanders, drawn from a shared pool the
   rival AIs also bid on (see aiHireGeneral in ai.js). Rows follow the same
   .row/.sec/.dim vocabulary as the unit list above — no new CSS needed. */
function renderHighCommand(me){
  const GC=CONFIG.generalsCfg;
  let h=`<div class="sec">🎖 HIGH COMMAND · ${me.generals.length}/${GC.maxActive} slots</div>`;
  for(const id of me.generals){
    const g=CONFIG.generals[id];
    h+=`<div class="kv" title="${g.tip} Salary ${fmt(g.up)}💰/turn."><span>${g.i} <b>${g.n}</b> <span class="dim">(${g.title})</span></span><span class="dim">−${fmt(g.up)}💰/turn</span></div>`;
  }
  if(!G.generalPool.length){
    h+=`<div class="muted">No candidates left — the war consumed them all.</div>`;
  } else {
    for(const id of G.generalPool){
      const g=CONFIG.generals[id];
      const full=me.generals.length>=GC.maxActive, short=me.res.gold<g.g;
      const tip=`${g.tip} Costs ${fmt(g.g)} gold + ${fmt(g.up)} gold/turn salary.${full?' HIGH COMMAND is full.':short?' Not enough gold.':''}`;
      h+=`<div class="row"><span class="grow" title="${tip}">${g.i} <b>${g.n}</b> <span class="dim">(${g.title})</span><br><span class="muted">${g.tip}</span></span>`+
         `<span class="dim">${fmt(g.g)}💰 +${fmt(g.up)}💰/t</span>`+
         `<button class="btn" data-a="hireGeneral" data-p="${id}" title="${tip}" ${(full||short||G.actions<1)?'disabled':''}>HIRE</button></div>`;
    }
  }
  return h;
}

function renderTabMarket(me){
  let h='';
  const M=CONFIG.market;
  h+=`<div class="sec">BLACK MARKET — 1 action per lot of ${M.lot}</div>`;
  h+=`<div class="muted" style="margin-bottom:6px">On-hand: 🛢️ ${fmt(me.res.oil)} oil · 🌾 ${fmt(me.res.food)} food · 💰 ${fmt(me.res.gold)} gold</div>`;
  const MWHY={oil:'Needed by tanks and jets — running low cuts their combat power by 50%. Sell surplus; buy before your oil delta goes negative.',food:'Feeds your army and population. Famine kills 5% pop per turn. Sell excess; buy immediately if your food delta is red.'};
  for(const res of ['oil','food']){
    const ic=res==='oil'?'🛢️':'🌾';
    h+=`<div class="row"><span class="grow" title="${MWHY[res]}">${ic} <b>${res.toUpperCase()}</b> <span class="dim">buy ${M[res].buy}💰 · sell ${M[res].sell}💰 each</span></span>`+
       `<button class="btn cy" data-a="market" data-p="${res}" data-q="buy" title="Spend ${M.lot*M[res].buy} gold to buy ${M.lot} ${res}. Costs 1 action." ${(me.res.gold<M.lot*M[res].buy||G.actions<1)?'disabled':''}>BUY ${M.lot}</button>`+
       `<button class="btn" data-a="market" data-p="${res}" data-q="sell" title="Sell ${M.lot} ${res} for ${M.lot*M[res].sell} gold. Costs 1 action." ${(me.res[res]<M.lot||G.actions<1)?'disabled':''}>SELL ${M.lot}</button></div>`;
  }
  const rate=((G.imfRate||0.08)*100).toFixed(1), debt=me.debt||0;
  const overleveraged=debt>score(me)*0.8;
  h+=`<div class="sec">🏦 INTERNATIONAL MONETARY FUND — 1 action each</div>`;
  h+=`<div class="muted" style="margin-bottom:6px">Current interest rate: <b class="${parseFloat(rate)>=12?'r':parseFloat(rate)>=9?'c':'g'}">${rate}%/turn</b> (compound, changes each turn) · Debt: <b class="${debt>0?'r':'g'}">${fmt(debt)} gold</b>${debt>0?' — subtracts from your net-worth':''}</div>`;
  h+=`<div class="row" style="flex-wrap:wrap;gap:6px"><span class="grow dim">BORROW${overleveraged?' <span class="r">(over-leveraged — repay first)</span>':''}</span>`+
    [1000,2500,5000].map(amt=>`<button class="btn cy" data-a="loan" data-p="${amt}" title="Borrow ${fmt(amt)} gold from the IMF. Repaid with ${rate}% compound interest per turn. IMF refuses if debt exceeds 80% of your net-worth." ${(overleveraged||G.actions<1)?'disabled':''}>+${fmt(amt)}</button>`).join('')+`</div>`;
  h+=`<div class="row" style="flex-wrap:wrap;gap:6px"><span class="grow dim">REPAY${debt<=0?' <span class="g">(no debt)</span>':''}</span>`+
    [1000,5000].map(amt=>`<button class="btn" data-a="repay" data-p="${amt}" title="Pay down ${fmt(amt)} gold of IMF debt. Costs 1 action." ${(debt<=0||me.res.gold<amt||G.actions<1)?'disabled':''}>−${fmt(amt)}</button>`).join('')+
    `<button class="btn gr" data-a="repay" data-p="all" title="Pay off your entire IMF debt in one action." ${(debt<=0||me.res.gold<debt||G.actions<1)?'disabled':''}>REPAY ALL</button></div>`;
  return h;
}

function renderTabAttack(me){
  let h='';
  const t=UI.attackTarget&&byId(UI.attackTarget);
  if(!t||!t.alive){
    h+=`<div class="sec">SELECT TARGET — attack costs 2 actions</div>`;
    for(const x of targetsOf()){
      const r=rel(me,x), block=['alliance','vassal'].includes(r);
      const atkOps=(P().opsThisTurn&&P().opsThisTurn[x.id])||0;
      const atkCap=atkOps>=CONFIG.maxOpsPerTarget;
      const tltip=block?`${nm(x)} is your ${r} — you cannot attack allies or vassals.`:atkCap?`${nm(x)} is on HIGH ALERT — already hit ${atkOps} times this turn. Wait for next turn.`:`${nm(x)} (ranked #${rankOf(x)}) — click ENGAGE to plan an assault. Run SPY → INTEL first to reveal their army and gold.`;
      h+=`<div class="row"><span class="grow" title="${tltip}">${fb(x).flag} <b>${nm(x)}</b> <span class="dim">#${rankOf(x)}</span> ${REL_ICON[r]||''}${atkCap?' <span class="r">· HIGH ALERT</span>':''}<br>${intelStr(x)}</span>`+
         `<button class="btn warn" data-a="target" data-p="${x.id}" title="${block?`Cannot attack — they are your ${r}`:atkCap?`${nm(x)} is on high alert — wait until next turn`:`Select ${nm(x)} as your attack target`}" ${(block||atkCap)?'disabled':''}>${block?(r==='vassal'?'VASSAL':'ALLY'):atkCap?'ALERT':'ENGAGE ▸'}</button></div>`;
    }
    if(!targetsOf().length) h+=`<div class="muted">No nations left to attack. You are alone among the ruins.</div>`;
  } else {
    h+=`<div class="sec">OFFENSIVE vs ${nm(t).toUpperCase()}</div>`;
    h+=`<div class="row"><span class="grow">${fb(t).flag} <b>${nm(t)}</b> — ${intelStr(t)}</span><button class="btn" data-a="back" title="Go back to the target list">◂ BACK</button></div>`;
    h+=`<div class="row"><span class="grow" title="Ground invasion: commit infantry + tanks. Win → seize land + loot gold + raze buildings. Lose → heavy troop casualties. Costs 2 actions.">⚔️ GROUND INVASION <span class="dim">(infantry+tanks · ▸2 actions · own: ${fmt(me.army.infantry)} inf, ${fmt(me.army.tank)} tanks)</span></span>`+
       [25,50,75,100].map(p=>`<button class="btn warn" data-a="attack" data-p="${p}" data-q="ground" title="Commit ${p}% of infantry+tanks. Win → loot gold + seize land. Lose → heavy casualties. Costs 2 actions." ${G.actions<2?'disabled':''}>${p}%</button>`).join('')+`</div>`;
    h+=`<div class="row"><span class="grow" title="Air strike: jets bomb enemy buildings (2–4 razed on hit). No land seized — jets risk interception by enemy jets. Costs 2 actions.">✈️ AIR STRIKE <span class="dim">(jets only · ▸2 actions · own: ${fmt(me.army.jet)} jets)</span></span>`+
       [50,100].map(p=>`<button class="btn warn" data-a="attack" data-p="${p}" data-q="air" title="Commit ${p}% of your jets in a bombing run — razes 2–4 buildings on success. Jets risk interception. Costs 2 actions." ${(G.actions<2||me.army.jet<1)?'disabled':''}>${p}%</button>`).join('')+`</div>`;
    h+=`<div class="row"><span class="grow" title="Marine assault: amphibious landing bypasses turrets and bunker fortifications. Seizes land + loots gold. Costs 2 actions.">⚓ MARINE ASSAULT <span class="dim">(marines only · ▸2 actions · own: ${fmt(me.army.marine)} marines)</span></span>`+
       [50,100].map(p=>`<button class="btn warn" data-a="attack" data-p="${p}" data-q="marine" title="Commit ${p}% of your marines in an amphibious assault — bypasses turrets and bunkers. Costs 2 actions." ${(G.actions<2||me.army.marine<1)?'disabled':''}>${p}%</button>`).join('')+`</div>`;
    h+=`<div class="row"><span class="grow" title="SCUD missile: destroys 1-2 enemy buildings from any range. Bypasses their army — but their jets may intercept it.">🚀 SCUD strike <span class="dim">(▸1 action, consumes 1 missile · own ${me.army.scud})</span></span>`+
       `<button class="btn warn" data-a="scud" title="Fire a SCUD missile — destroys 1–2 of their buildings. Costs 1 action and 1 missile." ${(me.army.scud<1||G.actions<1)?'disabled':''}>LAUNCH</button></div>`;
    const canNuke=me.army.warhead>0&&hasTech(me,'icbm');
    h+=`<div class="row"><span class="grow" title="${canNuke?'Nuclear warhead: wipes 70% of their population and 60% of their buildings. Win instantly if you are ranked #1.':'Requires: assembled warhead + ICBM Program tech. Path: Nuclear Physics → Nuclear Facility → advance research → assemble → ICBM.'}">☢️ NUCLEAR STRIKE <span class="dim">(▸2 actions${canNuke?'':' — needs warhead + ICBM Program'})</span></span>`+
       `<button class="btn warn" data-a="nuke" title="${canNuke?'Detonate a nuclear warhead — devastates the target. Win the game if you are ranked #1.':'You need an assembled warhead AND the ICBM Program tech to deploy this.'}" ${(!canNuke||G.actions<2)?'disabled':''}>☢️ DEPLOY</button></div>`;
  }
  return h;
}

function renderTabSpy(me){
  let h='';
  h+=`<div class="sec">COVERT OPS — 1 action · network: ${fmt(me.army.spy)} spies</div>`;
  for(const x of targetsOf()){
    const hasIntel=P().intel[x.id]!==undefined&&(G.turn-P().intel[x.id])<=5;
    const spyLtip=hasIntel?`Intel on ${nm(x)} is current — army, gold, and buildings are visible. Run ops below.`:`Run covert ops against ${nm(x)}. ??? means no intel yet — use INTEL first to reveal their army, gold, and buildings.`;
    const opsOnX=(P().opsThisTurn&&P().opsThisTurn[x.id])||0;
    const atCap=opsOnX>=CONFIG.maxOpsPerTarget;
    h+=`<div class="row"><span class="grow" title="${spyLtip}">${fb(x).flag} <b>${nm(x)}</b>${atCap?' <span class="r">· HIGH ALERT ('+opsOnX+'/'+CONFIG.maxOpsPerTarget+' ops)</span>':''}<br>${intelStr(x)}</span>`+
       `<button class="btn cy" data-a="spy" data-p="${x.id}" data-q="steal" title="Spies steal 5–15% of ${nm(x)}'s gold and transfer it to you." ${(G.actions<1||atCap)?'disabled':''}>STEAL</button>`+
       `<button class="btn cy" data-a="spy" data-p="${x.id}" data-q="sabotage" title="Saboteurs blow up one of ${nm(x)}'s buildings." ${(G.actions<1||atCap)?'disabled':''}>SABOTAGE</button>`+
       `<button class="btn cy" data-a="spy" data-p="${x.id}" data-q="killpop" title="Poison the water supply — kills 5–13% of ${nm(x)}'s population." ${(G.actions<1||atCap)?'disabled':''}>KILL POP</button>`+
       `<button class="btn cy" data-a="spy" data-p="${x.id}" data-q="intel" title="Get a full report on ${nm(x)}'s army, gold, and buildings. Valid for 5 turns." ${(G.actions<1||atCap)?'disabled':''}>INTEL</button></div>`;
  }
  return h;
}

function renderTabTech(me){
  let h='';
  h+=`<div class="sec">TECH TREE — 1 action each${me.b.lab<1?' · <span class="r">build a Research Lab first</span>':''}</div>`;
  const av=availTechs(me);
  for(const t of CONFIG.techs){
    const done=hasTech(me,t.id), can=av.includes(t)&&me.res.gold>=t.g;
    let st;
    if(done) st=`<span class="g">[RESEARCHED]</span>`;
    else if(av.includes(t)) st=`<button class="btn" data-a="tech" data-p="${t.id}" title="Research ${t.n}: ${t.d}. Costs ${fmt(t.g)} gold and 1 action." ${(!can||G.actions<1)?'disabled':''}>RESEARCH ${fmt(t.g)}💰</button>`;
    else {
      const prevTierTechs=CONFIG.techs.filter(x=>x.tier===t.tier-1).map(x=>x.n);
      const needsTier=t.tier>1&&!me.techs.some(id=>techOf(id).tier===t.tier-1);
      const needsReq=t.req&&!hasTech(me,t.req);
      const lockParts=[];
      if(needsTier) lockParts.push(`research any Tier ${t.tier-1} tech first (${prevTierTechs.join(' or ')})`);
      if(needsReq) lockParts.push(`also need ${techOf(t.req).n}`);
      if(me.b.lab<1) lockParts.push('build a Research Lab first');
      st=`<span class="r">[LOCKED — ${lockParts.join(' · ')}]</span>`;
    }
    const treqName=t.req?techOf(t.req).n:'';
    const techLtip=done?`${t.n} — already researched. Effect: ${t.d}.`
      :av.includes(t)?`Tier ${t.tier} upgrade: ${t.d}. Techs unlock in tier order — research lower tiers first.${treqName?' Also requires: '+treqName+'.':''}`
      :`Locked — complete at least one Tier ${t.tier-1} tech first.${treqName?' Also requires: '+treqName+'.':''}`;
    h+=`<div class="row"><span class="grow" title="${techLtip}"><span class="dim">T${t.tier}</span> <b>${t.n}</b><br><span class="muted">${t.d}</span></span>${st}</div>`;
  }
  h+=`<div class="sec">☢️ MANHATTAN-DO-MAL PROJECT</div>`;
  const W=CONFIG.warhead, phys=hasTech(me,'nuclearPhysics'), fac=me.b.nuclearFacility>0;
  h+=`<div class="muted">1. Nuclear Physics ${phys?'<span class="g">✔</span>':'✘'} → 2. Nuclear Facility ${fac?'<span class="g">✔</span>':'✘'} → 3. Research ×${W.researchNeeded} → 4. Assemble → 5. ICBM → 6. Deploy as #1 power = <b>VICTORY</b></div>`;
  h+=`<div class="row"><span class="grow">Warhead research <span class="dim">[${asciiBar(me.nukeProg,W.researchNeeded,14)}] ${me.nukeProg}/${W.researchNeeded} (+1 passive/turn with facility)</span></span>`+
     `<button class="btn" data-a="nukeAdv" title="Manually advance warhead research by 2 steps. Requires Nuclear Physics tech + Nuclear Facility. Costs 1 action." ${(!phys||!fac||me.nukeProg>=W.researchNeeded||G.actions<1)?'disabled':''}>ADVANCE +2</button></div>`;
  h+=`<div class="row"><span class="grow">Assemble warhead <span class="dim">${fmt(W.g)}💰 + ${W.oil}🛢️ · own: ${me.army.warhead}</span></span>`+
     `<button class="btn warn" data-a="assemble" title="Build a nuclear warhead. Then research ICBM Program and deploy it as the #1 power to win. Costs ${fmt(W.g)} gold + ${W.oil} oil." ${(me.nukeProg<W.researchNeeded||me.res.gold<W.g||me.res.oil<W.oil||G.actions<1)?'disabled':''}>ASSEMBLE</button></div>`;
  return h;
}

function renderTabDiplo(me){
  let h='';
  h+=`<div class="sec">DIPLOMACY — 1 action each</div>`;
  const RDESC={peace:'Neutral — propose an alliance (counts toward Domination), declare war, or vassalize them directly if they have fallen below 25% of your score.',war:'At war — you can assault them, fire SCUDs, or vassalize them when they drop below 25% of your score.',alliance:'Allied — counts toward your Domination victory bloc. You cannot attack an ally.',vassal:'Your vassal — pays you 10% tribute each turn and counts toward Domination.',master:'You are their vassal, paying 10% tribute each turn.'};
  for(const x of targetsOf()){
    const r=rel(me,x);
    let btns='';
    const aC=CONFIG.diploCost.ally, pC=CONFIG.diploCost.peace;
    const canV=score(x)<score(me)*0.25;
    const vassalBtn=`<button class="btn warn" data-a="diplo" data-p="${x.id}" data-q="vassal" title="${canV?`Demand ${nm(x)} surrender as your vassal — they will pay 10% tribute each turn`:'Enemy must be below 25% of your score to vassalize — war is not required'}. Enemy becomes your vassal." ${(!canV||G.actions<1)?'disabled':''}>VASSALIZE</button>`;
    if(r==='peace') btns=`<button class="btn" data-a="diplo" data-p="${x.id}" data-q="ally" title="Propose an alliance — costs ${fmt(aC)} gold for envoys. They may accept or refuse. Allies count toward your Domination victory." ${(G.actions<1||me.res.gold<aC)?'disabled':''}>PROPOSE ALLIANCE <span class="dim">${fmt(aC)}💰</span></button>`+
                         `<button class="btn warn" data-a="diplo" data-p="${x.id}" data-q="war" title="Formally declare war on ${nm(x)}. This allows you to attack them." ${G.actions<1?'disabled':''}>DECLARE WAR</button>`+vassalBtn;
    else if(r==='war'){
      btns=`<button class="btn" data-a="diplo" data-p="${x.id}" data-q="peace" title="Offer a peace treaty — costs ${fmt(pC)} gold for envoys. ${nm(x)} is more likely to accept if they are losing." ${(G.actions<1||me.res.gold<pC)?'disabled':''}>OFFER PEACE <span class="dim">${fmt(pC)}💰</span></button>`+vassalBtn;
    }
    else if(r==='alliance') btns=`<button class="btn warn" data-a="diplo" data-p="${x.id}" data-q="break" title="End the alliance with ${nm(x)}. Relations return to peace." ${G.actions<1?'disabled':''}>BREAK PACT</button>`;
    else if(r==='vassal') btns=`<span class="g">pays you tribute ♟</span>`;
    const diploLtip=`${nm(x)} [${r.toUpperCase()}]: ${RDESC[r]||r}`;
    h+=`<div class="row"><span class="grow" title="${diploLtip}">${fb(x).flag} <b>${nm(x)}</b> <span class="v">${REL_ICON[r]} ${r.toUpperCase()}</span> <span class="dim">${x.personality||''}</span></span>${btns}</div>`;
  }
  h+=`<div class="muted" style="margin-top:8px">Domination victory: be ranked <b>#1</b> with 4 of 6 nations in your bloc (you + allies + vassals), including <b>at least 1 conquered vassal</b>. Pure alliances alone are not enough.</div>`;
  return h;
}

const TAB_RENDERERS={ build:renderTabBuild, train:renderTabTrain, market:renderTabMarket, attack:renderTabAttack, spy:renderTabSpy, tech:renderTabTech, diplo:renderTabDiplo };
function renderTabContent(){
  $('tabContent').innerHTML=(TAB_RENDERERS[UI.tab]||renderTabBuild)(P());
}

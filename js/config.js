'use strict';
/* =====================================================================
   EIXO DO MAL — config.js
   Layer 1: CONFIG (all balance numbers live here), state, pure helpers
   ===================================================================== */
const CONFIG = {
  actionsPerTurn: 10,
  startRes: { gold:1500, oil:120, food:600, industry:60, pop:1000 },
  startLand: 25,
  market: { lot:50, oil:{buy:8,sell:5}, food:{buy:4,sell:2} },
  popCapBase: 2000, popCapPerBuilding: 400,
  buildings: {
    oilField:        { n:'Oil Field',        i:'🛢️', g:300,  ind:5,  d:'+20 oil/turn' },
    farm:            { n:'Farm',             i:'🌾', g:250,  ind:3,  d:'+30 food/turn' },
    factory:         { n:'Factory',          i:'⚙️', g:450,  ind:0,  d:'+8 industry/turn' },
    bank:            { n:'Bank',             i:'💰', g:500,  ind:8,  d:'+60 gold/turn' },
    barracks:        { n:'Barracks',         i:'🛡️', g:350,  ind:6,  d:'+100 troop capacity' },
    bunker:          { n:'Bunker',           i:'🧱', g:400,  ind:10, d:'+5% defense' },
    lab:             { n:'Research Lab',     i:'🔬', g:800,  ind:15, d:'unlocks tech tree' },
    nuclearFacility: { n:'Nuclear Facility', i:'☢️', g:4000, ind:60, d:'enables warhead program', req:'nuclearPhysics' }
  },
  units: {
    infantry: { n:'Infantry',     i:'🪖', g:20,  f:5,  batch:10, atk:1, def:1.2, fu:0.5, ou:0 },
    tank:     { n:'Tank',         i:'🚙', g:150, f:20, batch:5,  atk:4, def:5,   fu:1,   ou:1 },
    jet:      { n:'Jet Fighter',  i:'✈️', g:300, f:10, batch:2,  atk:6, def:5,   fu:1,   ou:2 },
    spy:      { n:'Spy',          i:'🕵️', g:100, f:5,  batch:5,  atk:0, def:0,   fu:0.5, ou:0 },
    turret:   { n:'Turret',       i:'🗼', g:50,  f:0,  batch:5,  atk:0, def:4,   fu:0,   ou:0 },
    marine:   { n:'Marine',       i:'⚓', g:90,  f:12, batch:5,  atk:3, def:3,   fu:0.8, ou:0.5 },
    scud:     { n:'SCUD Missile', i:'🚀', g:900, f:0,  batch:1,  atk:0, def:0,   fu:0,   ou:0 }
  },
  factions: {
    iran:        { n:'Iran',        flag:'🇮🇷', bonus:'Oil income +15%',        tip:'Petro-state engine — extra oil keeps tanks and jets fuelled every turn. Never run dry; sustain long offensive campaigns without oil stops.', oil:1.15 },
    iraq:        { n:'Iraq',        flag:'🇮🇶', bonus:'Attack power +10%',      tip:'Born fighters — ground forces punch above their weight. Same gold, same troops, 10% more damage on every strike.', atk:1.10 },
    northkorea:  { n:'North Korea', flag:'🇰🇵', bonus:'Spy cost −20%',          tip:'Masters of the shadows — run spy networks 20% cheaper than any rival. Steal gold, blow up buildings, poison populations for less.', spyCost:0.8 },
    cuba:        { n:'Cuba',        flag:'🇨🇺', bonus:'Pop. growth +10%',       tip:'High birth rate compounds your passive gold income every single turn. Slow start — unstoppable snowball late game. Pair with banks.', pop:1.10 },
    libya:       { n:'Libya',       flag:'🇱🇾', bonus:'Gold income +15%',       tip:'Oil wealth fills the treasury faster than anyone else. Build more, research earlier, and arm the largest army on the map.', gold:1.15 },
    syria:       { n:'Syria',       flag:'🇸🇾', bonus:'Defense +15%',           tip:'Hardened fortifications — the toughest nation to invade. Stack bunkers and let rivals break their armies against your walls.', def:1.15 },
    brazil:      { n:'Brazil',      flag:'🇧🇷', bonus:'Pop. growth +15%',       tip:'Fastest population growth in the game — your passive gold snowballs harder than anyone. Pair with banks for an unstoppable late-game economy.', pop:1.15 },
    usa:         { n:'USA',         flag:'🇺🇸', bonus:'Attack power +15%',      tip:'Unrivalled military might — the highest raw attack multiplier in the game. Your army punches far above its weight class on every assault.', atk:1.15 },
    russia:      { n:'Russia',      flag:'🇷🇺', bonus:'Defense +20%',           tip:'Fortress superpower — the single strongest defense bonus in the game. Turn your territory into an impenetrable bastion; force rivals to bleed out attacking you.', def:1.20 },
    china:       { n:'China',       flag:'🇨🇳', bonus:'Troop training −15%',    tip:'Mass production doctrine — all combat units (infantry, tanks, jets) cost 15% less gold to train. Field the largest army on the map for the same budget.', trainCost:0.85 },
    netherlands: { n:'Netherlands', flag:'🇳🇱', bonus:'Gold income +10%',       tip:'Trading nation — steady gold bonus fuels a balanced build-research-arm strategy. Less explosive than Libya but more diplomatic flexibility.', gold:1.10 },
    pakistan:    { n:'Pakistan',    flag:'🇵🇰', bonus:'Troop training −10%',    tip:'Conscription economy — ground forces cost 10% less to train. Build a larger standing army than rivals can match, then project force or deter invasion.', trainCost:0.90 }
  },
  /* NAMED GENERALS — hireable commanders drawn from a shared scarcity pool.
     Each carries exactly one passive multiplier, reusing the same 7 bonus keys
     factions use (gold, oil, pop, atk, def, spyCost, trainCost) so the engine
     wires them at the identical call sites. g = hire cost, up = salary/turn. */
  generals: {
    kruger:   { n:'Gen. Kruger',      title:'The Iron Fist',   icon:'⚔️', g:1400, up:140, atk:1.12,       tip:'Relentless offensive doctrine — +12% attack power while he commands your armies.' },
    sokolova: { n:'Marshal Sokolova', title:'The Bulwark',     icon:'🛡️', g:1300, up:130, def:1.15,       tip:'Master of fortified defence — +15% defence power. Rivals break their armies on your walls.' },
    rashid:   { n:'Cmdr. Al-Rashid',  title:'The Quartermaster',icon:'🛢️', g:1000, up:90,  oil:1.15,       tip:'Peerless logistics — +15% oil output keeps your tanks and jets fuelled through long wars.' },
    novak:    { n:'Minister Novak',   title:'The Treasurer',   icon:'💰', g:1500, up:150, gold:1.12,      tip:'Brilliant financier — +12% gold income to bankroll a larger army and faster research.' },
    mensah:   { n:'Chairman Mensah',  title:'The Demagogue',   icon:'📢', g:900,  up:80,  pop:1.10,       tip:'Firebrand populist — +10% population growth compounds your passive gold every turn.' },
    chen:     { n:'Spymaster Chen',   title:'The Cipher',      icon:'🕶️', g:1100, up:100, spyCost:0.80,   tip:'Runs the shadows — spy networks cost 20% less. Steal, sabotage, and poison for a bargain.' },
    bianchi:  { n:'Col. Bianchi',     title:'The Drillmaster', icon:'🎖️', g:1000, up:95,  trainCost:0.85, tip:'Ruthless drill sergeant — combat units train 15% cheaper. Field the biggest army for the budget.' },
    rourke:   { n:'Baron Rourke',     title:'The Financier',   icon:'🏦', g:1200, up:110, gold:1.10,      tip:'War profiteer — +10% gold income. Stacks with other financiers for a runaway treasury.' }
  },
  generalsCfg: { maxActive:2, poolSize:4, deathOnDefeat:0.15 },
  techs: [
    { id:'advAgri',        tier:1, n:'Advanced Agriculture', g:800,  d:'+10% food production' },
    { id:'steel',          tier:1, n:'Steel Industry',       g:800,  d:'+10% industry output' },
    { id:'guided',         tier:2, n:'Guided Missiles',      g:2000, d:'+15% attack power' },
    { id:'encryption',     tier:2, n:'Encryption',           g:2000, d:'+15% spy defense' },
    { id:'nuclearPhysics', tier:3, n:'Nuclear Physics',      g:5000, d:'unlocks Nuclear Facility' },
    { id:'blackMarket',    tier:3, n:'Black Market',         g:4000, d:'+20% gold income' },
    { id:'icbm',           tier:4, n:'ICBM Program',         g:8000, d:'warhead becomes deployable', req:'nuclearPhysics' }
  ],
  warhead: { researchNeeded:50, g:5000, oil:100 },
  diploCost: { ally:300, peace:200 },   // gold cost to send an envoy/bribe
  maxOpsPerTarget: 3,   // max hostile ops (spy + ground assault) against one nation per turn
  // AI personality weight profiles. ratio = attack when myPower >= ratio × targetDefense.
  profiles: {
    aggressive:{ build:{barracks:3,oilField:2,farm:1.5,bank:1,factory:1,bunker:.5,lab:.3},
                 train:{infantry:2,tank:3,jet:2,marine:1,spy:.3}, ratio:0.9, spy:.10, acceptAlly:.15 },
    defensive: { build:{bunker:3,farm:2,bank:1,factory:1,oilField:1,barracks:1,lab:.4},
                 train:{infantry:3,tank:1,jet:1,marine:.5,spy:.5}, ratio:99,  spy:.10, acceptAlly:.60 },
    economic:  { build:{bank:3,factory:3,farm:1.5,oilField:2,barracks:.5,bunker:1,lab:.6},
                 train:{infantry:1,tank:.5,jet:.5,marine:.3,spy:.3}, ratio:1.5, spy:.10, acceptAlly:.60 },
    espionage: { build:{lab:1.5,bank:1,farm:1.2,factory:1,oilField:1,bunker:1,barracks:.5},
                 train:{spy:3,infantry:1,tank:.5,jet:.5,marine:.3}, ratio:1.4, spy:.85, acceptAlly:.50 },
    balanced:  { build:{farm:1.2,bank:1,factory:1,oilField:1,barracks:1,bunker:1,lab:.5},
                 train:{infantry:1,tank:1,jet:1,marine:.7,spy:1}, ratio:1.2, spy:.30, acceptAlly:.40 }
  },
  bootLines: [
    'EIXO-OS v5.0 ... terminal link established.',
    'Satellite uplink: 6 rogue states detected.',
    'UN sanctions in effect. Nobody cares.',
    'Your reign begins. The world is watching.'
  ],
  difficulty:{
    easy:   { label:'EASY',    aiStart:0.85, playerBonus:{gold:2500,food:500},
              coalition:false, atkGrace:10, aiAtk:0.35, aiBudget:5, aiHire:0.10,
              blurb:'Forgiving — weak rivals, a head start, no coalition. Learn the ropes.' },
    medium: { label:'MEDIUM',  aiStart:1.0,  playerBonus:null,
              coalition:5, atkGrace:6,  aiAtk:0.60, aiBudget:6, aiHire:0.25,
              blurb:'Balanced — the classic game. A fair fight.' },
    hard:   { label:'HARD',    aiStart:1.35, playerBonus:null,
              coalition:4, atkGrace:4,  aiAtk:0.80, aiBudget:7, aiHire:0.40,
              blurb:'Rivals start richer, strike sooner, and gang up faster.' },
    extreme:{ label:'EXTREME', aiStart:1.7,  playerBonus:null,
              coalition:3, atkGrace:2,  aiAtk:0.95, aiBudget:8, aiHire:0.60,
              blurb:'Brutal — wealthy, relentless rivals and an early coalition.' }
  }
};

/* ---------- tiny utils ---------- */
const rnd = ()=>Math.random();   // indirection so tests can stub Math.random
const rint = (a,b)=>a+Math.floor(rnd()*(b-a+1));
const chance = p=>rnd()<p;
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const fmt = v=>Math.floor(v).toLocaleString('en-US');
const fmtShort = v=>{
  const s=v<0?'-':'', a=Math.floor(Math.abs(v));
  if(a>=1e6) return s+(a/1e6).toFixed(1).replace(/\.0$/,'')+'M';
  if(a>=1000) return s+(a/1000).toFixed(1).replace(/\.0$/,'')+'k';
  return s+a;
};
const pick = a=>a[Math.floor(rnd()*a.length)];
function shuffle(a){ const c=a.slice(); for(let i=c.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[c[i],c[j]]=[c[j],c[i]];} return c; }
function weightedPick(weights){
  const es = Object.entries(weights).filter(e=>e[1]>0);
  let tot = es.reduce((s,e)=>s+e[1],0); if(tot<=0) return null;
  let r = rnd()*tot;
  for(const [k,w] of es){ r-=w; if(r<=0) return k; }
  return es[es.length-1][0];
}
function asciiBar(v,max,len){
  const f = clamp(Math.round(v/max*len),0,len);
  return '█'.repeat(f)+'░'.repeat(len-f);
}

/* ---------- game state ---------- */
let G = null;                                   // single source of truth
const UI = { tab:'build', attackTarget:null, difficulty:'medium', broadcast:true, view:'tabs' };  // view-only state
const H = {};                                    // player action handlers — economy.js + actions.js append to this
/* Helper: current difficulty config */
const DCfg=()=>CONFIG.difficulty[G&&G.difficulty||'medium'];

function newNation(faction,isPlayer,personality){
  return {
    id:faction, faction, isPlayer, personality, alive:true,
    res:{ ...CONFIG.startRes }, land:CONFIG.startLand,
    b:{ oilField:2, farm:3, factory:2, bank:1, barracks:1, bunker:1, lab:0, nuclearFacility:0 },
    army:{ infantry:50, tank:5, jet:0, spy:5, turret:10, marine:0, scud:0, warhead:0 },
    techs:[], generals:[], morale:100, relations:{}, intel:{}, nukeProg:0,
    oilShort:false, lastAttackedBy:null, hitThisCycle:0, debt:0, opsThisTurn:{}
  };
}

function initGame(playerFaction){
  const others = shuffle(Object.keys(CONFIG.factions).filter(f=>f!==playerFaction)).slice(0,5);
  const persL  = shuffle(['aggressive','defensive','economic','espionage','balanced']);
  G = {
    turn:1, actions:CONFIG.actionsPerTurn, nations:[], log:[],
    over:false, result:null, streak:0, coalition:false, started:true,
    difficulty: UI.difficulty||'medium', imfRate:0.08, collectsThisTurn:0,
    activeSeat:0,   // multiplayer: which seat's turn it is
    turnEvents:[], imfStress:0,
    // shared scarcity pool of hireable generals — poolSize unique ids, gone once hired
    generalPool: shuffle(Object.keys(CONFIG.generals)).slice(0,CONFIG.generalsCfg.poolSize)
  };
  G.nations.push(newNation(playerFaction,true,null));
  others.forEach((f,i)=>G.nations.push(newNation(f,false,persL[i%persL.length])));
  const dc=CONFIG.difficulty[G.difficulty];
  if(dc.playerBonus){ P().res.gold+=dc.playerBonus.gold; P().res.food+=dc.playerBonus.food; }
  G.nations.filter(n=>!n.isPlayer).forEach(n=>{
    n.res.gold=Math.floor(n.res.gold*dc.aiStart);
    n.army.infantry=Math.floor(n.army.infantry*dc.aiStart);
    n.army.tank=Math.floor(n.army.tank*dc.aiStart);
  });
  log('sys',`— TURN 1 · ${dc.label} — ${dc.blurb}`);
  render();
}

/* ---------- accessors ---------- */
const P    = ()=>G.nations[(window.MP&&MP.enabled)?MP.seat:0];
const byId = id=>G.nations.find(n=>n.id===id);
const nm   = n=>CONFIG.factions[n.faction].n;
const fb   = n=>CONFIG.factions[n.faction];
const hasTech = (n,id)=>n.techs.includes(id);
const techOf  = id=>CONFIG.techs.find(t=>t.id===id);
/* combined passive multiplier from a nation's hired generals for a bonus key
   (gold/oil/pop/atk/def/spyCost/trainCost) — product of each general's factor,
   1 when none apply. Guards a legacy save that predates n.generals. */
const gBonus = (n,key)=>(n.generals||[]).reduce((m,id)=>{ const g=CONFIG.generals[id]; return m*((g&&g[key])||1); },1);
const totalBuildings = n=>Object.values(n.b).reduce((s,v)=>s+v,0);
const freeLand = n=>n.land - totalBuildings(n);
const popCap   = n=>CONFIG.popCapBase + totalBuildings(n)*CONFIG.popCapPerBuilding;
const troopCnt = n=>n.army.infantry+n.army.tank+n.army.jet+n.army.marine;
const troopCap = n=>100 + n.b.barracks*100;
const turretCap = n=>n.land;
const rawPower = n=>n.army.infantry + n.army.tank*4 + n.army.jet*6;
const score    = n=>Math.floor(n.res.gold + n.res.pop*2 + rawPower(n)*3 + n.land*40 + totalBuildings(n)*500 + n.techs.length*1000 - (n.debt||0));
function rankOf(n){
  return G.nations.filter(x=>x.alive).sort((a,b)=>score(b)-score(a)).indexOf(n)+1;
}
function log(type,text){
  const e={ t:G.turn, type, text };
  G.log.unshift(e);
  if(G.log.length>200) G.log.length = 200;
  if(G.turnEvents) G.turnEvents.push(e);
}

/* ---------- relations ---------- */
const rel = (a,b)=>a.relations[b.id] || 'peace';
function setRel(a,b,ra,rb){ a.relations[b.id]=ra; b.relations[a.id]=rb??ra; }
function setWar(a,b){
  if(rel(a,b)==='war') return;
  setRel(a,b,'war');
  log('diplo',`⚔️ ${nm(a)} and ${nm(b)} are now AT WAR. Attacks between them are allowed.`);
}
function warsCount(){
  let w=0; const ns=G.nations.filter(n=>n.alive);
  for(let i=0;i<ns.length;i++) for(let j=i+1;j<ns.length;j++)
    if(rel(ns[i],ns[j])==='war') w++;
  return w;
}

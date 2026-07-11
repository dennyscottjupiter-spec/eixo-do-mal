'use strict';
/* =====================================================================
   EIXO DO MAL — render.js
   Layer 7: core in-game rendering — one render() rewrites everything from state
   ===================================================================== */
const $=id=>document.getElementById(id);
const REL_ICON={war:'⚔',alliance:'✦',vassal:'♟',master:'⛓',peace:'·'};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

/* short human-readable trait for a general, derived from its single bonus key */
const GEN_LABEL={gold:'gold income',oil:'oil output',pop:'pop growth',atk:'attack',def:'defence',spyCost:'spy cost',trainCost:'training cost'};
function genTrait(id){
  const g=CONFIG.generals[id]; if(!g) return '';
  for(const k in GEN_LABEL){ if(g[k]!==undefined){
    const pct=Math.round(Math.abs(1-g[k])*100);
    return `${g[k]<1?'−':'+'}${pct}% ${GEN_LABEL[k]}`;
  }}
  return '';
}

/* Full-screen nuclear blast image — shown on any deployNuke() call */
function showBlast(){
  const el=$('blastOverlay');
  if(!el) return;
  clearTimeout(showBlast._t);
  el.classList.remove('hidden','blast-fade');
  void el.offsetWidth; // force reflow so CSS transition replays
  el.classList.add('blast-show');
  showBlast._t = setTimeout(()=>{
    el.classList.add('blast-fade');
    setTimeout(()=>{
      el.classList.add('hidden');
      el.classList.remove('blast-show','blast-fade');
    }, 600);
  }, 2200);
}

/* Full-screen attack-result overlay — player attacks only. mode: 'ground'|'air'|'marine'.
   stats: { win, attLoss, defLoss, loot, land, razed } from resolveAttack(). */
function showAttackResult(mode,s){
  const el=$('attackOverlay');
  if(!el) return;
  const IMG={ ground:'img/zzz.jpg', air:'img/air_invasion.jpg', marine:'img/mar_assault.jpg' };
  el.style.backgroundImage=`url('./${IMG[mode]||IMG.ground}')`;
  const bits=[`enemy losses ${fmt(s.defLoss)}`,`your losses ${fmt(s.attLoss)}`];
  if(s.loot) bits.push(`looted ${fmt(s.loot)}💰`);
  if(s.land) bits.push(`seized ${fmt(s.land)} acres`);
  if(s.razed && s.razed.length) bits.push(`razed ${s.razed.length} bldg${s.razed.length>1?'s':''}`);
  el.innerHTML=`<div class="atk-bar ${s.win?'g':'r'}">${s.win?'⚔ VICTORY':'🛡 REPELLED'} — ${bits.join(' · ')}</div>`;

  clearTimeout(showAttackResult._t);
  function onKey(ev){
    if(ev.key==='Enter'||ev.key==='Escape'){ ev.preventDefault(); ev.stopPropagation(); hide(); }
  }
  function hide(){
    clearTimeout(showAttackResult._t);
    document.removeEventListener('keydown', onKey, true);
    el.removeEventListener('click', hide);
    el.classList.remove('show');
    setTimeout(()=>el.classList.add('hidden'), 300);
  }
  el.classList.remove('hidden');
  void el.offsetWidth; // force reflow so CSS transition replays
  el.classList.add('show');
  el.addEventListener('click', hide);
  document.addEventListener('keydown', onKey, true);
  showAttackResult._t = setTimeout(hide, 3500);
}

/* Full-screen World News broadcast reel — plays highlighted turn events one by one */
function playBroadcast(lines, done){
  const el=$('broadcastOverlay');
  if(!el){ done(); return; }
  const timers=[];
  const DELAY=2200;

  function onKey(ev){
    if(ev.key==='Enter'||ev.key==='Escape'){ ev.preventDefault(); ev.stopPropagation(); dismiss(); }
  }

  function dismiss(){
    timers.forEach(t=>clearTimeout(t));
    document.removeEventListener('keydown', onKey, true);
    el.classList.add('hidden');
    el.innerHTML='';
    done();
  }

  el.innerHTML=`<div class="bc-box">
<div class="bc-header">TURN ${G.turn} · WORLD NEWS</div>
<div class="bc-body" id="bc-body"></div>
<div class="bc-dots" id="bc-dots">${lines.map((_,i)=>`<span class="bc-dot" id="bc-dot-${i}"></span>`).join('')}</div>
<button class="bc-skip" id="bc-skip">SKIP ▸</button>
</div>`;
  el.classList.remove('hidden');
  // register the capture-phase Esc/Enter dismiss at reel START, not after the last
  // headline — otherwise a mid-reel Esc falls through to the global handler, hides
  // the overlay, and leaks the running timers so done() (checkAll+silentSave) never
  // fires. Owning the key from the first frame guarantees a clean dismiss.
  document.addEventListener('keydown', onKey, true);

  const body=$('bc-body');
  $('bc-skip').addEventListener('click', dismiss);

  lines.forEach((e,i)=>{
    timers.push(setTimeout(()=>{
      const div=document.createElement('div');
      div.className=`bc-line ${e.type}`;
      div.textContent=e.text;
      body.appendChild(div);
      // update progress dots
      const prev=$(`bc-dot-${i-1}`);
      if(prev){ prev.classList.remove('active'); prev.classList.add('done'); }
      const cur=$(`bc-dot-${i}`);
      if(cur) cur.classList.add('active');
      if(i===lines.length-1){
        // last headline: hold here until player dismisses (no auto-close)
        timers.push(setTimeout(()=>{
          cur && cur.classList.replace('active','done');
          const b=$('bc-skip'); if(b) b.textContent='CONTINUE ▸  (Enter)';
          // (Esc/Enter listener already registered at reel start)
        }, DELAY));
      }
    }, i*DELAY));
  });
}

function render(){
  const screenEl=$('screen');
  if(!G || !G.started){
    if(screenEl) screenEl.classList.remove('ingame');
    renderFactionOverlay(true);
    if(window.twemoji) twemoji.parse(document.body,{base:'https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/',folder:'svg',ext:'.svg'});
    if(typeof knSync==='function') knSync();
    return;
  }
  if(screenEl) screenEl.classList.add('ingame');
  renderFactionOverlay(false);
  renderDefcon(); renderHud(); renderDetail(); renderCmd(); renderTabs(); renderTabContent();
  renderLog(); renderRank(); renderOver(); renderView(); renderHintbar();
  if(window.twemoji) twemoji.parse(document.body,{base:'https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/',folder:'svg',ext:'.svg'});
  if(typeof knSync==='function') knSync();
}

/* renderView — shows exactly one of {tabContent, log, rankView} at a time (modal, no side panels) */
function renderView(){
  const views={tabs:'tabContent', log:'log', rank:'rankView'};
  for(const k in views){ const el=$(views[k]); if(el) el.classList.toggle('hidden', UI.view!==k); }
}

/* renderHintbar — bottom yellow-on-blue key-hint row, contextual to the active view */
function renderHintbar(){
  const el=$('hintbar');
  if(!el) return;
  const nav='1-7 TABS  L LOG  R RANK  M MENU';
  const act='SPC COLLECT  X EXPLORE  ENTER END TURN';
  el.innerHTML=`<b>${nav}</b> · ${act} · ESC BACK`;
}

/* flashHint — briefly flash a message in the hintbar row (~1.5s), then revert.
   Reuses the existing fixed-height nowrap row so there is zero layout shift. */
function flashHint(msg){
  const el=$('hintbar');
  if(!el) return;
  clearTimeout(flashHint._t);
  el.innerHTML=`<b>${esc(msg)}</b>`;
  flashHint._t=setTimeout(()=>{ if(G&&G.started) renderHintbar(); }, 1500);
}

function renderDefcon(){
  const w=warsCount(), d=clamp(5-w,1,5);
  const blocks=Array.from({length:5},(_,i)=>i<(6-d)?'■':'□').join('');
  $('defcon-inner').innerHTML=
    `<span class="brand">EIXO DO MAL <small>// WORLD DOMINATION TERMINAL v5.0</small></span>`+
    `<span class="dstat d${d}">DEFCON ${d} [${blocks}] ${w} active war${w===1?'':'s'}</span>`+
    `<span class="dstat">${fb(P()).flag} ${nm(P()).toUpperCase()} · TURN <b>${G.turn}</b><span class="cursor"></span></span>`;
}

/* renderHud — sticky top resource bar, redrawn every action */
function renderHud(){
  const n=P(), inc=incomes(n), up=upkeep(n);
  const chip=(icon,val,delta,tip)=>{
    const cls=delta>=0?'g':'r', sign=delta>=0?'+':'';
    return `<span class="hchip" title="${tip}">${icon} <span class="hval">${fmtShort(val)}</span><span class="hdelta ${cls}">${sign}${fmtShort(delta)}</span></span>`;
  };
  let h='';
  h+=chip('💰',n.res.gold,Math.round(inc.gold),'Gold — your main currency. Spend on buildings, troops, tech and market. The +number is next turn\'s income.');
  h+=`<span class="hud-sep">|</span>`;
  h+=chip('🛢️',n.res.oil,Math.round(inc.oil-up.oil),'Oil — fuel for tanks and jets. Running out cuts their combat power by 50%. +number is net oil gain per turn.');
  if(n.oilShort) h+=`<span class="oilshort-badge">OIL!</span>`;
  h+=`<span class="hud-sep">|</span>`;
  h+=chip('🌾',n.res.food,Math.round(inc.food-up.food),'Food — feeds your army and population. Famine drops population 5% and collapses morale. +number is net food per turn.');
  h+=`<span class="hud-sep">|</span>`;
  h+=chip('⚙️',n.res.industry,Math.round(inc.ind),'Industry — multiplies all building output (up to 2×). More factories = faster gold, oil, food, and research. +number gained per turn.');
  h+=`<span class="hud-sep">|</span>`;
  h+=`<span class="hchip" title="Population — sets your base gold income (pop × 0.5 per turn). Rises 2%/turn when fed; shown as current / capacity.">👥 <span class="hval">${fmtShort(n.res.pop)}</span><span class="hdelta dim">/${fmtShort(popCap(n))}</span></span>`;
  h+=`<span class="hud-sep">|</span>`;
  h+=`<span class="hchip" title="Free land — acres available to build on. Each building costs 1 acre. Use EXPLORE to claim more land.">🗺 <span class="hval">${fmtShort(freeLand(n))}</span><span class="hdelta dim"> free ac.</span></span>`;
  $('hud').innerHTML=h;
}

/* renderDetail — forces + structures in the right panel */
function renderDetail(){
  const n=P();
  let h='';
  h+=`<div id="sec-forces" class="sec" title="Your live military inventory. Infantry/tanks/jets are combat troops — they attack and defend. Turrets are static defense towers (cannot attack, never lost in combat). Spies run covert ops. SCUDs are one-use missiles that destroy enemy buildings from any range. Warheads are nuclear weapons. Capacity = current troops / max allowed by your barracks.">ARMED FORCES</div>`;
  h+=`<div class="kv" title="Cheap front-line soldiers. Attack power 1, defense 1.2. No oil upkeep — always fight at full strength."><span>${CONFIG.units.infantry.i} Infantry</span><span>${fmt(n.army.infantry)}</span></div>`;
  h+=`<div class="kv" title="Heavy armor. Attack power 4× infantry. Needs oil or fights at 50% strength. Check your oil delta in the HUD — keep it positive."><span>${CONFIG.units.tank.i} Tanks</span><span>${fmt(n.army.tank)}</span></div>`;
  h+=`<div class="kv" title="Deadliest offensive unit — attack power 6× infantry. Also intercepts incoming SCUD missiles. Oil-hungry: oil shortage halves their power."><span>${CONFIG.units.jet.i} Jet Fighters</span><span>${fmt(n.army.jet)}</span></div>`;
  h+=`<div class="kv" title="Static defense tower — adds 4 defense power each. Cannot attack, never lost in combat, no oil or food upkeep. Stack them to make your territory a fortress."><span>${CONFIG.units.turret.i} Turrets <span class="dim">(def)</span></span><span>${fmt(n.army.turret)}</span></div>`;
  h+=`<div class="kv" title="Elite amphibious troops — attack power 3, defense 3 each. Marine assaults bypass half the defender's turrets and bunker fortifications. Oil upkeep 0.5/unit/turn. Use the MARINE ASSAULT button in the ATTACK tab."><span>${CONFIG.units.marine.i} Marines <span class="dim">(amphibious)</span></span><span>${fmt(n.army.marine)}</span></div>`;
  h+=`<div class="kv" title="Your spy network. More spies = higher success rate on covert ops (steal gold, sabotage buildings, poison population, gather intel). Success rate = your spies ÷ (their spies × 1.5)."><span>${CONFIG.units.spy.i} Spies</span><span>${fmt(n.army.spy)}</span></div>`;
  h+=`<div class="kv" title="One-use ballistic missiles. Each launch destroys 2-3 enemy buildings from any range — their jets may intercept it. The more jets the enemy has, the lower your hit chance."><span>${CONFIG.units.scud.i} SCUD Missiles</span><span>${fmt(n.army.scud)}</span></div>`;
  h+=`<div class="kv" title="Nuclear warhead. Assembled after completing the Manhattan-Do-Mal Project path. Deploy via ATTACK tab while ranked #1 to win the game instantly."><span>☢️ Warheads</span><span>${fmt(n.army.warhead)}</span></div>`;
  h+=`<div class="kv dim" title="Current / maximum troop count. Barracks raise the cap by 100 each. When full you cannot train more infantry, tanks, or jets — build more Barracks first."><span>Capacity</span><span>${fmt(troopCnt(n))}/${fmt(troopCap(n))}</span></div>`;
  h+=`<div class="kv dim" title="Your attack power (infantry + tanks×4 + jets×6, scaled by morale/oil/tech) vs your defense power (same units + turrets×4 + bunker bonus, scaled by faction). Higher attack wins assaults; higher defense repels them."><span>Atk / Def</span><span>${fmt(atkPower(n,n.army))} / ${fmt(defPower(n))}</span></div>`;
  h+=`<div class="kv dim" title="Morale — multiplies your attack power (max 150%). Rises slowly in peacetime; drops sharply from lost battles, famine, or nuclear strikes."><span>Morale</span><span class="bar">[${asciiBar(n.morale,150,10)}] ${n.morale}</span></div>`;
  if((n.generals||[]).length){
    h+=`<div class="sec" title="Your hired commanders. Each grants a passive bonus while they serve, draws a salary every turn, and can be killed if you lose a battle. Hire more in the TRAIN tab.">HIGH COMMAND</div>`;
    for(const id of n.generals){ const g=CONFIG.generals[id];
      h+=`<div class="kv" title="${g.tip}"><span>${g.icon} ${g.n}</span><span class="dim">${genTrait(id)}</span></div>`;
    }
  }
  h+=`<div id="sec-structures" class="sec" title="Your built infrastructure. Each building costs 1 acre of land and produces resources every turn. The Industry × multiplier (from factories) scales ALL building output up to 2×. More factories = every bank, farm, and oil field earns double.">STRUCTURES</div>`;
  for(const k in n.b) h+=`<div class="kv" title="${CONFIG.buildings[k].n}: ${CONFIG.buildings[k].d}. You have ${n.b[k]}."><span>${CONFIG.buildings[k].i} ${CONFIG.buildings[k].n}</span><span>${n.b[k]}</span></div>`;
  h+=`<div class="kv dim" title="Industry multiplier: all building income (gold, oil, food) is multiplied by this factor each turn. Starts at 1.0× with no factories; caps at 2.0× with 300+ industry. Build factories early — they compound everything." style="margin-top:4px"><span>Industry ×</span><span>${industryMult(n).toFixed(2)}</span></div>`;
  if(hasTech(n,'nuclearPhysics')){
    h+=`<div class="sec" title="Your warhead development progress. Passive research: +1 per turn with an active Nuclear Facility. Manual advance: TECH tab → ADVANCE +2 (costs 1 action). Reach ${CONFIG.warhead.researchNeeded}/${CONFIG.warhead.researchNeeded} to unlock the ASSEMBLE button.">☢ NUCLEAR</div>`;
    h+=`<div class="dim">[${asciiBar(n.nukeProg,CONFIG.warhead.researchNeeded,12)}] ${n.nukeProg}/${CONFIG.warhead.researchNeeded}</div>`;
  }
  $('detail').innerHTML=h;
}

function renderCmd(){
  // multiplayer: show waiting banner when it's another player's turn
  if(window.MP && MP.enabled && !MP.canAct()){
    const waiting=G.nations[G.activeSeat||0];
    $('cmdbar').innerHTML=`<span class="c" style="letter-spacing:2px">⏳ WAITING FOR ${waiting?nm(waiting).toUpperCase():'RIVAL'} TO ACT…</span>`;
    return;
  }
  const ct=G.collectsThisTurn||0;
  const RATES=[1.0,0.75,0.5,0.25,0.1];
  const rate=Math.round(RATES[Math.min(ct,RATES.length-1)]*100);
  $('cmdbar').innerHTML=
    `<span>ACT <span class="bar">[${asciiBar(G.actions,CONFIG.actionsPerTurn,10)}]</span> <b>${G.actions}/${CONFIG.actionsPerTurn}</b></span>`+
    `<button class="btn gr" data-a="collect" title="Collect a portion of your turn's income right now — gold, oil, food. Rate: 100%→75%→50%→25% each use this turn (currently ${rate}%). Costs 1 action. Shortcut: Space." ${G.actions<1?'disabled':''}><span class="kbd">␣</span>COLLECT</button>`+
    `<button class="btn cy" data-a="explore" title="Send scouts to claim new land. You need free acres to build. Costs 1 action + ${fmt(50+P().land*2)} gold (scales with your land size). Shortcut: X." ${(G.actions<1||P().res.gold<50+P().land*2)?'disabled':''}><span class="kbd">X</span>EXPLORE</button>`+
    `<button class="btn warn" data-a="endTurn" title="End your turn. All rivals act, then you get 10 fresh actions. Shortcut: Enter."><span class="kbd">⏎</span>END TURN</button>`;
}

function renderTabs(){
  const tabs=[['build','🏗BUILD','Construct buildings that produce resources or troops'],
              ['train','🎖TRAIN','Recruit soldiers, tanks, jets, spies, turrets or missiles'],
              ['market','🏷MKT','Buy or sell oil and food on the black market'],
              ['attack','⚔️ATK','Launch a ground assault, fire a missile, or drop a nuke'],
              ['spy','🕶️SPY','Send agents to steal gold, sabotage buildings, or gather intel'],
              ['tech','🔬TECH','Research technologies that boost production, combat, or unlock nukes'],
              ['diplo','🤝DIPLO','Propose alliances, declare war, or vassalize weaker nations']];
  let h=tabs.map(([k,l,tip],i)=>
    `<button class="tab${UI.view==='tabs'&&UI.tab===k?' on':''}" data-a="tab" data-p="${k}" title="${tip} (shortcut: key ${i+1})"><span class="kbd">${i+1}</span>${l}</button>`).join('');
  h+=`<button class="tab${UI.view==='log'?' on':''}" data-a="view" data-p="log" title="Event log — everything that happened this game (shortcut: L)"><span class="kbd">L</span>LOG</button>`;
  h+=`<button class="tab${UI.view==='rank'?' on':''}" data-a="view" data-p="rank" title="World ranking + your armed forces and structures (shortcut: R)"><span class="kbd">R</span>RANK</button>`;
  $('tabs').innerHTML=h;
}

function renderLog(){
  $('log').innerHTML=G.log.map(e=>
    `<div class="le ${e.type}"><span class="tt">[T${e.t}]</span>${esc(e.text)}</div>`).join('');
}

function renderRank(){
  const alive=G.nations.filter(n=>n.alive).sort((a,b)=>score(b)-score(a));
  const dead=G.nations.filter(n=>!n.alive);
  let h='';
  alive.forEach((n,i)=>{
    const r=n.isPlayer?'':REL_ICON[rel(P(),n)]||'';
    h+=`<div class="rrow${n.isPlayer?' me':''}"><span class="pos">#${i+1}</span>`+
       `<span class="nn">${fb(n).flag} ${nm(n)}${n.isPlayer?' (YOU)':''} ${n.isPlayer?'':`<span class="v">${r}</span>`}</span>`+
       `<span class="sc">$${fmt(score(n))}</span></div>`;
  });
  dead.forEach(n=>{ h+=`<div class="rrow dead"><span class="pos">☠</span><span class="nn">${nm(n)}</span><span class="sc">FALLEN</span></div>`; });
  h+=`<div class="sec" title="How the ranking score is calculated: gold + population×2 + raw army power×3 + land acres×40 + buildings×500 + researched techs×1000 − IMF debt. Think of it as your nation's total real-world strength — wealth, people, army, territory, infrastructure, and knowledge, all in one number.">NETWORTH ($)</div><div class="muted" style="font-size:12px">Your overall power: wealth · people · army · land · buildings · techs − debt.<br><span class="dim" style="font-size:11px">(hover for exact formula)</span></div>`;
  if(G.coalition) h+=`<div class="r" style="margin-top:8px">⚠ COALITION AGAINST YOU ACTIVE</div>`;
  h+=`<div class="sec" title="Ranks all nations by raw attack power — infantry×1 + tanks×4 + jets×6, boosted by morale, tech bonuses, and faction attack bonus. This is different from NETWORTH: a rich nation with no army can rank #1 in networth but #6 here. Watch this to know who can actually hurt you and who is safe to attack.">⚔️ MILITARY POWER</div>`;
  const byMil=G.nations.filter(n=>n.alive).slice().sort((a,b)=>rawPower(b)-rawPower(a));
  byMil.forEach((n,i)=>{
    h+=`<div class="rrow${n.isPlayer?' me':''}"><span class="pos">#${i+1}</span>`+
       `<span class="nn">${fb(n).flag} ${nm(n)}${n.isPlayer?' (YOU)':''}</span>`+
       `<span class="sc">${fmt(atkPower(n,n.army))}</span></div>`;
  });
  h+=`<div class="muted" style="font-size:11px;margin-top:2px">attack power score (infantry + tanks×4 + jets×6 × morale × tech)</div>`;
  $('rank').innerHTML=h;
}

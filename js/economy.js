'use strict';
/* =====================================================================
   EIXO DO MAL — economy.js
   Layer 2: economy — incomes, upkeep, end-of-turn tick (pure-ish math)
   + H handlers: collect, explore, market, loan, repay
   ===================================================================== */
function industryMult(n){ return 1 + Math.min(n.res.industry,300)/300; }   // up to 2×

function incomes(n){
  const m=industryMult(n), f=fb(n);
  return {
    gold: (n.res.pop*0.5 + n.b.bank*60) * m * (f.gold||1) * gBonus(n,'gold') * (hasTech(n,'blackMarket')?1.2:1),
    oil:  n.b.oilField*20 * m * (f.oil||1) * gBonus(n,'oil'),
    food: n.b.farm*30 * m * (hasTech(n,'advAgri')?1.1:1),
    ind:  n.b.factory*8 * m * (hasTech(n,'steel')?1.1:1)
  };
}
function upkeep(n){
  const u=CONFIG.units, a=n.army;
  return {
    food: n.res.pop*0.02 + a.infantry*u.infantry.fu + a.tank*u.tank.fu + a.jet*u.jet.fu + a.spy*u.spy.fu,
    oil:  a.tank*u.tank.ou + a.jet*u.jet.ou
  };
}
function econTick(n){
  const inc=incomes(n), up=upkeep(n), r=n.res, f=fb(n);
  r.gold += inc.gold;
  r.industry += inc.ind;
  r.oil += inc.oil - up.oil;
  n.oilShort = r.oil < 0;
  if(r.oil<0){ r.oil=0; if(n.isPlayer) log('eco','⛽ OIL SHORTAGE — you are out of oil. Tanks and jets fight at 50% power until you produce or buy more.'); }
  r.food += inc.food - up.food;
  if(r.food<0){
    r.food=0; r.pop=Math.floor(r.pop*0.95); n.morale=clamp(n.morale-20,20,150);
    if(n.isPlayer) log('eco','🌾 FAMINE! Your people are starving — population dropped 5% and morale collapsed. Build more Farms urgently.');
  } else {
    const growth = 1 + 0.02*(f.pop||1)*gBonus(n,'pop');   // Cuba grows 2.2%/turn; a pop general compounds it
    r.pop = Math.min(popCap(n), Math.floor(r.pop*growth));
  }
  // generals' salary — an unpaid payroll makes one commander resign back into the shared pool
  const salary=(n.generals||[]).reduce((s,id)=>s+(CONFIG.generals[id].up||0),0);
  if(salary>0){
    if(r.gold>=salary){ r.gold-=salary; }
    else {
      const quit=n.generals.pop();                        // most-recently-hired walks
      if(G.generalPool && !G.generalPool.includes(quit)) G.generalPool.push(quit);
      if(n.isPlayer) log('sys',`🎖️ ${CONFIG.generals[quit].n} resigned his commission — you could not make the ${fmt(salary)} gold/turn payroll. He is back on the market.`);
    }
  }
  const wars=Object.values(n.relations).filter(r=>r==='war').length;
  const warDrain=Math.min(wars*2,10);
  n.morale = clamp(n.morale + (n.morale<100?5:(n.morale>100?-3:0)) - warDrain,20,150);
  // passive nuclear research with an active facility
  if(n.b.nuclearFacility>0 && hasTech(n,'nuclearPhysics') && n.nukeProg<CONFIG.warhead.researchNeeded)
    n.nukeProg++;
}

Object.assign(H, {
  /* ---- economy ---- */
  collect:()=>{
    if(!spend(1)) return;
    const RATES=[1.0,0.75,0.5,0.25,0.1];
    const ct=G.collectsThisTurn||0;
    const rate=RATES[Math.min(ct,RATES.length-1)];
    const inc=incomes(P()), r=P().res;
    r.gold+=inc.gold*rate; r.oil+=inc.oil*rate; r.food+=inc.food*rate; r.industry+=inc.ind*rate;
    G.collectsThisTurn=(ct+1);
    const pct=Math.round(rate*100);
    log('eco',`💰 Collected taxes (${pct}% rate): +${fmt(inc.gold*rate)} gold, +${fmt(inc.oil*rate)} oil, +${fmt(inc.food*rate)} food.${ct>=1?' ⚠ Diminishing returns — each collect this turn yields less.':''}`);
    afterAction();
  },
  explore:()=>{
    const me=P(), cost=50+me.land*2;
    if(me.res.gold<cost){ log('sys',`Not enough gold to explore — need ${fmt(cost)} gold.`); render(); return; }
    if(!spend(1)) return;
    const g=Math.max(4,Math.round(18 - me.land/50));   // yield diminishes as the nation grows
    me.res.gold-=cost; me.land+=g;
    log('eco',`🗺️ Scouts claimed ${g} new acres for ${fmt(cost)} gold — your total land is now ${fmt(me.land)} acres.`);
    afterAction();
  },
  market:(p,q)=>{
    const me=P(), M=CONFIG.market, amt=M.lot, res=p;
    if(q==='buy'){
      const cost=amt*M[res].buy;
      if(me.res.gold<cost){ log('sys','Not enough gold for that lot.'); render(); return; }
      if(!spend(1)) return;
      me.res.gold-=cost; me.res[res]+=amt;
      log('eco',`🏷️ Bought ${amt} ${res} for ${fmt(cost)} gold on the black market.`);
    } else {
      if(me.res[res]<amt){ log('sys',`Not enough ${res} to sell.`); render(); return; }
      if(!spend(1)) return;
      const gain=amt*M[res].sell;
      me.res[res]-=amt; me.res.gold+=gain;
      log('eco',`🏷️ Sold ${amt} ${res} for ${fmt(gain)} gold on the black market.`);
    }
    afterAction();
  },
  /* ---- IMF loans ---- */
  loan:(p)=>{
    const me=P(), amt=parseInt(p,10);
    if(!amt||amt<=0){ log('sys','Invalid loan amount.'); render(); return; }
    if((me.debt||0)+amt > score(me)*0.8){ log('sys','🏦 IMF REFUSES — you are already over-leveraged. Repay existing debt first.'); render(); return; }
    if(!spend(1)) return;
    me.res.gold+=amt; me.debt=(me.debt||0)+amt;
    log('eco',`🏦 IMF granted a ${fmt(amt)} gold loan at ${((G.imfRate||0.08)*100).toFixed(1)}% interest. Outstanding debt: ${fmt(me.debt)} gold. Repay before it compounds.`);
    afterAction();
  },
  repay:(p)=>{
    const me=P();
    if(!(me.debt>0)){ log('sys','No outstanding IMF debt.'); render(); return; }
    const requested=p==='all'?me.debt:parseInt(p,10);
    const amt=Math.min(requested,me.debt,Math.floor(me.res.gold));
    if(amt<=0){ log('sys','Not enough gold to repay.'); render(); return; }
    if(!spend(1)) return;
    me.res.gold-=amt; me.debt-=amt;
    log('eco',`🏦 Repaid ${fmt(amt)} gold to the IMF. Remaining debt: ${fmt(me.debt)} gold.`);
    afterAction();
  }
});

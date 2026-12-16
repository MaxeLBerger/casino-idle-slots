// Ökonomie-Simulation mit den echten Modulen aus src/. Aufruf: cd tools/audit && npm run --silent sim
import { DEFAULT_GAME_STATE as D } from '@/constants/game.constants';
import { SLOT_MACHINE_CONFIGS as M } from '@/constants/slot.constants';
import { MAP_BUILDINGS } from '@/constants/map.constants';
import { WORKER_CONFIGS, WORKER_ORDER, getWorkerUpgradeCost } from '@/constants/workers.constants';
import { calculateCurrentCPS, canUnlockWorker } from '@/hooks/game/useGameLoop';
import { purchaseUpgrade, getUpgradeCost, getUpgradeLevel } from '@/lib/upgrades';
import { applyPrestige, calculatePrestigeReward, calculatePrestigeStartingCoins } from '@/lib/prestige';
import { evaluateSpin } from '@/lib/slot-engine';
import { generateDailyChallenge } from '@/lib/achievements';
import { evaluateAchievements } from '@/lib/progression';
let seed=1; const rnd=()=>((seed=(seed*48271)%2147483647)/2147483647);
const spinSec=(c:any)=>(c.animationProfile.spinDurationMs+(c.reels-1)*c.animationProfile.reelLagMs+320+c.animationProfile.celebrationDurationMs)/1000;
const med=(a:number[])=>[...a].sort((x,y)=>x-y)[a.length>>1];
// spin-only run until 10k turnover
function run(pp:number){
  let coins=calculatePrestigeStartingCoins(pp,200), earned=0, spins=0, sec=0;
  const ms=M.filter((_,i)=>MAP_BUILDINGS.some(b=>b.slotMachineIndex===i && (b.requiredPrestige??0)<=pp));
  while(earned<10000 && spins<5000){
    // highest affordable bet leaving >=2 tries
    let best:any=null; for(const m of ms) for(const b of m.betOptions!) if(b<=coins/2 && (!best||b>best.b)) best={m,b};
    if(!best){ if(coins>=10) best={m:M[0],b:10}; else return {ok:false,spins,sec,coins}; }
    const o=evaluateSpin(best.m,best.b,rnd); coins+=o.winAmount-best.b; earned+=o.winAmount; spins++; sec+=spinSec(best.m);
  }
  return {ok:earned>=10000,spins,sec,coins};
}
console.log('--- spin-only: Lauf bis 10k Einnahmen');
for(const pp of [0,1,5,10,20,50,100]){ const r=Array.from({length:2000},()=>run(pp)); const ok=r.filter(x=>x.ok); console.log('PP',pp,'start',calculatePrestigeStartingCoins(pp,200),'Erfolg',(ok.length/r.length*100).toFixed(0)+'%','median spins',med(ok.map(x=>x.spins)),'median s',med(ok.map(x=>x.sec)).toFixed(0),'median coins danach',med(ok.map(x=>x.coins))); }
console.log('--- Stufentabelle'); for(const t of [1e4,2.5e4,5e4,1e5,2.5e5,5e5,1e6]) console.log(t, calculatePrestigeReward(t), 'PP je 10k', (calculatePrestigeReward(t)/t*1e4).toFixed(2));
// idle greedy
function step(s:any){ // best payback purchase
  let best:any=null; const cps=calculateCurrentCPS(s);
  for(const id of WORKER_ORDER){ const l=s.workers[id]||0; if(l===0&&!canUnlockWorker(id,s.workers,s.prestigePoints)) continue; const c=getWorkerUpgradeCost(id,l); if(!isFinite(c))continue; const n={...s,workers:{...s.workers,[id]:l+1}}; let gain=calculateCurrentCPS(n)-cps;
    // unlock-Ziel mitbewerten
    const nx=WORKER_ORDER[WORKER_ORDER.indexOf(id)+1]; const rq=WORKER_CONFIGS[nx]?.unlockRequirement as any; if(rq?.type==='worker'&&l<rq.level) gain=Math.max(gain,c/300);
    const score=c/gain+c/Math.max(cps,1); if(!best||score<best.score) best={score,c,apply:(z:any)=>({...z,coins:z.coins-c,workers:{...z.workers,[id]:l+1}})}; }
  for(const id of ['idleIncome','workerEfficiency'] as const){ const c=getUpgradeCost(id,getUpgradeLevel(s,id)); if(!isFinite(c))continue; const gain=calculateCurrentCPS(purchaseUpgrade({...s,coins:c},id))-cps; if(gain<=0)continue; const score=c/gain+c/Math.max(cps,1); if(!best||score<best.score) best={score,c,apply:(z:any)=>purchaseUpgrade(z,id)}; }
  return best;
}
const fmt=(t:number)=>t<3600?(t/60).toFixed(1)+' min':t<86400?(t/3600).toFixed(1)+' h':(t/86400).toFixed(1)+' d';
function idle(maxT:number, prestigeAt:number|null){
  let s:any={...D,workers:{}}, t=0; const seen:any={}; let cycles=0; let guard=0; const marks:any={};
  while(t<maxT && guard++<200000){
    const b=step(s); if(!b)break; const cps=calculateCurrentCPS(s);
    if(s.coins<b.c){ if(cps<=0) break; let dt=(b.c-s.coins)/cps;
      if(prestigeAt && s.totalEarnings+cps*dt>=prestigeAt){ dt=Math.max(0,(prestigeAt-s.totalEarnings)/cps); t+=dt; s=applyPrestige({...s,totalEarnings:prestigeAt}); cycles++; for(const k of [1,5,10,20,50,100]) if(s.prestigePoints>=k&&!marks[k]) marks[k]=fmt(t)+' ('+cycles+' Laeufe)'; continue; }
      t+=dt; s={...s,coins:b.c,totalEarnings:s.totalEarnings+(b.c-s.coins)}; }
    s=b.apply(s); for(const id in s.workers) if(!seen[id]) seen[id]=fmt(t); if(s.totalEarnings>=1e4&&!seen.p)seen.p=fmt(t);
  }
  return {t:fmt(t),seen,marks,cps:calculateCurrentCPS(s).toFixed(0),workers:s.workers,pp:s.prestigePoints};
}
console.log('--- idle ohne Prestige, 30 Tage'); console.log(JSON.stringify(idle(30*86400,null)));
console.log('--- idle ohne Prestige, 1 h / 8 h'); console.log(JSON.stringify(idle(3600,null))); console.log(JSON.stringify(idle(8*3600,null)));
console.log('--- idle, Prestige bei 10k, 7 Tage'); console.log(JSON.stringify(idle(7*86400,10000)));
console.log('--- idle, Prestige bei 1M'); console.log(JSON.stringify(idle(7*86400,1000000)));

// Softlock: neuer Spieler dreht nur, kauft nichts
for(const bet of [10,25,50,100]){ let busts=0; const sp:number[]=[]; const N=2000; for(let i=0;i<N;i++){ let st:any={...D,workers:{},unlockedAchievements:[]}, n=0; while(n<3000){ const b=st.coins>=bet?bet:(st.coins>=25&&bet>25?25:(st.coins>=10?10:0)); if(!b){busts++; sp.push(n); break;} const o=evaluateSpin(M[0],b,rnd); n++; st={...st,coins:st.coins-b+o.winAmount,totalEarnings:st.totalEarnings+o.winAmount,lifetimeEarnings:st.lifetimeEarnings+o.winAmount,lifetimeSpins:st.lifetimeSpins+1,lifetimeWins:st.lifetimeWins+(o.winAmount>0?1:0),lifetimeBiggestWin:Math.max(st.lifetimeBiggestWin,o.winAmount),achievementProgress:{jackpotsHit:(st.achievementProgress.jackpotsHit||0)+(o.isJackpot||o.isUltraJackpot?1:0)}}; st=evaluateAchievements(st).state; } }
console.log('bet',bet,'pleite (<10 Coins)',(busts/N*100).toFixed(1)+'% innerhalb 3000 Spins, median Spin',med(sp)); }
for(const y of [2027,2028]){ let prev='',streak=0,maxS=0,same=0; const cnt:any={}; for(let i=0;i<365;i++){const d=new Date(Date.UTC(y,0,1+i)).toISOString().slice(0,10); const c=generateDailyChallenge(d).title; cnt[c]=(cnt[c]||0)+1; if(c===prev){streak++;same++}else streak=1; maxS=Math.max(maxS,streak); prev=c;} console.log('daily',y,'wie Vortag',same,'laengste Serie',maxS,JSON.stringify(cnt)); }
// Lohnt das XP/Level: XP-Bedarf

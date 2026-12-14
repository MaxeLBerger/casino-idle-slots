// Exact RTP solver for the slot paytables.
// Enumerates every reel outcome (4^N <= 1024) instead of sampling, so the
// resulting RTP is exact rather than a simulation estimate.
//
// Design constraints baked in here:
//   * Only a full-reel match pays from the paytable. With 4 symbols per machine
//     a partial match on 4/5 reels is near-certain, so paying it forces the
//     multipliers below 1x and destroys the tier fantasy.
//   * Jackpot + ultra get a fixed slice of the RTP budget; their CHANCES are
//     derived from their headline multipliers instead of being hand-tuned.
//   * The "any pair" consolation gets its own slice and absorbs rounding drift.

const JACKPOT_BUDGET = 0.15; // share of RTP paid out by the regular jackpot
const ULTRA_BUDGET = 0.05;   // share of RTP paid out by the ultra jackpot
const CONSOLATION_BUDGET = 0.12;

const MACHINES = [
  {
    key: 'classic', name: 'Classic', reels: 3, rtpTarget: 0.94,
    weights: { cherry: 45, bell: 30, seven: 15, bar: 10 },
    order: ['cherry', 'bell', 'seven', 'bar'],
    jackpotMultiplier: 180, ultraJackpotMultiplier: 420,
  },
  {
    key: 'sapphire', name: 'Sapphire Room', reels: 3, rtpTarget: 0.952,
    weights: { gem: 35, ice7: 20, star: 28, cocktail: 17 },
    order: ['cocktail', 'star', 'gem', 'ice7'],
    jackpotMultiplier: 220, ultraJackpotMultiplier: 520,
  },
  {
    key: 'emerald', name: 'Emerald Suite', reels: 3, rtpTarget: 0.955,
    weights: { cash_stack: 33, gold_watch: 25, yacht: 23, emerald_ring: 19 }, // renormalised to 100 (was 96)
    order: ['cash_stack', 'gold_watch', 'yacht', 'emerald_ring'],
    jackpotMultiplier: 260, ultraJackpotMultiplier: 620,
  },
  {
    key: 'royal', name: 'Royal Palace', reels: 4, rtpTarget: 0.962,
    weights: { crown: 32, scepter: 27, throne: 23, faberge_egg: 18 }, // renormalised to 100 (was 88)
    order: ['crown', 'scepter', 'throne', 'faberge_egg'],
    jackpotMultiplier: 320, ultraJackpotMultiplier: 740,
  },
  {
    key: 'celestial', name: 'Celestial Deck', reels: 5, rtpTarget: 0.968,
    weights: { planet: 33, atom: 27, robot: 22, infinity: 18 }, // renormalised to 100 (was 80)
    order: ['planet', 'atom', 'robot', 'infinity'],
    jackpotMultiplier: 380, ultraJackpotMultiplier: 880,
  },
  {
    key: 'dragon', name: 'Golden Dragon', reels: 5, rtpTarget: 0.985,
    weights: { dragon: 12, coin: 34, lantern: 28, firecracker: 26 },
    order: ['coin', 'lantern', 'firecracker', 'dragon'],
    jackpotMultiplier: 520, ultraJackpotMultiplier: 1250,
  },
];

function probs(cfg) {
  const total = Object.values(cfg.weights).reduce((s, w) => s + w, 0);
  return Object.fromEntries(Object.entries(cfg.weights).map(([k, w]) => [k, w / total]));
}

// Exact enumeration -> { winProbMult, pairOnlyProb, fullMatchProb }
function analyse(cfg, paytable) {
  const symbols = Object.keys(cfg.weights);
  const p = probs(cfg);

  let winProbMult = 0, pairOnlyProb = 0, fullMatchProb = 0;
  const combo = new Array(cfg.reels);

  const walk = (i, prob) => {
    if (i === cfg.reels) {
      const counts = new Map();
      for (const s of combo) counts.set(s, (counts.get(s) ?? 0) + 1);

      let best = 0;
      counts.forEach((count, symbol) => {
        const pt = paytable[symbol];
        if (!pt) return;
        const matches = Object.keys(pt).map(Number).filter(m => count >= m).sort((a, b) => b - a);
        if (!matches.length) return;
        if (pt[matches[0]] > best) best = pt[matches[0]];
      });

      if (best > 0) { winProbMult += prob * best; fullMatchProb += prob; }
      else if ([...counts.values()].some(c => c === 2)) pairOnlyProb += prob;
      return;
    }
    for (const s of symbols) { combo[i] = s; walk(i + 1, prob * p[s]); }
  };
  walk(0, 1);
  return { winProbMult, pairOnlyProb, fullMatchProb };
}

function exactRTP(cfg, paytable, consolation, jackpotChance, ultraChance) {
  const { winProbMult, pairOnlyProb } = analyse(cfg, paytable);
  const A = ultraChance;
  const B = (1 - A) * jackpotChance;
  const rest = (1 - A) * (1 - jackpotChance);
  return A * cfg.ultraJackpotMultiplier + B * cfg.jackpotMultiplier
    + rest * (winProbMult + pairOnlyProb * consolation);
}

const roundMult = v => (v >= 100 ? Math.round(v / 5) * 5 : v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
const roundChance = v => Number(v.toPrecision(2));

const results = [];
for (const cfg of MACHINES) {
  const p = probs(cfg);

  // 1. Jackpot chances derived from the budget + headline multipliers.
  const ultraChance = roundChance(cfg.rtpTarget * ULTRA_BUDGET / cfg.ultraJackpotMultiplier);
  const jackpotChance = roundChance(cfg.rtpTarget * JACKPOT_BUDGET / cfg.jackpotMultiplier);

  const A = ultraChance;
  const B = (1 - A) * jackpotChance;
  const rest = (1 - A) * (1 - jackpotChance);
  const special = A * cfg.ultraJackpotMultiplier + B * cfg.jackpotMultiplier;

  // 2. Paytable shape: only a full-reel match pays; rarer symbol pays more.
  //    shape_i = (1/p_i) normalised against the most common symbol.
  const maxP = Math.max(...Object.values(p));
  const shape = Object.fromEntries(cfg.order.map(s => [s, maxP / p[s]]));

  // Unscaled expected value of a full match: sum p_i^N * shape_i
  const unscaled = cfg.order.reduce((sum, s) => sum + Math.pow(p[s], cfg.reels) * shape[s], 0);

  // 3. Split the remaining budget between paytable and consolation.
  const probe = Object.fromEntries(cfg.order.map(s => [s, { [cfg.reels]: shape[s] }]));
  const { pairOnlyProb } = analyse(cfg, probe);
  const consolation = roundMult(cfg.rtpTarget * CONSOLATION_BUDGET / (rest * pairOnlyProb));

  const paytableBudget = cfg.rtpTarget - special - rest * pairOnlyProb * consolation;
  const scale = paytableBudget / (rest * unscaled);

  const paytable = Object.fromEntries(
    cfg.order.map(s => [s, { [cfg.reels]: roundMult(shape[s] * scale) }])
  );

  // 4. Absorb rounding drift in the consolation multiplier.
  const withoutCons = exactRTP(cfg, paytable, 0, jackpotChance, ultraChance);
  const finalConsolation = Math.max(0, roundMult((cfg.rtpTarget - withoutCons) / (rest * pairOnlyProb)));

  const rtp = exactRTP(cfg, paytable, finalConsolation, jackpotChance, ultraChance);
  const { fullMatchProb } = analyse(cfg, paytable);

  results.push({ cfg, paytable, consolation: finalConsolation, jackpotChance, ultraChance, rtp, fullMatchProb, pairOnlyProb });
}

console.log('machine'.padEnd(16), 'reels', 'target'.padStart(7), 'exact'.padStart(8), 'drift'.padStart(8), 'hit%'.padStart(6), 'pair%'.padStart(6), 'jackpot 1 in');
for (const r of results) {
  console.log(
    r.cfg.name.padEnd(16), String(r.cfg.reels).padStart(5),
    (r.cfg.rtpTarget * 100).toFixed(1).padStart(6) + '%',
    (r.rtp * 100).toFixed(2).padStart(7) + '%',
    ((r.rtp - r.cfg.rtpTarget) * 100).toFixed(2).padStart(7) + 'pp',
    (r.fullMatchProb * 100).toFixed(2).padStart(6),
    (r.pairOnlyProb * 100).toFixed(1).padStart(6),
    String(Math.round(1 / r.jackpotChance)).padStart(12)
  );
}

console.log('\n===== paste-ready =====\n');
for (const r of results) {
  console.log(`// ${r.cfg.name} — exact RTP ${(r.rtp * 100).toFixed(2)}% (target ${(r.cfg.rtpTarget * 100).toFixed(1)}%)`);
  console.log(`      jackpotChance: ${r.jackpotChance},`);
  console.log(`      ultraJackpotChance: ${r.ultraChance},`);
  console.log(`      consolationMultiplier: ${r.consolation},`);
  console.log(`      symbolWeights: {`);
  for (const s of r.cfg.order) console.log(`        ${s}: ${r.cfg.weights[s]},`);
  console.log(`      },`);
  console.log(`      paytable: {`);
  for (const s of r.cfg.order) {
    const body = Object.entries(r.paytable[s]).map(([k, v]) => `${k}: ${v}`).join(', ');
    console.log(`        ${s}: { ${body} },`);
  }
  console.log(`      },\n`);
}

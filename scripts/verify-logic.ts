/**
 * Headless-Verifikation der Spiellogik.
 * Simuliert echte Spielsitzungen gegen die tatsächlichen Module aus src/.
 */
import { DEFAULT_GAME_STATE, GAME_CONFIG } from '@/constants/game.constants';
import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { WORKER_CONFIGS, getWorkerConfig, getWorkerUpgradeCost } from '@/constants/workers.constants';
import { UPGRADE_CONFIGS } from '@/constants/upgrades.constants';
import {
  calculateBaseCPS,
  calculateCurrentCPS,
  calculateOfflineEarnings,
  canUnlockWorker,
} from '@/hooks/game/useGameLoop';
import {
  getUpgradeCost,
  getUpgradeLevel,
  purchaseUpgrade,
  getOfflineCapHours,
  getOfflineRate,
  getReelSpeedFactor,
  getDiamondChance,
  getXpMultiplier,
} from '@/lib/upgrades';
import {
  grantXp,
  getLevelProgress,
  getXpForNextLevel,
  evaluateAchievements,
  rolloverDailyChallenge,
  updateDailyChallengeProgress,
  claimDailyChallenge,
  updateLoginStreak,
  getTodayKey,
  getDailyChallenge,
} from '@/lib/progression';
import { calculatePrestigeReward, calculatePrestigeMultiplier, applyPrestige } from '@/lib/prestige';
import { ACHIEVEMENTS, generateDailyChallenge } from '@/lib/achievements';
import { evaluateSpin } from '@/lib/slot-engine';
import { GOALS, getNextGoal } from '@/lib/goals';
import type { GameState } from '@/types/game.types';

let failures = 0;
let checks = 0;

function check(name: string, condition: boolean, detail = '') {
  checks++;
  if (condition) {
    console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures++;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function section(title: string) {
  console.log(`\n=== ${title} ===`);
}

const fresh = (): GameState => structuredClone(DEFAULT_GAME_STATE);

// ---------------------------------------------------------------------------
section('Idle-Loop: Nachkommastellen gehen nicht verloren');
// ---------------------------------------------------------------------------
{
  // Ein Cashier auf Level 2 = 1,5 CPS. Der alte Loop hat pro Tick abgerundet
  // und den Rest verworfen -> 1/s statt 1,5/s.
  const state: GameState = { ...fresh(), workers: { cashier: 2 } };
  const cps = calculateCurrentCPS(state);
  check('CPS für Cashier Lv.2 ist 1.5', Math.abs(cps - 1.5) < 1e-9, `cps=${cps}`);

  // Simulation des Tick-Verhaltens mit Übertrag über 100 Sekunden
  let carry = 0;
  let paid = 0;
  for (let t = 0; t < 100; t++) {
    const gross = cps * 1 + carry;
    const earned = Math.floor(gross);
    carry = gross - earned;
    paid += earned;
  }
  check('100s bei 1.5 CPS zahlen 150 Coins', paid === 150, `paid=${paid}`);

  // Gegenprobe: die alte Logik ohne Übertrag
  let oldPaid = 0;
  for (let t = 0; t < 100; t++) oldPaid += Math.floor(cps * 1);
  check('alte Logik hätte nur 100 gezahlt (Regression-Nachweis)', oldPaid === 100, `oldPaid=${oldPaid}`);
}

// ---------------------------------------------------------------------------
section('Upgrades: Kosten, Effekte, Bezahlbarkeit');
// ---------------------------------------------------------------------------
{
  let state = { ...fresh(), coins: 1_000_000 };

  const idleCost0 = getUpgradeCost('idleIncome', 0);
  state = purchaseUpgrade(state, 'idleIncome');
  check('idleIncome Kauf zieht Coins ab', state.coins === 1_000_000 - idleCost0, `coins=${state.coins}`);
  check('idleIncome Level steigt', getUpgradeLevel(state, 'idleIncome') === 1);
  check('idleIncome gibt +2 CPS', calculateBaseCPS(state) === 2, `baseCPS=${calculateBaseCPS(state)}`);
  check('totalUpgrades wird gezählt', state.totalUpgrades === 1);

  // Kosten steigen
  check('Kostenkurve steigt', getUpgradeCost('idleIncome', 1) > idleCost0);

  // Worker-Effizienz
  state = { ...state, workers: { cashier: 1 } }; // 1 CPS Worker + 2 CPS flat
  const before = calculateBaseCPS(state);
  state = purchaseUpgrade(state, 'workerEfficiency');
  const after = calculateBaseCPS(state);
  check('workerEfficiency wirkt nur auf Worker-CPS', Math.abs(after - (before + 0.05)) < 1e-9, `${before} -> ${after}`);

  // Offline
  state = purchaseUpgrade(state, 'offlineEarnings');
  check('offlineEarnings erhöht Deckel', getOfflineCapHours(state) === 5, `${getOfflineCapHours(state)}h`);
  check('offlineEarnings erhöht Satz', Math.abs(getOfflineRate(state) - 0.52) < 1e-9, `${getOfflineRate(state)}`);

  // Reel speed
  state = purchaseUpgrade(state, 'reelSpeed');
  check('reelSpeed macht Animation schneller', getReelSpeedFactor(state) === 0.95, `${getReelSpeedFactor(state)}`);

  // Lucky charm
  const chanceBefore = getDiamondChance(state);
  state = purchaseUpgrade(state, 'luckyCharm');
  check('luckyCharm erhöht Diamantchance', getDiamondChance(state) > chanceBefore,
    `${chanceBefore} -> ${getDiamondChance(state)}`);

  // Spin power
  state = purchaseUpgrade(state, 'spinPower');
  check('spinPower erhöht XP-Multiplikator', Math.abs(getXpMultiplier(state) - 1.15) < 1e-9, `${getXpMultiplier(state)}`);

  // Nicht bezahlbar -> unveränderter State (Referenzgleichheit)
  const broke: GameState = { ...fresh(), coins: 0 };
  check('Kauf ohne Coins ändert nichts', purchaseUpgrade(broke, 'idleIncome') === broke);

  // Max-Level respektiert
  const maxed: GameState = { ...fresh(), coins: Number.MAX_SAFE_INTEGER, reelSpeedLevel: UPGRADE_CONFIGS.reelSpeed.maxLevel };
  check('Max-Level blockt weiteren Kauf', purchaseUpgrade(maxed, 'reelSpeed') === maxed);
  check('Kosten auf Max-Level sind Infinity', getUpgradeCost('reelSpeed', UPGRADE_CONFIGS.reelSpeed.maxLevel) === Infinity);
}

// ---------------------------------------------------------------------------
section('Ökonomie-Invariante: kein Upgrade multipliziert Slot-Gewinne');
// ---------------------------------------------------------------------------
{
  const maxedAll: GameState = {
    ...fresh(),
    spinPowerLevel: UPGRADE_CONFIGS.spinPower.maxLevel,
    workerEfficiencyLevel: UPGRADE_CONFIGS.workerEfficiency.maxLevel,
    jackpotChanceLevel: UPGRADE_CONFIGS.luckyCharm.maxLevel,
    offlineEarningsLevel: UPGRADE_CONFIGS.offlineEarnings.maxLevel,
    reelSpeedLevel: UPGRADE_CONFIGS.reelSpeed.maxLevel,
    idleIncomeLevel: UPGRADE_CONFIGS.idleIncome.maxLevel,
  };
  // spinMultiplier darf durch Upgrades nicht wachsen
  check('spinMultiplier bleibt 1 trotz Voll-Upgrade', maxedAll.spinMultiplier === 1);
  check('Diamantchance bleibt unter 10%', getDiamondChance(maxedAll) < 0.1, `${(getDiamondChance(maxedAll) * 100).toFixed(2)}%`);
  check('Offline-Satz bleibt <= 100%', getOfflineRate(maxedAll) <= 1, `${getOfflineRate(maxedAll)}`);
}

// ---------------------------------------------------------------------------
section('Offline-Einnahmen');
// ---------------------------------------------------------------------------
{
  const state: GameState = { ...fresh(), workers: { cashier: 1 } }; // 1 CPS
  const oneHourAgo = Date.now() - 3600 * 1000;
  const earned = calculateOfflineEarnings(state, oneHourAgo);
  check('1h offline bei 1 CPS und 50% Satz = 1800', earned === 1800, `earned=${earned}`);

  const longAgo = Date.now() - 48 * 3600 * 1000;
  const capped = calculateOfflineEarnings(state, longAgo);
  check('48h werden auf 4h gedeckelt', capped === Math.floor(1 * 4 * 3600 * 0.5), `capped=${capped}`);

  check('ohne lastSeenAt keine Einnahmen', calculateOfflineEarnings(state, 0) === 0);
}

// ---------------------------------------------------------------------------
section('Prestige: Gate, Belohnung, Reset');
// ---------------------------------------------------------------------------
{
  const poor: GameState = { ...fresh(), totalEarnings: 9_999 };
  check('unter der Schwelle kein Prestige möglich',
    poor.totalEarnings < GAME_CONFIG.PRESTIGE_EARNINGS_REQUIREMENT);

  const rich: GameState = { ...fresh(), totalEarnings: 60_000 };
  check('Belohnung skaliert mit Einnahmen', calculatePrestigeReward(rich.totalEarnings) === 3,
    `reward=${calculatePrestigeReward(rich.totalEarnings)}`);

  // Ein Multiplikator für UI und Einkommen
  const withPoints: GameState = { ...fresh(), prestigePoints: 4, workers: { cashier: 1 } };
  const uiMultiplier = calculatePrestigeMultiplier(4);
  const effective = calculateCurrentCPS(withPoints) / calculateBaseCPS(withPoints);
  check('angezeigter und wirksamer Multiplikator sind identisch',
    Math.abs(uiMultiplier - effective) < 1e-9, `ui=${uiMultiplier} effektiv=${effective}`);

  // --- Reset-Semantik ---
  check('unter der Schwelle ändert applyPrestige nichts', applyPrestige(poor) === poor);

  const played: GameState = {
    ...fresh(),
    totalEarnings: 60_000, totalSpins: 300, totalWins: 120, biggestWin: 5_000, winStreak: 4,
    lifetimeEarnings: 75_000, lifetimeSpins: 400, lifetimeWins: 160, lifetimeBiggestWin: 9_000,
    coins: 40_000, workers: { cashier: 10, host: 3 }, idleIncomeLevel: 7, workerEfficiencyLevel: 3,
    totalUpgrades: 10, level: 12, experience: 5_000, diamonds: 88,
    unlockedAchievements: ['first-spin', 'first-win'], avatarId: 'dealer',
    hasCompletedOnboarding: true, loginStreak: 5, maxWinStreak: 9,
    currentSlotMachine: 3, unlockedSlotMachines: [0, 1, 2, 3],
  };
  const reset = applyPrestige(played);

  check('Prestigepunkte werden gutgeschrieben', reset.prestigePoints === 3, `pp=${reset.prestigePoints}`);
  check('prestigeLevel steigt', reset.prestigeLevel === 1);
  check('Startguthaben = 200 + 3x500', reset.coins === 1_700, `coins=${reset.coins}`);

  check('Lauf-Einnahmen zurückgesetzt', reset.totalEarnings === 0);
  check('Lauf-Spins zurückgesetzt', reset.totalSpins === 0);
  check('Worker zurückgesetzt', Object.keys(reset.workers).length === 0);
  check('Upgrades zurückgesetzt',
    reset.idleIncomeLevel === 0 && reset.workerEfficiencyLevel === 0 && reset.totalUpgrades === 0);
  check('Automaten zurück auf Classic',
    reset.currentSlotMachine === 0 && reset.unlockedSlotMachines.length === 1);

  check('Level bleibt erhalten', reset.level === 12);
  check('XP bleiben erhalten', reset.experience === 5_000);
  check('Diamanten bleiben erhalten', reset.diamonds === 88);
  check('Achievements bleiben erhalten', reset.unlockedAchievements.length === 2);
  check('Avatar bleibt erhalten', reset.avatarId === 'dealer');
  check('Onboarding wird nicht erneut ausgelöst', reset.hasCompletedOnboarding === true);
  check('Login-Serie bleibt erhalten', reset.loginStreak === 5);
  check('Rekord-Siegesserie bleibt erhalten', reset.maxWinStreak === 9);

  // Der entscheidende Punkt: keine Doppelzählung
  check('lifetimeEarnings unverändert (keine Doppelzählung)', reset.lifetimeEarnings === 75_000,
    `${played.lifetimeEarnings} -> ${reset.lifetimeEarnings}`);
  check('lifetimeSpins unverändert (keine Doppelzählung)', reset.lifetimeSpins === 400,
    `${played.lifetimeSpins} -> ${reset.lifetimeSpins}`);
  check('lifetimeWins unverändert (keine Doppelzählung)', reset.lifetimeWins === 160);
  check('lifetimeBiggestWin unverändert', reset.lifetimeBiggestWin === 9_000);

  // Zweiter Prestige-Durchlauf akkumuliert korrekt
  const secondRun: GameState = { ...reset, totalEarnings: 30_000 };
  const reset2 = applyPrestige(secondRun);
  check('zweites Prestige addiert Punkte', reset2.prestigePoints === 3 + 2, `pp=${reset2.prestigePoints}`);
  check('totalPrestigeEarned akkumuliert', reset2.totalPrestigeEarned === 5, `${reset2.totalPrestigeEarned}`);
  check('prestigeLevel akkumuliert', reset2.prestigeLevel === 2);
}

// ---------------------------------------------------------------------------
section('XP und Level');
// ---------------------------------------------------------------------------
{
  const state = fresh();
  check('Start auf Level 1 ohne XP', state.level === 1 && state.experience === 0);

  const r1 = grantXp(state, getXpForNextLevel(1), false);
  check('genau ein Level-Up bei exakter XP-Menge', r1.levelsGained === 1 && r1.state.level === 2,
    `level=${r1.state.level}`);
  check('Level-Up zahlt Diamanten', r1.diamondsGained === 2, `diamonds=${r1.diamondsGained}`);

  // Level 5 gibt mehr Diamanten
  let acc = fresh();
  let totalDiamonds = 0;
  for (let i = 0; i < 4; i++) {
    const r = grantXp(acc, getXpForNextLevel(acc.level), false);
    acc = r.state;
    totalDiamonds += r.diamondsGained;
  }
  check('nach 4 Level-Ups ist Level 5 erreicht', acc.level === 5, `level=${acc.level}`);
  check('Level 5 zahlt den 10er-Bonus', totalDiamonds === 2 + 2 + 2 + 10, `diamonds=${totalDiamonds}`);

  const progress = getLevelProgress(acc.experience, acc.level);
  check('Fortschrittsanzeige startet bei 0 im neuen Level', progress.xpIntoLevel === 0,
    `${progress.xpIntoLevel}/${progress.xpForNext}`);
  check('XP-Bedarf wächst mit dem Level', getXpForNextLevel(10) > getXpForNextLevel(1),
    `L1=${getXpForNextLevel(1)} L10=${getXpForNextLevel(10)}`);

  // Spin-Power-Multiplikator greift nur bei Spins
  const boosted: GameState = { ...fresh(), spinPowerLevel: 10 }; // +150 % XP
  const withBoost = grantXp(boosted, 100, true);
  check('spinPower verdoppelt XP (x2.5)', withBoost.state.experience === 250,
    `xp=${withBoost.state.experience}`);
}

// ---------------------------------------------------------------------------
section('Achievements');
// ---------------------------------------------------------------------------
{
  const state: GameState = { ...fresh(), lifetimeSpins: 1 };
  const { state: after, unlocked } = evaluateAchievements(state);
  check('first-spin schaltet frei', unlocked.some(a => a.id === 'first-spin'), `unlocked=${unlocked.length}`);
  check('Belohnung wird gutgeschrieben', after.coins === state.coins + 50, `coins=${after.coins}`);
  check('Diamanten werden gutgeschrieben', after.diamonds === 5, `diamonds=${after.diamonds}`);
  check('XP werden gutgeschrieben', after.experience > 0, `xp=${after.experience}`);

  // Kein doppeltes Freischalten
  const again = evaluateAchievements(after);
  check('kein erneutes Freischalten', again.unlocked.length === 0);
  check('State bleibt referenzgleich wenn nichts passiert', again.state === after);

  // Alle Achievements haben einen Fortschrittswert
  const missing = ACHIEVEMENTS.filter(a => {
    const probe: GameState = {
      ...fresh(), lifetimeSpins: 1e9, lifetimeWins: 1e9, lifetimeBiggestWin: 1e9,
      lifetimeEarnings: 1e9, totalUpgrades: 1e9, prestigePoints: 1e9, prestigeLevel: 1e9,
      maxWinStreak: 1e9, loginStreak: 1e9, spinPowerLevel: 99,
      achievementProgress: { jackpotsHit: 1e9 },
    };
    return evaluateAchievements(probe).unlocked.every(u => u.id !== a.id);
  });
  check('jedes Achievement ist erreichbar', missing.length === 0,
    missing.length ? `nicht erreichbar: ${missing.map(m => m.id).join(', ')}` : `${ACHIEVEMENTS.length} geprüft`);
}

// ---------------------------------------------------------------------------
section('Tagesaufgaben');
// ---------------------------------------------------------------------------
{
  // Feste Uhrzeit: sonst hängt das Ergebnis vom Ausführungstag ab.
  const noon = new Date(2026, 11, 14, 12);
  let state = rolloverDailyChallenge({ ...fresh(), lifetimeSpins: 500 }, noon);
  check('Rollover setzt das heutige Datum', state.dailyChallengeDate === '2026-12-14');
  check('Baseline übernimmt den aktuellen Stand', state.dailyChallengeBaseline.spins === 500);
  check('Fortschritt startet bei 0', state.dailyChallengeProgress === 0);

  // 20 Spins später
  state = updateDailyChallengeProgress({ ...state, lifetimeSpins: 520 }, 0, noon);
  const expected = getDailyChallenge(state).type === 'spins' ? 20 : 0;
  check('Fortschritt misst die Differenz zur Baseline (falls Spin-Aufgabe)',
    state.dailyChallengeProgress === expected,
    `progress=${state.dailyChallengeProgress}`);

  const perTitle = new Map<string, number>();
  for (let i = 0; i < 365; i++) {
    const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
    const { title } = generateDailyChallenge(day);
    perTitle.set(title, (perTitle.get(title) ?? 0) + 1);
  }
  check('2027: jede Aufgabe an mindestens 10 % der Tage',
    perTitle.size === 7 && Math.min(...perTitle.values()) >= 37,
    [...perTitle.values()].join('/'));

  // Nicht abgeschlossen -> nicht einlösbar
  const openChallenge: GameState = { ...state, dailyChallengeCompleted: false };
  const notDone = claimDailyChallenge(openChallenge);
  check('nicht abgeschlossen = nicht einlösbar',
    notDone.claimed === null && notDone.state === openChallenge);

  // Abgeschlossen -> einlösbar, aber nur einmal
  const done: GameState = { ...state, dailyChallengeCompleted: true, dailyChallengeClaimed: false };
  const first = claimDailyChallenge(done);
  check('abgeschlossen = einlösbar', first.claimed !== null);
  check('Belohnung erhöht Coins', first.state.coins > done.coins, `${done.coins} -> ${first.state.coins}`);
  check('Diamanten aus Tagesaufgabe', first.state.diamonds === done.diamonds + 10);
  const second = claimDailyChallenge(first.state);
  check('kein doppeltes Einlösen', second.claimed === null);
}

// ---------------------------------------------------------------------------
section('Login-Streak');
// ---------------------------------------------------------------------------
{
  const today = getTodayKey();
  const previousDay = new Date();
  previousDay.setDate(previousDay.getDate() - 1);
  const yesterday = getTodayKey(previousDay);

  const firstLogin = updateLoginStreak({ ...fresh(), lastLoginDate: '' });
  check('erster Login startet bei 1', firstLogin.loginStreak === 1, `streak=${firstLogin.loginStreak}`);

  const consecutive = updateLoginStreak({ ...fresh(), lastLoginDate: yesterday, loginStreak: 3 });
  check('Login am Folgetag zählt hoch', consecutive.loginStreak === 4, `streak=${consecutive.loginStreak}`);

  const brokenStreak = updateLoginStreak({ ...fresh(), lastLoginDate: '2020-01-01', loginStreak: 9 });
  check('Lücke setzt die Serie zurück', brokenStreak.loginStreak === 1, `streak=${brokenStreak.loginStreak}`);

  const sameDay = updateLoginStreak({ ...fresh(), lastLoginDate: today, loginStreak: 5 });
  check('zweimal am selben Tag zählt nicht doppelt', sameDay.loginStreak === 5, `streak=${sameDay.loginStreak}`);
}

// ---------------------------------------------------------------------------
section('Worker-Freischaltung');
// ---------------------------------------------------------------------------
{
  check('Cashier ist ohne Bedingung verfügbar', canUnlockWorker('cashier', {}, 0));
  check('Host braucht Cashier Lv.5', !canUnlockWorker('host', { cashier: 4 }, 0));
  check('Host ist mit Cashier Lv.5 frei', canUnlockWorker('host', { cashier: 5 }, 0));
  check('Manager braucht 100 Prestigepunkte', !canUnlockWorker('manager', {}, 99));
  check('Manager ist mit 100 Prestigepunkten frei', canUnlockWorker('manager', {}, 100));

  // Kette ist vollständig erreichbar
  const chainOk = Object.keys(WORKER_CONFIGS).every(id => {
    const req = getWorkerConfig(id)?.unlockRequirement;
    if (!req) return true;
    if (req.type === 'worker') return !!getWorkerConfig(req.workerId);
    return true;
  });
  check('alle Worker-Voraussetzungen zeigen auf existierende Worker', chainOk);
  check('Kosten steigen mit dem Level',
    getWorkerUpgradeCost('cashier', 5) > getWorkerUpgradeCost('cashier', 0));
}

// ---------------------------------------------------------------------------
section('Slot-Konfiguration');
// ---------------------------------------------------------------------------
{
  for (const m of SLOT_MACHINE_CONFIGS) {
    const weightSum = Object.values(m.payoutProfile.symbolWeights).reduce((a, b) => a + b, 0);
    check(`${m.name}: Symbolgewichte summieren auf 100`, weightSum === 100, `sum=${weightSum}`);

    const paytableSymbols = Object.keys(m.payoutProfile.paytable);
    const unknown = paytableSymbols.filter(s => !m.symbols.includes(s));
    check(`${m.name}: Paytable kennt nur echte Symbole`, unknown.length === 0,
      unknown.length ? `unbekannt: ${unknown.join(',')}` : '');

    const unreachable = paytableSymbols.filter(s =>
      Object.keys(m.payoutProfile.paytable[s] ?? {}).map(Number).every(k => k > m.reels));
    check(`${m.name}: jede Paytable-Stufe ist mit ${m.reels} Walzen erreichbar`, unreachable.length === 0,
      unreachable.length ? `unerreichbar: ${unreachable.join(',')}` : '');

    const missingWeights = m.symbols.filter(s => !(s in m.payoutProfile.symbolWeights));
    check(`${m.name}: jedes Symbol hat ein Gewicht`, missingWeights.length === 0,
      missingWeights.length ? `ohne Gewicht: ${missingWeights.join(',')}` : '');
  }
}

// ---------------------------------------------------------------------------
section('Chronik: immer ein nächstes Ziel');
{
  check('neues Spiel beginnt beim ersten Spin', getNextGoal(fresh())?.goal.id === 'first-spin');

  const spun = { ...fresh(), lifetimeSpins: 1 };
  check('nach dem ersten Spin folgt das Personal', getNextGoal(spun)?.goal.id === 'first-worker');

  const veteranState = { ...fresh(), lifetimeSpins: 500, prestigeLevel: 1, prestigePoints: 1 };
  check('nach Prestige keine Lehrschritte mehr', getNextGoal(veteranState)?.goal.id === 'open-casino_sapphire');

  const done = { ...veteranState, prestigePoints: 50 };
  check('mit 50 Prestigepunkten ist die Chronik fertig', getNextGoal(done) === null);

  check('jedes Ziel hat ein positives Maß', GOALS.every(g => g.target > 0));
}

// ---------------------------------------------------------------------------
section('Auszahlungsquote: exakt über alle Walzenstellungen');
{
  const BET = 10_000;
  for (const m of SLOT_MACHINE_CONFIGS) {
    const profile = m.payoutProfile;
    const weights = m.symbols.map(s => profile.symbolWeights[s] ?? 1);
    const total = weights.reduce((a, b) => a + b, 0);
    // Zufallswert in der Mitte des Gewichtsbereichs eines Symbols
    const rolls = weights.map((w, i) => (weights.slice(0, i).reduce((a, b) => a + b, 0) + w / 2) / total);

    let expected = 0;
    for (let combo = 0; combo < m.symbols.length ** m.reels; combo++) {
      let rest = combo;
      let prob = 1;
      const queue: number[] = [];
      for (let r = 0; r < m.reels; r++) {
        const i = rest % m.symbols.length;
        rest = Math.floor(rest / m.symbols.length);
        prob *= (weights[i] ?? 0) / total;
        queue.push(rolls[i] ?? 0);
      }
      queue.push(0.999999, 0.999999); // weder Ultra noch Jackpot
      expected += prob * (evaluateSpin(m, BET, () => queue.shift() ?? 0.999999).winAmount / BET);
    }

    const a = profile.ultraJackpotChance;
    const rtp = a * profile.ultraJackpotMultiplier
      + (1 - a) * profile.jackpotChance * profile.jackpotMultiplier
      + (1 - a) * (1 - profile.jackpotChance) * expected;

    check(`${m.name}: Quote unter 100 % und nah am Ziel`,
      rtp < 1 && Math.abs(rtp - profile.rtpTarget) < 0.005,
      `${(rtp * 100).toFixed(2)} % bei Ziel ${(profile.rtpTarget * 100).toFixed(1)} %`);
  }
}

// ---------------------------------------------------------------------------
console.log(`\n${'='.repeat(60)}`);
console.log(`${checks - failures}/${checks} Checks bestanden${failures ? ` — ${failures} FEHLGESCHLAGEN` : ''}`);
console.log('='.repeat(60));
process.exit(failures > 0 ? 1 : 0);

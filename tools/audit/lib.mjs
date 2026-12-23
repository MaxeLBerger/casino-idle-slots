// Gemeinsame Helfer: Browserstart mit Wegwerf-Profil, Aufräumen per Profilname, Spielstände.
// Aufruf der Skripte: siehe README.md. Ausgabe nach <repo>/.audit-out (AUDIT), gemessen wird <repo> (REPO).
// Server: BASE (Dev, Default http://127.0.0.1:5311/), PROD (Preview-Build, Default http://127.0.0.1:5312/casino-idle-slots/)
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const BASE = process.env.BASE || 'http://127.0.0.1:5311/';
export const PROD = process.env.PROD || 'http://127.0.0.1:5312/casino-idle-slots/';
export const REPO = path.resolve(process.env.REPO || path.join(import.meta.dirname, '..', '..'));
export const AUDIT = path.resolve(process.env.AUDIT || path.join(import.meta.dirname, '..', '..', '.audit-out'));
export const SHOTS = path.join(AUDIT, 'screens');
mkdirSync(SHOTS, { recursive: true });

const PREFIX = 'cis-uiaudit-';

function killByProfile(name) {
  const script = `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${name}*' -and $_.Name -match 'msedge|chrome|headless' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
  try { execFileSync('powershell', ['-NoProfile', '-Command', script], { stdio: 'ignore' }); } catch { /* nichts zu beenden */ }
}

function reapStale() {
  for (const f of readdirSync(tmpdir())) {
    if (!f.startsWith(PREFIX) || !f.endsWith('.lock')) continue;
    const lock = path.join(tmpdir(), f);
    const pid = Number(readFileSync(lock, 'utf8'));
    try { process.kill(pid, 0); continue; } catch { /* tot */ }
    const name = f.slice(0, -5);
    killByProfile(name);
    rmSync(path.join(tmpdir(), name), { recursive: true, force: true });
    rmSync(lock, { force: true });
  }
}

export async function withBrowser(contextOptions, fn) {
  reapStale();
  const name = `${PREFIX}${process.pid}-${Date.now()}`;
  const profile = path.join(tmpdir(), name);
  writeFileSync(`${profile}.lock`, String(process.pid));
  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    killByProfile(name);
    for (let i = 0; i < 5; i++) {
      try { rmSync(profile, { recursive: true, force: true }); break; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500); }
    }
    rmSync(`${profile}.lock`, { force: true });
  };
  for (const ev of ['exit', 'SIGINT', 'SIGTERM', 'SIGBREAK', 'uncaughtException']) {
    process.once(ev, (e) => { cleanup(); if (ev !== 'exit') { if (e instanceof Error) console.error(e); process.exit(1); } });
  }
  const context = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, ...contextOptions });
  try {
    return await fn(context);
  } finally {
    await context.close().catch(() => {});
    cleanup();
  }
}

export const VIEWPORTS = {
  m390: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
  d1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  m320: { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
};

const today = () => new Date().toISOString().slice(0, 10);

export const SAVES = {
  none: null,
  fresh: { hasCompletedOnboarding: true },
  mid: {
    hasCompletedOnboarding: true, coins: 48750, diamonds: 140, prestigePoints: 7, prestigeLevel: 2, level: 9, experience: 2100,
    totalEarnings: 8200, lifetimeEarnings: 96000, totalSpins: 140, totalWins: 41, lifetimeSpins: 620, lifetimeWins: 190,
    biggestWin: 2400, lifetimeBiggestWin: 5200, totalUpgrades: 6, idleIncomeLevel: 3, workerEfficiencyLevel: 2, reelSpeedLevel: 1,
    workers: { cashier: 12, host: 6, security: 2 }, unlockedSlotMachines: [0, 1], unlockedAchievements: [], maxWinStreak: 4, loginStreak: 3,
  },
  rich: {
    hasCompletedOnboarding: true, coins: 987654321, diamonds: 125000, prestigePoints: 260, prestigeLevel: 14, level: 42, experience: 90000,
    totalEarnings: 2500000, lifetimeEarnings: 1.2e12, totalSpins: 5200, totalWins: 1600, lifetimeSpins: 48000, lifetimeWins: 15000,
    biggestWin: 1250000, lifetimeBiggestWin: 5200000, totalUpgrades: 60,
    idleIncomeLevel: 100, workerEfficiencyLevel: 100, reelSpeedLevel: 100, spinPowerLevel: 100, jackpotChanceLevel: 100, offlineEarningsLevel: 100,
    workers: { cashier: 100, host: 100, security: 40, analyst: 30, vip_concierge: 20, marketing: 20, technician: 10, manager: 3 },
    unlockedSlotMachines: [0, 1, 2, 3, 4, 5], loginStreak: 12, maxWinStreak: 11, avatarId: 'vipHost',
  },
  broke: { hasCompletedOnboarding: true, coins: 0, lifetimeSpins: 30, totalSpins: 30 },
  prestigeReady: { hasCompletedOnboarding: true, coins: 62000, totalEarnings: 120000, lifetimeEarnings: 120000, level: 8, experience: 1500, prestigePoints: 3, prestigeLevel: 1, lifetimeSpins: 200, workers: { cashier: 20, host: 8 } },
  dailyDone: { hasCompletedOnboarding: true, coins: 5000, dailyChallengeDate: today(), dailyChallengeProgress: 9e9, dailyChallengeCompleted: true, lifetimeSpins: 200 },
};

SAVES.midRoh = { ...SAVES.mid };

export function payload(save, patch = {}, ageMs = 0) {
  if (!save) return null;
  return JSON.stringify({ version: 1, savedAt: ageMs ? Date.now() - ageMs : Date.now() + 120e3, state: { ...save, ...patch } });
}

/**
 * Lässt die App jeden Seed einmal selbst auswerten (Erfolge, Belohnungen, Tageswechsel) und merkt sich
 * das Ergebnis. Sonst liegen auf jedem Screenshot die Erfolgs-Toasts des ersten Ladens.
 */
export async function settleSaves(context) {
  for (const key of Object.keys(SAVES)) {
    if (!SAVES[key] || key === 'midRoh') continue;
    const page = await openPage(context, { save: key });
    await wait(6500);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('casino-idle-slots:v1') || 'null')?.state);
    if (state) SAVES[key] = state;
    await page.close();
  }
}

/** Neue Seite mit gesetztem Spielstand. */
export async function openPage(context, { save = 'fresh', patch = {}, ageMs = 0, url = BASE, log } = {}) {
  const page = await context.newPage();
  const data = payload(SAVES[save], patch, ageMs);
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    if (d) localStorage.setItem('casino-idle-slots:v1', d);
  }, data);
  if (log) {
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
    page.on('pageerror', (e) => log.push(`pageerror: ${e.message.slice(0, 200)}`));
    page.on('dialog', async (d) => { log.push(`native-dialog(${d.type()}): ${d.message()}`); await d.dismiss(); });
  }
  await page.goto(url, { waitUntil: 'load' });
  return page;
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const exists = existsSync;

// ---- Navigation je Bildschirm ----
const click = (page, name, exact = true) => page.getByRole('button', { name, exact }).first().click();
export const go = {
  map: async (p) => { await p.getByRole('button', { name: /Weiterspielen|Spiel starten/ }).click(); await wait(1600); },
  building: async (p, name) => { await go.map(p); await p.locator(`button[aria-label="${name}"]`).click(); await p.getByRole('region', { name }).getByRole('button').last().click(); await wait(900); },
  top: async (p, name) => { await go.map(p); await click(p, name); await wait(900); },
  menu: async (p, name) => { await go.map(p); await click(p, 'Mehr'); await p.getByRole('menuitem', { name }).click(); await wait(900); },
};

/** Alle Zustände: [Name, {save, patch, ageMs}, Schritte, Optionen] */
export const STATES = [
  ['01-start-neu', { save: 'none' }, async () => wait(800)],
  ['02-start-weiter', { save: 'mid' }, async () => wait(800)],
  ['03-start-neues-spiel-bestaetigen', { save: 'mid' }, async (p) => { await wait(500); await click(p, 'Neues Spiel'); await wait(300); }],
  ['04-intro-szene1', { save: 'none' }, async (p) => { await click(p, 'Spiel starten'); await wait(4200); }],
  ['05-intro-szene3-cta', { save: 'none' }, async (p) => { await click(p, 'Spiel starten'); await p.getByRole('button', { name: 'Los geht’s' }).waitFor({ timeout: 30000 }); await wait(1200); }, { only: ['m390', 'd1440', 'm320'] }],
  ['10-karte-neu', { save: 'fresh' }, go.map],
  ['11-karte-mitte', { save: 'mid' }, go.map],
  ['12-karte-alles-offen', { save: 'rich' }, go.map],
  ['16-erfolg-toasts-beim-laden', { save: 'midRoh' }, async () => wait(1200)],
  ['13-offline-ertrag-dialog', { save: 'mid', ageMs: 3 * 3600e3 }, go.map],
  ['14-level-dialog', { save: 'mid' }, (p) => go.top(p, 'Level 9')],
  ['15-mehr-menue', { save: 'mid' }, async (p) => { await go.map(p); await click(p, 'Mehr'); await wait(400); }],
  ['20-slot-classic', { save: 'mid' }, (p) => go.building(p, 'Classic Lounge')],
  ['21-slot-dreht', { save: 'mid' }, async (p) => { await go.building(p, 'Classic Lounge'); await p.getByRole('button', { name: /^Drehen/ }).click(); await wait(450); }, { still: true }],
  ['22-slot-zu-wenig-coins', { save: 'broke', patch: { coins: 0 } }, (p) => go.building(p, 'Classic Lounge')],
  ['23-slot-gewinnplan', { save: 'mid' }, async (p) => { await go.building(p, 'Classic Lounge'); await click(p, 'Gewinnplan'); await wait(400); }],
  ['24-slot-jackpot-overlay', { save: 'mid' }, async (p) => { await go.building(p, 'Classic Lounge'); await p.evaluate(() => { Math.random = () => 0.0001; }); await p.getByRole('button', { name: /^Drehen/ }).click(); await p.getByRole('dialog', { name: / Coins$/ }).waitFor({ timeout: 15000 }); await wait(2600); }, { still: true }],
  ['25-slot-sapphire', { save: 'rich' }, (p) => go.building(p, 'Sapphire Room')],
  ['26-slot-emerald', { save: 'rich' }, (p) => go.building(p, 'Emerald Suite')],
  ['27-slot-royal', { save: 'rich' }, (p) => go.building(p, 'Royal Palace')],
  ['28-slot-celestial', { save: 'rich' }, (p) => go.building(p, 'Celestial Deck')],
  ['29-slot-dragon', { save: 'rich' }, (p) => go.building(p, 'Golden Dragon')],
  ['30-personal-neu', { save: 'fresh' }, (p) => go.building(p, 'Personalhaus')],
  ['31-personal-mitte', { save: 'mid' }, (p) => go.building(p, 'Personalhaus')],
  ['32-personal-max', { save: 'rich' }, (p) => go.building(p, 'Personalhaus')],
  ['33-upgrades-neu', { save: 'fresh' }, (p) => go.top(p, / Coins$/)],
  ['34-upgrades-mitte', { save: 'mid' }, (p) => go.top(p, / Coins$/)],
  ['35-upgrades-max', { save: 'rich' }, (p) => go.top(p, / Coins$/)],
  ['40-prestige-gesperrt', { save: 'fresh' }, (p) => go.building(p, 'VIP Lounge')],
  ['41-prestige-bereit', { save: 'prestigeReady' }, (p) => go.building(p, 'VIP Lounge')],
  ['42-prestige-bestaetigen', { save: 'prestigeReady' }, async (p) => { await go.building(p, 'VIP Lounge'); const b = p.getByRole('button', { name: /Gedrückt halten: Prestige/ }); const r = await b.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await wait(650); }],
  ['50-shop-coins', { save: 'mid' }, (p) => go.top(p, 'Shop')],
  ['51-shop-ueber-diamanten-hud', { save: 'mid' }, (p) => go.top(p, / Diamanten$/)],
  ['52-shop-diamanten-tab', { save: 'mid' }, async (p) => { await go.top(p, 'Shop'); await p.getByRole('tab', { name: /Diamanten/ }).click(); await wait(600); }],
  ['53-shop-angebote-tab', { save: 'mid' }, async (p) => { await go.top(p, 'Shop'); await p.getByRole('tab', { name: /Angebote/ }).click(); await wait(600); }],
  ['54-shop-leer', { save: 'fresh' }, (p) => go.top(p, 'Shop')],
  ['60-einstellungen', { save: 'mid' }, (p) => go.menu(p, 'Einstellungen')],
  ['61-erfolge-neu', { save: 'fresh' }, (p) => go.top(p, 'Erfolge')],
  ['62-erfolge-mitte', { save: 'mid' }, (p) => go.top(p, 'Erfolge')],
  ['63-statistik-mitte', { save: 'mid' }, (p) => go.menu(p, 'Statistik')],
  ['64-statistik-gross', { save: 'rich' }, (p) => go.menu(p, 'Statistik')],
  ['70-boutique-neu', { save: 'fresh' }, (p) => go.building(p, 'Luxury Boutique')],
  ['71-tagesaufgabe-offen', { save: 'mid' }, (p) => go.building(p, 'Event Plaza')],
  ['72-tagesaufgabe-fertig', { save: 'dailyDone' }, (p) => go.building(p, 'Event Plaza')],
  ['73-community-bestenliste', { save: 'mid' }, async (p) => { await go.building(p, 'Event Plaza'); await click(p, 'Bestenliste ansehen'); await wait(1500); }],
  ['74-community-auswahl', { save: 'mid' }, async (p) => { await go.building(p, 'Event Plaza'); await click(p, 'Bestenliste ansehen'); await wait(800); await p.getByRole('combobox').click(); await wait(500); }],
  ['75-community-freunde', { save: 'mid' }, async (p) => { await go.building(p, 'Event Plaza'); await click(p, 'Bestenliste ansehen'); await wait(800); await p.getByRole('tab', { name: /Freunde/ }).click(); await wait(500); }],
];

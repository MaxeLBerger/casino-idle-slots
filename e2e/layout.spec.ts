// Layoutfehler bei 320 px: Dialogbreite, Einstellungskopf, Badges und Meldungen.
import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

test.use({ viewport: { width: 320, height: 640 } });

/** Spielstand mit mehreren sofort fälligen Erfolgen und erreichtem Prestige-Ziel. */
async function start(page: Page) {
  const state = {
    hasCompletedOnboarding: true,
    coins: 1000,
    totalEarnings: 120_000,
    lifetimeEarnings: 120_000,
    totalUpgrades: 1,
    lifetimeSpins: 200,
    totalSpins: 200,
    prestigeLevel: 1,
    prestigePoints: 3,
    unlockedAchievements: [],
  };
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('casino-idle-slots:v1', value);
  }, JSON.stringify({ version: 1, savedAt: Date.now(), state }));
  await page.goto('./');
}

const enter = (page: Page) => page.getByRole('button', { name: /Weiterspielen|Spiel starten/ }).click();
const toasts = (page: Page) => page.locator('[data-sonner-toast][data-visible="true"]:not([data-removed="true"])');

test('Erfolge erscheinen erst nach dem Titelbild, gebündelt und unter der Kopfleiste', async ({ page }) => {
  await start(page);
  await expect(page.getByRole('button', { name: /Weiterspielen|Spiel starten/ })).toBeVisible();
  await page.waitForTimeout(1500);
  // Kein toHaveCount(0): das würde warten, bis vorhandene Toasts abgelaufen sind.
  expect(await toasts(page).count()).toBe(0);

  await enter(page);
  await expect(toasts(page)).toHaveCount(1);
  await expect(toasts(page)).toContainText('Neuigkeiten');
  // Gepollt, weil die Einblend-Animation in headless-Browsern verzögert anläuft.
  const hud = (await page.locator('[data-hud]').boundingBox())!;
  await expect.poll(async () => (await toasts(page).boundingBox())?.y).toBeGreaterThanOrEqual(hud.y + hud.height);
});

test('Kopfleiste mit Maximalwerten und Kartenschilder passen in 320 px', async ({ page }) => {
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('casino-idle-slots:v1', value);
  }, JSON.stringify({
    version: 1,
    savedAt: Date.now(),
    state: { hasCompletedOnboarding: true, coins: 999_999_999, diamonds: 999_999_999, prestigePoints: 7, level: 999, workers: { cashier: 50 } },
  }));
  await page.goto('./');
  await enter(page);
  await expect(page.locator('button[aria-label="Classic Lounge"]')).toBeVisible();

  const hud = page.locator('[data-hud]');
  await expect(hud).toContainText('Mio.');
  expect(await hud.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);

  // Schilder, Sperrgründe und Hinweise der Karte berühren sich nicht (wie overlaps in tools/audit/shots.mjs).
  const overlaps = await page.evaluate(() => {
    const chips = [...document.querySelectorAll('.map-mark > *')].map((element) => ({
      name: element.textContent,
      box: element.getBoundingClientRect(),
    }));
    const hits: string[] = [];
    chips.forEach((a, i) =>
      chips.slice(i + 1).forEach((b) => {
        const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (x > 1 && y > 1) hits.push(`${a.name} / ${b.name}`);
      }),
    );
    return hits;
  });
  expect(overlaps).toEqual([]);
});

test('VIP Lounge, Einstellungskopf und Shop-Badges passen in 320 px', async ({ page }) => {
  await start(page);
  await enter(page);

  await page.locator('button[aria-label="VIP Lounge"]').click();
  // Die VIP Lounge ist ein eigener Screen: nichts läuft seitlich über, der Bestätigen-Knopf bleibt sichtbar.
  await expect(page.getByRole('heading', { level: 1, name: 'VIP Lounge' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const hold = (await page.getByRole('button', { name: /Gedrückt halten: Prestige/ }).boundingBox())!;
  expect(hold.x).toBeGreaterThanOrEqual(0);
  expect(hold.x + hold.width).toBeLessThanOrEqual(320);
  expect(hold.y + hold.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();

  await page.getByRole('button', { name: 'Mehr', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Einstellungen' }).click();
  const title = page.getByRole('heading', { level: 1, name: 'Einstellungen' });
  const box = (await title.boundingBox())!;
  const back = (await page.getByRole('button', { name: 'Zurück', exact: true }).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(back.x + back.width);
  expect(box.x + box.width).toBeLessThanOrEqual(320 - 16);
  expect(await title.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Shop', exact: true }).click();
  const clipped = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-slot="badge"]')]
        .filter((badge) => /Beliebt|Bestes Angebot/.test(badge.textContent ?? ''))
        .filter((badge) => {
          const card = badge.closest('[data-slot="game-card"]')!;
          const inner = badge.getBoundingClientRect();
          const outer = card.getBoundingClientRect();
          return (
            getComputedStyle(card).overflow === 'hidden' && (inner.top < outer.top || inner.right > outer.right)
          );
        })
        .map((badge) => badge.textContent),
    );
  await expect(page.getByText('Bestes Angebot')).toBeVisible();
  expect(await clipped()).toEqual([]);
});

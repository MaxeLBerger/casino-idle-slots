// Tastatur, Screenreader und reduzierte Bewegung.
import type { Page } from '@playwright/test';

import { enterBuilding, expect, test } from './fixtures';

async function enter(page: Page) {
  const state = {
    hasCompletedOnboarding: true,
    coins: 1000,
    lifetimeSpins: 200,
    totalSpins: 200,
    workers: { cashier: 2 },
    unlockedAchievements: [],
  };
  await page.addInitScript((value) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('casino-idle-slots:v1', value);
  }, JSON.stringify({ version: 1, savedAt: Date.now(), state }));
  await page.goto('./');
  await page.getByRole('button', { name: /Weiterspielen|Spiel starten/ }).click();
  await expect(page.locator('button[aria-label="Classic Lounge"]')).toBeVisible();
}

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

test('Fokus folgt dem Screen und bleibt nach dem Spin auf dem Drehknopf', async ({ page }) => {
  await enter(page);
  await expect(heading(page, 'Deine Stadt')).toBeFocused();

  // Haus wählen: der Fokus liegt auf dem Knopf der Infokarte, Escape führt zurück zum Haus.
  const lounge = page.locator('button[aria-label="Classic Lounge"]');
  await lounge.press('Enter');
  await expect(page.getByRole('button', { name: 'Spielen', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(lounge).toBeFocused();
  await lounge.press('Enter');
  await page.getByRole('button', { name: 'Spielen', exact: true }).press('Enter');
  await expect(page.locator('main h1')).toBeFocused();
  await expect(page).toHaveTitle(/ \| Casino Idle Slots$/);

  // Kein Gewinn, kein Diamant: der Fokus darf den Knopf nie verlassen.
  await page.evaluate(() => {
    const rolls = [0.99, 0.5, 0.01];
    let i = 0;
    Math.random = () => rolls[i++ % rolls.length]!;
  });
  const spin = page.getByRole('button', { name: /^Drehen/ });
  await spin.focus();
  await page.keyboard.press('Enter');
  await expect(spin).toHaveAttribute('aria-disabled', 'true');
  await expect(spin).toBeFocused();
  await expect(spin).toHaveAttribute('aria-disabled', 'false', { timeout: 15_000 });
  await expect(spin).toBeFocused();

  await page.getByRole('button', { name: 'Zurück', exact: true }).press('Enter');
  await expect(heading(page, 'Deine Stadt')).toBeFocused();
});

test('Gewinn-Overlay ist ein Dialog, den Escape schließt', async ({ page }) => {
  await enter(page);
  await enterBuilding(page, 'Classic Lounge');
  await page.evaluate(() => {
    Math.random = () => 0.0001;
  });
  const spin = page.getByRole('button', { name: /^Drehen/ });
  await spin.focus();
  await page.keyboard.press('Enter');
  const win = page.getByRole('dialog', { name: /(Jackpot|Gewinn).*Coins/i });
  await expect(win).toBeFocused({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await expect(win).toBeHidden();
  await expect(spin).toBeFocused();
});

test('Währungen, Balken und gesperrte Gebäude sagen, was sie sind', async ({ page }) => {
  await enter(page);
  await expect(page.getByRole('button', { name: /\d.* Coins$/ })).toBeVisible();

  await page.locator('button[aria-label^="Royal Palace"]').click();
  const sheet = page.getByRole('region', { name: 'Royal Palace' });
  await expect(sheet).toContainText('15 Prestige-Punkten');
  await expect(sheet.getByRole('button', { name: 'Spielen' })).toHaveCount(0);

  await page.getByRole('button', { name: /^Level \d/ }).click();
  await expect(page.getByRole('progressbar', { name: /Erfahrung/ })).toHaveAttribute('aria-valuenow', /\d/);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Mehr', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Einstellungen' }).click();
  await expect(page.getByRole('slider', { name: 'Auto-Spins am Stück' })).toBeVisible();
});

test('bei reduzierter Bewegung läuft keine Endlos-Animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const endless = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).length,
    );

  await page.goto('./');
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(page.getByRole('button', { name: 'Los geht’s' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('main')).toBeVisible();
  expect(await endless()).toBe(0);

  await page.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(page.locator('button[aria-label="Classic Lounge"]')).toBeVisible();
  expect(await endless()).toBe(0);
});

import type { Page } from '@playwright/test';

import { ACHIEVEMENTS } from '../src/lib/achievements';
import type { GameState } from '../src/types/game.types';
import { expect, test } from './fixtures';

const STORAGE_KEY = 'casino-idle-slots:v1';

/** Spielstand vor dem ersten Laden dieser Seite anlegen (nicht beim Neuladen, nicht in anderen Tabs). */
async function seedSave(page: Page, coins = 1000) {
  const state = {
    hasCompletedOnboarding: true,
    coins,
    unlockedAchievements: ACHIEVEMENTS.map((achievement) => achievement.id),
  };
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, value);
    },
    [STORAGE_KEY, JSON.stringify({ version: 1, savedAt: Date.now(), state })] as const,
  );
}

const savedState = (page: Page) =>
  page.evaluate(
    (key) => (JSON.parse(localStorage.getItem(key) ?? 'null') as { state: GameState } | null)?.state,
    STORAGE_KEY,
  );

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const tabNotice = (page: Page) => page.getByRole('dialog', { name: 'Spiel läuft in einem anderen Tab' });

async function openSettings(page: Page) {
  await button(page, 'Mehr').click();
  await page.getByRole('menuitem', { name: 'Einstellungen' }).click();
  await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible();
}

test('Export, Zurücksetzen und Import ergeben denselben Spielstand', async ({ page }) => {
  await seedSave(page, 4321);
  await page.goto('./');
  await button(page, 'Weiterspielen').click();
  await openSettings(page);

  const before = await savedState(page);
  await button(page, 'Als Code anzeigen').click();
  const code = await page.getByLabel('Dein Spielstand-Code').inputValue();
  expect(code).toMatch(/^CIS1:/);

  // Auch mit dem langen Code steht bei 320 px nichts seitlich über.
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('.overflow-y-auto')]
      .map((element) => element.scrollWidth - element.clientWidth)
      .filter((pixels) => pixels > 0),
  );
  expect(overflow).toEqual([]);

  await button(page, 'Fortschritt zurücksetzen').click();
  // Bestätigt wird im Spiel-Dialog, nicht mehr per window.confirm.
  await page.getByRole('dialog', { name: 'Fortschritt zurücksetzen?' }).getByRole('button', { name: 'Zurücksetzen' }).click();
  await expect.poll(async () => (await savedState(page))?.coins).not.toBe(4321);

  await page.getByLabel('Spielstand laden').fill(code);
  await button(page, 'Code laden').click();
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('dialog', { name: 'Spielstand laden?' }).getByRole('button', { name: 'Ersetzen' }).click(),
  ]);

  await expect(button(page, 'Weiterspielen')).toBeVisible();
  const after = await savedState(page);
  expect(after?.coins).toBe(4321);
  expect(after?.unlockedAchievements).toEqual(before?.unlockedAchievements);
  expect(after?.hasCompletedOnboarding).toBe(true);
  // Der ersetzte Stand (nach dem Zurücksetzen) liegt als Sicherung bereit.
  const backup = await page.evaluate((key) => localStorage.getItem(`${key}:before-import`), STORAGE_KEY);
  expect((JSON.parse(backup ?? 'null') as { state: GameState }).state.coins).not.toBe(4321);
});

test('zweiter Tab speichert nicht, Kauf im ersten bleibt; Übernahme und geschlossener Tab', async ({ page, context }) => {
  await seedSave(page);
  await page.addLocatorHandler(button(page, 'Einsammeln'), (collect) => collect.click());
  await page.goto('./');
  await button(page, 'Weiterspielen').click();
  await expect(tabNotice(page)).toHaveCount(0);

  const second = await context.newPage();
  await second.goto('./');
  await expect(tabNotice(second)).toBeVisible();

  // Kauf in Tab A, Neuladen von A, während B offen ist.
  await button(page, 'Worker HQ').click();
  await button(page, /^Einstellen: 50$/).click();
  await expect(page.getByText('Stufe 1', { exact: true })).toBeVisible();
  await page.reload();
  await expect(tabNotice(page)).toHaveCount(0);
  await expect.poll(async () => (await savedState(page))?.workers).toEqual({ cashier: 1 });
  await expect(tabNotice(second)).toBeVisible();

  // B übernimmt: A sichert und pausiert, B lädt neu und hat den Kauf.
  await Promise.all([second.waitForEvent('load'), button(second, 'Hier weiterspielen').click()]);
  await expect(tabNotice(page)).toBeVisible();
  await expect(tabNotice(second)).toHaveCount(0);
  await button(second, 'Weiterspielen').click();
  await button(second, 'Worker HQ').click();
  await expect(second.getByText('Stufe 1', { exact: true })).toBeVisible();

  // B wird geschlossen: A kann sofort wieder übernehmen.
  await second.close();
  await Promise.all([page.waitForEvent('load'), button(page, 'Hier weiterspielen').click()]);
  await expect(tabNotice(page)).toHaveCount(0);
  expect((await savedState(page))?.workers).toEqual({ cashier: 1 });
});

import type { Page } from '@playwright/test';

import { ACHIEVEMENTS } from '../src/lib/achievements';
import type { GameState } from '../src/types/game.types';
import { enterBuilding, expect, test } from './fixtures';

const STORAGE_KEY = 'casino-idle-slots:v1';

/**
 * Legt vor dem ersten Laden einen Spielstand an, beim Neuladen nicht noch einmal.
 * Alle Erfolge gelten als erreicht, damit keine Belohnung die Coins verändert.
 */
async function seedSave(page: Page) {
  const state = {
    hasCompletedOnboarding: true,
    coins: 1000,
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

/** Alle Bilder im Dokument müssen geladen und darstellbar sein (auch die mit loading="lazy"). */
async function expectImagesLoaded(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.images]
          .map((img) => {
            img.loading = 'eager';
            return img.complete && img.naturalWidth > 0 ? null : img.getAttribute('src');
          })
          .filter((src) => src !== null),
      ),
    )
    .toEqual([]);
}

/** Weder die Seite noch ein Scroll-Bereich darf seitlich überstehen. */
async function expectNoHorizontalOverflow(page: Page, screen: string) {
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('.overflow-y-auto')]
      .map((element) => element.scrollWidth - element.clientWidth)
      .filter((pixels) => pixels > 0),
  );
  expect(overflow, `horizontaler Überlauf auf: ${screen}`).toEqual([]);
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });

test('neuer Spieler kommt vom Titelbild auf die Stadtkarte', async ({ page }) => {
  await page.goto('./');
  await button(page, 'Spiel starten').click();
  await button(page, 'Überspringen ›').click();
  await expect(button(page, 'Classic Lounge')).toBeVisible();
  await expectImagesLoaded(page);
});

test('Spin wird gutgeschrieben, Personal bleibt nach dem Neuladen', async ({ page }) => {
  await seedSave(page);
  // Nach dem Neuladen kann je nach Dauer ein Offline-Ertrag gemeldet werden.
  await page.addLocatorHandler(button(page, 'Einsammeln'), (collect) => collect.click());

  await page.goto('./');
  await button(page, 'Weiterspielen').click();
  await enterBuilding(page, 'Classic Lounge');
  await expectImagesLoaded(page);

  // Fester Zufall: dreimal Kirsche, kein Jackpot, kein Diamant. Einsatz 10, Gewinn 43.
  await page.evaluate(() => {
    Math.random = () => 0.2;
  });
  await button(page, /^Drehen/).click();
  await expect(page.getByText('Gewinn: +43')).toBeVisible();
  await expect.poll(async () => (await savedState(page))?.coins).toBe(1000 - 10 + 43);

  await button(page, 'Zurück').click();
  await enterBuilding(page, 'Personalhaus');
  await button(page, /^Einstellen: 50,/).click();
  await expect(page.getByText(/^Stufe 1, /)).toBeVisible();
  await expectImagesLoaded(page);

  await page.reload();
  await expect(page.getByText(/, 1 \/ Sek\./)).toBeVisible();
  const state = await savedState(page);
  expect(state?.workers).toEqual({ cashier: 1 });
  // 983 nach dem Einstellen, danach kommt nur noch Idle-Einkommen dazu.
  expect(state?.coins).toBeGreaterThanOrEqual(983);
  expect(state?.lifetimeSpins).toBe(1);
  await button(page, 'Weiterspielen').click();
  await enterBuilding(page, 'Personalhaus');
  await expect(page.getByText(/^Stufe 1, /)).toBeVisible();
});

test('bei 320 px Breite steht nichts seitlich über', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await seedSave(page);
  await page.goto('./');
  await expect(button(page, 'Weiterspielen')).toBeVisible();
  await expectNoHorizontalOverflow(page, 'Titelbild');

  await button(page, 'Weiterspielen').click();
  await expect(button(page, 'Classic Lounge')).toBeVisible();
  await expectNoHorizontalOverflow(page, 'Stadtkarte');

  await enterBuilding(page, 'Classic Lounge');
  await expect(button(page, /^Drehen/)).toBeVisible();
  await expectNoHorizontalOverflow(page, 'Spielautomat');

  await button(page, 'Zurück').click();
  await enterBuilding(page, 'Personalhaus');
  await expect(button(page, /^Einstellen: 50,/)).toBeVisible();
  await expectNoHorizontalOverflow(page, 'Personal');

  for (const name of ['Ausbau', 'Erfolge', 'Shop']) {
    await page.getByRole('navigation').getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expectNoHorizontalOverflow(page, name);
  }
  for (const name of ['Statistik', 'Einstellungen']) {
    await button(page, 'Mehr').click();
    await page.getByRole('menuitem', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await expectNoHorizontalOverflow(page, name);
  }
  await expectImagesLoaded(page);
});

test('Nebenscreens werden unter dem Basispfad nachgeladen', async ({ page }) => {
  await seedSave(page);
  await page.goto('./');
  await button(page, 'Weiterspielen').click();

  const loaded = async (title: string) => {
    await expect(page.getByRole('heading', { name: title }).first()).toBeVisible();
    await expectImagesLoaded(page);
  };
  await button(page, 'Shop').click();
  await loaded('Shop');
  await button(page, 'Erfolge').click();
  await loaded('Erfolge');
  for (const name of ['Einstellungen', 'Statistik']) {
    await button(page, 'Mehr').click();
    await page.getByRole('menuitem', { name }).click();
    await loaded(name);
  }

  await page.reload();
  await button(page, 'Weiterspielen').click();
  await enterBuilding(page, 'Luxury Boutique');
  await loaded('Boutique');
  await button(page, 'Zurück').click();
  await enterBuilding(page, 'Event Plaza');
  await button(page, 'Bestenliste ansehen').click();
  await loaded('Community');
});

test('fehlt ein Chunk, bleibt das Spiel samt Spielstand stehen', async ({ page, problems }) => {
  await seedSave(page);
  // Wie nach einem neuen Deploy oder offline: der Chunk des Shops kommt nicht an.
  await page.route('**/assets/MainShopScreen-*.js', (route) => route.abort());
  await page.goto('./');
  await button(page, 'Weiterspielen').click();
  await button(page, 'Shop').click();

  await expect(page.getByRole('alert')).toContainText('Dieser Bereich konnte nicht geladen werden');
  await button(page, 'Zurück').click();
  await expect(button(page, 'Classic Lounge')).toBeVisible();

  await button(page, 'Shop').click();
  await page.unroute('**/assets/MainShopScreen-*.js');
  await button(page, 'Neu laden').click();
  await button(page, 'Weiterspielen').click();
  await button(page, 'Shop').click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /Diamanten/ })).toBeVisible();
  expect((await savedState(page))?.coins).toBe(1000);

  // Erwartet sind nur die Meldungen zum abgebrochenen Chunk.
  expect(problems.filter((problem) => problem.startsWith('pageerror'))).toEqual([]);
  problems.length = 0;
});

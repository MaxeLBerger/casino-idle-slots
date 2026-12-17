import { describe, expect, it } from 'vitest';

import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { MAP_BUILDINGS } from '@/constants/map.constants';
import { getBuildingBadge, getBuildingLock, hasAffordableWorker } from '@/lib/map-status';
import type { GameState } from '@/types/game.types';

const state = (patch: Partial<GameState>): GameState => ({ ...DEFAULT_GAME_STATE, ...patch });
const building = (id: string) => MAP_BUILDINGS.find((b) => b.id === id)!;

describe('getBuildingLock', () => {
  it('nennt die Prestige-Schwelle kurz und erklärt sie beim Antippen', () => {
    const lock = getBuildingLock(building('casino_royal'), state({ prestigePoints: 7 }));
    expect(lock?.short).toBe('ab 15 Prestige');
    expect(lock?.description).toContain('du hast 7');
  });

  it('gibt offene Gebäude frei', () => {
    expect(getBuildingLock(building('casino_classic'), state({}))).toBeNull();
    expect(getBuildingLock(building('casino_royal'), state({ prestigePoints: 15 }))).toBeNull();
  });
});

describe('getBuildingBadge', () => {
  it('meldet "Ausbau möglich", sobald die erste Kraft bezahlbar ist', () => {
    expect(hasAffordableWorker(state({ coins: 0 }))).toBe(false);
    expect(hasAffordableWorker(state({ coins: 1_000_000 }))).toBe(true);
    expect(getBuildingBadge('facility_worker_hq', state({ coins: 1_000_000 }))?.text).toBe('Ausbau möglich');
  });

  it('meldet "Prestige bereit" an der VIP Lounge und lässt es einmal pulsieren', () => {
    const badge = getBuildingBadge('facility_vip', state({ totalEarnings: 10_000 }));
    expect(badge).toEqual({ text: 'Prestige bereit', tone: 'gold', pulse: true });
    expect(getBuildingBadge('facility_vip', state({ totalEarnings: 9_999 }))).toBeNull();
  });
});

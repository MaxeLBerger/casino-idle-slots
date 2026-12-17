import { describe, expect, it } from 'vitest';

import { SLOT_MACHINE_CONFIGS } from '@/constants/slot.constants';
import { describeWin, formatMultiplier, symbolName } from './win-text';

const classic = SLOT_MACHINE_CONFIGS[0];

describe('Gewinnzeile', () => {
  it('nennt eine volle Linie mit dem Faktor aus dem Gewinnplan', () => {
    // 25 x 6,5 = 162,5, ausgezahlt 163: die Zeile zeigt den Planwert, nicht 6,52.
    expect(describeWin(classic, 'bell', 3, 6.52)).toBe('3 Glocken · 6,5× Einsatz');
  });

  it('nennt ein Paar mit dem Trostfaktor', () => {
    expect(describeWin(classic, 'cherry', 2, 0.2)).toBe('2 Kirschen · 0,2× Einsatz');
  });

  it('nennt Jackpots beim Namen', () => {
    expect(describeWin(classic, 'wild', 3, 180)).toBe('Jackpot · 180× Einsatz');
    expect(describeWin(classic, 'ultra', 3, 420)).toBe('Ultra-Jackpot · 420× Einsatz');
  });

  it('fällt ohne Symbol auf den gezahlten Faktor zurück', () => {
    expect(describeWin(classic, null, 0, 1.5)).toBe('1,5× Einsatz');
  });

  it('kennt für jedes Symbol jedes Automaten einen deutschen Namen', () => {
    for (const machine of SLOT_MACHINE_CONFIGS) {
      for (const symbol of machine.symbols) expect(symbolName(symbol), symbol).not.toBe(symbol);
    }
    expect(formatMultiplier(19)).toBe('19×');
  });
});

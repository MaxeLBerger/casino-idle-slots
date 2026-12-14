/** Tageswechsel, Login-Serie und Auswahl der Tagesaufgabe in lokaler Zeit. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateDailyChallenge } from '@/lib/achievements';
import {
  getDailyChallenge,
  getTodayKey,
  rolloverDailyChallenge,
  updateLoginStreak,
} from '@/lib/progression';
import { makeState } from '@/test/helpers';

/** Zeitzone und Uhr festlegen; `utc` ist ein ISO-Zeitpunkt. */
function at(timeZone: string, utc: string) {
  vi.stubEnv('TZ', timeZone);
  vi.setSystemTime(new Date(utc));
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('Auswahl der Tagesaufgabe über 2027', () => {
  const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
  const titles = () => days.map(day => generateDailyChallenge(day).title);

  it('bringt jede Aufgabe an mindestens 10 % der Tage', () => {
    const counts = new Map<string, number>();
    for (const title of titles()) counts.set(title, (counts.get(title) ?? 0) + 1);
    expect(counts.size).toBe(7);
    expect(Math.min(...counts.values())).toBeGreaterThanOrEqual(37);
  });

  it('bringt jede Aufgabe innerhalb von 14 Tagen', () => {
    const all = titles();
    for (let start = 0; start + 14 <= all.length; start++) {
      expect(new Set(all.slice(start, start + 14)).size).toBe(7);
    }
  });

  it('wiederholt nie die Aufgabe des Vortags', () => {
    const all = titles();
    expect(all.filter((title, i) => title === all[i - 1])).toEqual([]);
  });

  it('wirft auch bei einem unlesbaren Datum eine Aufgabe aus', () => {
    expect(generateDailyChallenge('kaputt').title).toBeTruthy();
  });
});

describe('Lokales Datum', () => {
  it.each([
    ['Europe/Berlin', '2026-12-13T23:30:00Z', '2026-12-14'],
    ['America/New_York', '2026-12-14T02:00:00Z', '2026-12-13'],
  ])('nimmt in %s den Kalendertag des Spielers', (zone, utc, expected) => {
    at(zone, utc);
    expect(getTodayKey()).toBe(expected);
  });
});

describe('Umstieg: laufende Tagesaufgabe eines alten Stands', () => {
  /** Alter Stand: Schlüssel in UTC, noch ohne Regel-Kennung. */
  const legacy = (date: string) =>
    makeState({ dailyChallengeDate: date, dailyChallengeProgress: 4, dailyChallengeBaseline: { spins: 9, wins: 3, earnings: 0 } });

  it('behält Aufgabe und Fortschritt am selben Tag', () => {
    at('Europe/Berlin', '2026-12-14T12:00:00Z');
    const state = legacy('2026-12-14');
    expect(rolloverDailyChallenge(state)).toBe(state);
    // Alte Auswahlregel: der 14.12.2026 war "10 Gewinne".
    expect(getDailyChallenge(state)).toMatchObject({ title: 'Glückstag', target: 10 });
  });

  it.each([
    ['Europe/Berlin', '2026-12-13T23:30:00Z', '2026-12-13'],
    ['America/New_York', '2026-12-14T02:00:00Z', '2026-12-14'],
  ])('behält in %s den noch laufenden UTC-Tag', (zone, utc, stored) => {
    at(zone, utc);
    const state = legacy(stored);
    expect(rolloverDailyChallenge(state)).toBe(state);
  });

  it('wechselt danach auf die neue Regel', () => {
    at('Europe/Berlin', '2026-12-15T12:00:00Z');
    const next = rolloverDailyChallenge(legacy('2026-12-14'));
    expect(next).toMatchObject({ dailyChallengeDate: '2026-12-15', dailyChallengeRule: 2, dailyChallengeProgress: 0 });
    expect(getDailyChallenge(next).title).toBe(generateDailyChallenge('2026-12-15').title);
  });

  it('vergleicht bei neuen Ständen nur das lokale Datum', () => {
    at('Europe/Berlin', '2026-12-13T23:30:00Z');
    const next = rolloverDailyChallenge({ ...legacy('2026-12-13'), dailyChallengeRule: 2 });
    expect(next.dailyChallengeDate).toBe('2026-12-14');
  });
});

describe('Umstieg: Login-Serie', () => {
  const login = (last: string, streak = 3) => updateLoginStreak(makeState({ lastLoginDate: last, loginStreak: streak }));

  it.each([
    // [Zone, jetzt, gespeichertes UTC-Datum, erwartete Serie]
    ['Europe/Berlin', '2026-12-14T12:00:00Z', '2026-12-13', 4],
    ['Europe/Berlin', '2026-12-14T12:00:00Z', '2026-12-14', 3],
    // 00:30 Ortszeit: gestern lokal
    ['Europe/Berlin', '2026-12-13T23:30:00Z', '2026-12-13', 4],
    // Gestern kurz nach Mitternacht gespielt: in UTC noch vorgestern
    ['Europe/Berlin', '2026-12-13T23:30:00Z', '2026-12-12', 4],
    // Abends westlich von Greenwich: der gespeicherte UTC-Tag liegt schon "morgen"
    ['America/New_York', '2026-12-15T02:00:00Z', '2026-12-15', 3],
    ['America/New_York', '2026-12-14T15:00:00Z', '2026-12-13', 4],
    ['Europe/Berlin', '2026-12-14T12:00:00Z', '2026-12-11', 1],
    ['America/New_York', '2026-12-14T15:00:00Z', '2026-12-11', 1],
  ])('%s um %s nach %s ergibt Serie %i', (zone, utc, last, expected) => {
    at(zone, utc);
    const next = login(last);
    expect(next.loginStreak).toBe(expected);
    expect(next).toMatchObject({ lastLoginDate: getTodayKey(), loginDateIsLocal: true });
  });

  it('zählt nach dem Umstieg am Folgetag weiter', () => {
    at('America/New_York', '2026-12-15T02:00:00Z');
    const evening = login('2026-12-15');
    vi.setSystemTime(new Date('2026-12-15T15:00:00Z'));
    expect(updateLoginStreak(evening).loginStreak).toBe(4);
  });

  it('gewährt die UTC-Nachsicht nur einmal', () => {
    at('Europe/Berlin', '2026-12-13T23:30:00Z');
    const state = makeState({ lastLoginDate: '2026-12-12', loginStreak: 3, loginDateIsLocal: true });
    expect(updateLoginStreak(state).loginStreak).toBe(1);
  });
});

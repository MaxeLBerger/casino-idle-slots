import { ScenePage } from '@/components/game/ScenePage';
import { Progress } from '@/components/ui/progress';
import { useGame } from '@/contexts/GameContext';
import { getLevelProgress } from '@/lib/progression';
import { formatDecimal, formatHudNumber } from '@/lib/utils';

/** Gewinnquote in Prozent, ohne Spins ein Strich statt einer erfundenen Null. */
const winRate = (wins: number, spins: number) => (spins > 0 ? `${formatDecimal((wins / spins) * 100, 1)} %` : '-');

/** Das Büro: Level, Bilanz dieses Laufs neben der Gesamtbilanz, darunter Serien und Rekorde. */
export function Statistics() {
  const { gameState: state } = useGame();
  const { xpIntoLevel, xpForNext } = getLevelProgress(state.experience, state.level);
  const lifetime = {
    spins: state.lifetimeSpins ?? 0,
    wins: state.lifetimeWins ?? 0,
    earnings: state.lifetimeEarnings ?? 0,
    best: state.lifetimeBiggestWin ?? 0,
  };

  const rows = [
    ['Spins', formatHudNumber(state.totalSpins), formatHudNumber(lifetime.spins)],
    ['Gewinne', formatHudNumber(state.totalWins), formatHudNumber(lifetime.wins)],
    ['Gewinnquote', winRate(state.totalWins, state.totalSpins), winRate(lifetime.wins, lifetime.spins)],
    ['Einnahmen', formatHudNumber(state.totalEarnings), formatHudNumber(lifetime.earnings)],
    ['Größter Gewinn', formatHudNumber(state.biggestWin), formatHudNumber(lifetime.best)],
  ] as const;

  const records = [
    [state.maxWinStreak, 'Gewinne in Folge, Rekord'],
    [state.winStreak, 'Gewinne in Folge, gerade'],
    [state.loginStreak, state.loginStreak === 1 ? 'Tag in Folge gespielt' : 'Tage in Folge gespielt'],
    [state.prestigePoints, 'Prestigepunkte'],
    [state.prestigeLevel, 'Mal neu gestartet'],
    [state.totalUpgrades, 'Ausbaustufen in diesem Lauf'],
  ] as const;

  return (
    <ScenePage scene="stats" title="Statistik" note="Deine Casino-Bilanz">
      <section className="panel p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-3xl leading-none">Level {state.level}</h2>
          <p className="text-sm text-muted-foreground">
            Noch {(xpForNext - xpIntoLevel).toLocaleString('de-DE')} XP bis Level {state.level + 1}
          </p>
        </div>
        <Progress value={(xpIntoLevel / xpForNext) * 100} aria-label="Erfahrung bis zum nächsten Level" className="mt-3 h-3" />
      </section>

      <section>
        <h2 className="section-title">Bilanz</h2>
        <div className="panel">
          <table className="stats-table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Wert</span>
                </th>
                <th scope="col">Dieser Lauf</th>
                <th scope="col">Insgesamt</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, run, all]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{run}</td>
                  <td>{all}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="section-title">Serien und Rekorde</h2>
        <ul className="records">
          {records.map(([value, label]) => (
            <li key={label} className="record">
              <strong>{formatHudNumber(value ?? 0)}</strong>
              {label}
            </li>
          ))}
        </ul>
      </section>
    </ScenePage>
  );
}

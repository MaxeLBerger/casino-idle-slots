import { CATEGORY_ICON_ASSETS } from '@/constants/ui.constants'

export interface Achievement {
  id: string
  title: string
  description: string
  icon: string
  requirement: number
  rewardCoins: number
  rewardPrestige?: number
  category: 'spins' | 'wins' | 'earnings' | 'upgrades' | 'prestige' | 'special'
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-spin',
    title: 'Erster Spin',
    description: 'Dreh zum ersten Mal am Automaten',
    icon: CATEGORY_ICON_ASSETS.spins,
    requirement: 1,
    rewardCoins: 50,
    category: 'spins'
  },
  {
    id: 'spin-master',
    title: 'Spin-Meister',
    description: 'Schaffe 50 Spins',
    icon: CATEGORY_ICON_ASSETS.spins,
    requirement: 50,
    rewardCoins: 500,
    category: 'spins'
  },
  {
    id: 'spin-legend',
    title: 'Spin-Legende',
    description: 'Schaffe 500 Spins',
    icon: CATEGORY_ICON_ASSETS.spins,
    requirement: 500,
    rewardCoins: 5000,
    rewardPrestige: 1,
    category: 'spins'
  },
  {
    id: 'first-win',
    title: 'Erster Gewinn',
    description: 'Lande deinen ersten Gewinn',
    icon: CATEGORY_ICON_ASSETS.wins,
    requirement: 1,
    rewardCoins: 100,
    category: 'wins'
  },
  {
    id: 'big-winner',
    title: 'Großer Gewinner',
    description: 'Gewinne 1.000 Coins mit einem einzigen Spin',
    icon: CATEGORY_ICON_ASSETS.coins,
    requirement: 1000,
    rewardCoins: 500,
    category: 'wins'
  },
  {
    id: 'mega-winner',
    title: 'Mega-Gewinner',
    description: 'Gewinne 5.000 Coins mit einem einzigen Spin',
    icon: CATEGORY_ICON_ASSETS.diamonds,
    requirement: 5000,
    rewardCoins: 2500,
    rewardPrestige: 1,
    category: 'wins'
  },
  {
    id: 'jackpot-hunter',
    title: 'Jackpot-Jäger',
    description: 'Knacke einen Jackpot mit passenden Sondersymbolen',
    icon: CATEGORY_ICON_ASSETS.biggestWin,
    requirement: 1,
    rewardCoins: 5000,
    rewardPrestige: 2,
    category: 'wins'
  },
  {
    id: 'jackpot-legend',
    title: 'Jackpot-Legende',
    description: 'Gewinne 10.000 Coins mit einem einzigen Spin',
    icon: CATEGORY_ICON_ASSETS.biggestWin,
    requirement: 10000,
    rewardCoins: 10000,
    rewardPrestige: 3,
    category: 'wins'
  },
  {
    id: 'ultra-jackpot-master',
    title: 'Ultra-Jackpot-Meister',
    description: 'Gewinne 25.000 Coins mit einem einzigen Spin',
    icon: CATEGORY_ICON_ASSETS.biggestWin,
    requirement: 25000,
    rewardCoins: 25000,
    rewardPrestige: 5,
    category: 'wins'
  },
  {
    id: 'cosmic-fortune',
    title: 'Kosmisches Glück',
    description: 'Gewinne 50.000 Coins mit einem einzigen Spin',
    icon: CATEGORY_ICON_ASSETS.biggestWin,
    requirement: 50000,
    rewardCoins: 50000,
    rewardPrestige: 10,
    category: 'wins'
  },
  {
    id: 'millionaire',
    title: 'Millionär',
    description: 'Verdiene insgesamt 1.000.000 Coins',
    icon: CATEGORY_ICON_ASSETS.totalEarnings,
    requirement: 1000000,
    rewardCoins: 10000,
    rewardPrestige: 2,
    category: 'earnings'
  },
  {
    id: 'upgrade-beginner',
    title: 'Upgrade-Neuling',
    description: 'Kauf dein erstes Upgrade',
    icon: CATEGORY_ICON_ASSETS.upgrades,
    requirement: 1,
    rewardCoins: 100,
    category: 'upgrades'
  },
  {
    id: 'upgrade-expert',
    title: 'Upgrade-Experte',
    description: 'Bring ein beliebiges Upgrade auf Stufe 10',
    icon: CATEGORY_ICON_ASSETS.upgrades,
    requirement: 10,
    rewardCoins: 1000,
    category: 'upgrades'
  },
  {
    id: 'prestige-first',
    title: 'Prestige-Meister',
    description: 'Mach dein erstes Prestige',
    icon: CATEGORY_ICON_ASSETS.prestige,
    requirement: 1,
    rewardCoins: 1000,
    category: 'prestige'
  },
  {
    id: 'prestige-veteran',
    title: 'Prestige-Veteran',
    description: 'Erreiche 10 Prestigepunkte',
    icon: CATEGORY_ICON_ASSETS.prestige,
    requirement: 10,
    rewardCoins: 5000,
    rewardPrestige: 2,
    category: 'prestige'
  },
  {
    id: 'prestige-champion',
    title: 'Prestige-Champion',
    description: 'Erreiche 20 Prestigepunkte',
    icon: CATEGORY_ICON_ASSETS.prestige,
    requirement: 20,
    rewardCoins: 10000,
    rewardPrestige: 3,
    category: 'prestige'
  },
  {
    id: 'prestige-legend',
    title: 'Prestige-Legende',
    description: 'Erreiche 50 Prestigepunkte',
    icon: CATEGORY_ICON_ASSETS.prestige,
    requirement: 50,
    rewardCoins: 50000,
    rewardPrestige: 10,
    category: 'prestige'
  },
  {
    id: 'prestige-god',
    title: 'Prestige-Gott',
    description: 'Erreiche 100 Prestigepunkte',
    icon: CATEGORY_ICON_ASSETS.prestigePoints,
    requirement: 100,
    rewardCoins: 100000,
    rewardPrestige: 25,
    category: 'prestige'
  },
  {
    id: 'lucky-streak',
    title: 'Glückssträhne',
    description: 'Gewinne 5-mal in Folge',
    icon: CATEGORY_ICON_ASSETS.special,
    requirement: 5,
    rewardCoins: 1000,
    category: 'special'
  },
  {
    id: 'dedicated-player',
    title: 'Treuer Spieler',
    description: 'Spiele 7 Tage in Folge',
    icon: CATEGORY_ICON_ASSETS.special,
    requirement: 7,
    rewardCoins: 2000,
    rewardPrestige: 1,
    category: 'special'
  }
]

export interface DailyChallenge {
  id: string
  title: string
  description: string
  icon: string
  type: 'spins' | 'wins' | 'earnings' | 'bigWin'
  target: number
  reward: number
  rewardPrestige?: number
}

/**
 * Auswahlregel der Tagesaufgabe. Stände mit Regel 1 haben ihre laufende Aufgabe
 * noch nach der alten Zeichensumme bekommen und behalten sie bis zum Tageswechsel.
 */
export const DAILY_CHALLENGE_RULE = 2

/** Kleiner deterministischer Ganzzahl-Hash. */
function hash(value: number): number {
  let h = Math.imul(value ^ (value >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return (h ^ (h >>> 16)) >>> 0
}

function swap(order: number[], i: number, j: number): void {
  const a = order[i]
  const b = order[j]
  if (a === undefined || b === undefined) return
  order[i] = b
  order[j] = a
}

/** Gemischte Reihenfolge von 0 bis count-1 für einen Block von `count` Tagen. */
function shuffledOrder(block: number, count: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = hash(block * count + i) % (i + 1)
    swap(order, i, j)
  }
  return order
}

/**
 * Jede Aufgabe kommt je Block einmal dran, in wechselnder Reihenfolge. An der
 * Blockgrenze wird getauscht, damit nie dieselbe Aufgabe zweimal hintereinander kommt.
 */
function pickIndex(date: string, count: number): number {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000) || 0
  const block = Math.floor(day / count)
  const order = shuffledOrder(block, count)
  if (order[0] === shuffledOrder(block - 1, count)[count - 1]) {
    swap(order, 0, 1)
  }
  return order[day - block * count] ?? 0
}

function legacyPickIndex(date: string, count: number): number {
  const seed = date.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return Math.floor((seed * 9301 + 49297) % 233280 / 233280 * count)
}

export function generateDailyChallenge(date: string, rule = DAILY_CHALLENGE_RULE): DailyChallenge {
  const challenges: [Omit<DailyChallenge, 'id'>, ...Omit<DailyChallenge, 'id'>[]] = [
    {
      title: 'Dreh-Rausch',
      description: 'Schaffe 20 Spins',
      icon: CATEGORY_ICON_ASSETS.spins,
      type: 'spins',
      target: 20,
      reward: 500
    },
    {
      title: 'Gewinnserie',
      description: 'Gewinne 5-mal',
      icon: CATEGORY_ICON_ASSETS.wins,
      type: 'wins',
      target: 5,
      reward: 800
    },
    {
      title: 'Coin-Sammler',
      description: 'Verdiene 5.000 Coins',
      icon: CATEGORY_ICON_ASSETS.coins,
      type: 'earnings',
      target: 5000,
      reward: 1000
    },
    {
      title: 'Großgewinn-Jagd',
      description: 'Gewinne 1.000 Coins mit einem einzigen Spin',
      icon: CATEGORY_ICON_ASSETS.biggestWin,
      type: 'bigWin',
      target: 1000,
      reward: 1500,
      rewardPrestige: 1
    },
    {
      title: 'Spin-Meister',
      description: 'Schaffe 50 Spins',
      icon: CATEGORY_ICON_ASSETS.spins,
      type: 'spins',
      target: 50,
      reward: 2000,
      rewardPrestige: 1
    },
    {
      title: 'Glückstag',
      description: 'Gewinne 10-mal',
      icon: CATEGORY_ICON_ASSETS.special,
      type: 'wins',
      target: 10,
      reward: 1500
    },
    {
      title: 'Glücksritter',
      description: 'Verdiene 10.000 Coins',
      icon: CATEGORY_ICON_ASSETS.totalEarnings,
      type: 'earnings',
      target: 10000,
      reward: 2500,
      rewardPrestige: 1
    }
  ]
  
  const pick = rule < DAILY_CHALLENGE_RULE ? legacyPickIndex : pickIndex
  const selectedChallenge = challenges[pick(date, challenges.length)] ?? challenges[0]
  
  return {
    id: `daily-${date}`,
    ...selectedChallenge
  }
}

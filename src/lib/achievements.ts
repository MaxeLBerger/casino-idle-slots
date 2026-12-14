import { CATEGORY_ICON_ASSETS } from '@/constants/ui.constants'
import { isSoundEnabled } from '@/lib/sounds'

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

export function generateDailyChallenge(date: string): DailyChallenge {
  const seed = date.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const random = (seed * 9301 + 49297) % 233280 / 233280
  
  const challenges: Omit<DailyChallenge, 'id'>[] = [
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
  
  const selectedChallenge = challenges[Math.floor(random * challenges.length)]
  
  return {
    id: `daily-${date}`,
    ...selectedChallenge
  }
}

let achievementAudioContext: AudioContext | null = null

const getAudioContext = () => {
  if (typeof window === 'undefined') return null
  if (!isSoundEnabled()) return null

  if (!achievementAudioContext) {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
      if (AudioContextClass) {
        achievementAudioContext = new AudioContextClass()
      }
    } catch (error) {
      console.warn('Failed to create AudioContext:', error)
      return null
    }
  }
  
  return achievementAudioContext
}

export function playAchievementSound() {
  const ctx = getAudioContext()
  if (!ctx) return
  
  const notes = [659.25, 783.99, 1046.50, 1318.51]
  
  notes.forEach((freq, index) => {
    const oscillator = ctx.createOscillator()
    const gainNode = ctx.createGain()
    
    oscillator.connect(gainNode)
    gainNode.connect(ctx.destination)
    
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.1)
    
    gainNode.gain.setValueAtTime(0.15, ctx.currentTime + index * 0.1)
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + index * 0.1 + 0.3)
    
    oscillator.start(ctx.currentTime + index * 0.1)
    oscillator.stop(ctx.currentTime + index * 0.1 + 0.3)
  })
}

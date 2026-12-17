import { useEffect, useCallback, useState } from 'react'
import { AnimatePresence, domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { AuthProvider } from './contexts/AuthContext'
import { GameProvider, useGame } from './contexts/GameContext'
import { NavigationProvider, useNavigation } from './contexts/NavigationContext'
import { MainLayout } from './components/layout/MainLayout'
import { ScreenRouter } from './components/layout/ScreenRouter'
import { lazyScreen } from './components/layout/lazyScreen'
import { TabConflictDialog } from './components/layout/TabConflictDialog'
import { StartScreen } from './features/start/StartScreen'
import { Card } from './components/ui/card'
import { Button } from './components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './components/ui/dialog'
import { Sparkle } from '@phosphor-icons/react'
import { m } from 'framer-motion'
import { formatNumber } from './lib/utils'
import { holdNotices } from './lib/notify'

const StoryIntro = lazyScreen(
  () => import('./features/onboarding/StoryIntro').then((m) => m.default),
  'Ohne Intro starten',
)

function OfflineEarningsDialog() {
  const { offlineEarnings, dismissOfflineEarnings, tabRole } = useGame()

  // Im Zuschauer-Tab liegt der Tab-Hinweis obenauf; der Ertrag wird dort ohnehin nicht gespeichert.
  return (
    <Dialog open={offlineEarnings !== null && tabRole !== 'follower'} onOpenChange={dismissOfflineEarnings}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-2 text-xl">
            <Sparkle size={22} weight="fill" className="text-primary" />
            Willkommen zurück!
          </DialogTitle>
          <DialogDescription>Dein Casino hat weitergearbeitet, während du weg warst.</DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <p className="text-4xl font-bold text-primary">+{formatNumber(offlineEarnings ?? 0)}</p>
          <p className="text-sm text-muted-foreground mt-1">Coins gutgeschrieben</p>
        </div>

        <Button onClick={dismissOfflineEarnings} className="w-full h-11">
          Einsammeln
        </Button>
      </DialogContent>
    </Dialog>
  )
}

function AppShell() {
  const { gameState, setGameState, isLoading, saveGame, resetGame, currentCPS } = useGame()
  const [started, setStarted] = useState(false)
  const { currentScreen, navigateTo } = useNavigation()

  // Erfolgsmeldungen erst nach dem Titelbild.
  useEffect(() => {
    if (started) return
    holdNotices('title-screen', true)
    return () => holdNotices('title-screen', false)
  }, [started])

  const handleOnboardingComplete = useCallback(() => {
    setGameState(prev => {
      if (!prev) return prev
      return { ...prev, hasCompletedOnboarding: true }
    })
    navigateTo('CITY_MAP')
    // Defer save to next tick so React's batched state update has applied
    // before we persist, ensuring hasCompletedOnboarding: true is saved
    setTimeout(() => void saveGame(), 0)
  }, [setGameState, saveGame, navigateTo])

  useEffect(() => {
    if (started && !isLoading && gameState && currentScreen === 'LOADING') {
      // If onboarding not completed, stay on LOADING (will show StoryIntro)
      // Otherwise go straight to city map
      if (gameState.hasCompletedOnboarding) {
        navigateTo('CITY_MAP')
      }
    }
  }, [started, isLoading, gameState, currentScreen, navigateTo])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <m.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="inline-block mb-4"
          >
            <Sparkle size={48} weight="fill" className="text-primary" />
          </m.div>
          <h2 className="text-2xl font-bold orbitron mb-2">Casino wird geladen …</h2>
                  </Card>
      </div>
    )
  }

  if (!gameState) {
    return null
  }

  if (!started) {
    return (
      <StartScreen
        gameState={gameState}
        coinsPerSecond={currentCPS}
        onContinue={() => setStarted(true)}
        onNewGame={() => {
          resetGame()
          setStarted(true)
        }}
      />
    )
  }

  // Show story intro for new players who haven't completed onboarding
  const showStoryIntro = !gameState.hasCompletedOnboarding && currentScreen === 'LOADING'

  return (
    <AnimatePresence mode="wait">
      {showStoryIntro ? (
        <m.div
          key="story-intro"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full h-screen"
        >
          <StoryIntro onComplete={handleOnboardingComplete} onLeave={handleOnboardingComplete} />
        </m.div>
      ) : (
        <m.div
          key="main-game"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="w-full h-screen"
        >
          <MainLayout>
            <ScreenRouter />
          </MainLayout>
          <OfflineEarningsDialog />
        </m.div>
      )}
    </AnimatePresence>
  )
}

function App() {
  return (
    // strict: ein versehentliches `motion.*` wirft, statt alle Features wieder ins Start-JS zu ziehen.
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
      <AuthProvider>
        <GameProvider>
          <NavigationProvider>
            <AppShell />
            <TabConflictDialog />
          </NavigationProvider>
        </GameProvider>
      </AuthProvider>
      </MotionConfig>
    </LazyMotion>
  )
}

export default App
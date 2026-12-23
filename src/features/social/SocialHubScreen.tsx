import { useState, useEffect, useCallback } from 'react';
import { Trophy, UserCirclePlus } from '@phosphor-icons/react';
import { useGame } from '@/contexts/GameContext';
import { GameButton } from '@/components/game/GameButton';
import { ScenePage } from '@/components/game/ScenePage';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AssetImage } from '@/components/ui/asset-image';
import { CATEGORY_ICON_ASSETS } from '@/constants/ui.constants';
import { useNavigation } from '@/contexts/NavigationContext';
import { getLeaderboard, LeaderboardEntry, LeaderboardCategory, getCategoryLabel, formatScore } from '@/lib/leaderboard';
import { cn } from '@/lib/utils';

const CATEGORIES: LeaderboardCategory[] = ['coins', 'totalSpins', 'biggestWin', 'totalEarnings', 'level', 'prestigePoints'];

/** Leerer Bereich mit Symbol, kurzer Erklärung und einem Weg weiter. */
function EmptyState({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="panel grid justify-items-center gap-2 px-6 py-8 text-center">
      <span aria-hidden="true" className="text-gold-400">
        {icon}
      </span>
      <h2 className="text-2xl">{title}</h2>
      <p className="text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

/** Bestenliste und Freunde in der Trophäenhalle. Ohne Backend bleibt die Liste leer. */
export function SocialHubScreen() {
  const { userId } = useGame();
  const { navigateTo } = useNavigation();
  const [activeTab, setActiveTab] = useState('leaderboard');
  const [selectedCategory, setSelectedCategory] = useState<LeaderboardCategory>('coins');
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadLeaderboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const entries = await getLeaderboard(selectedCategory);
      setLeaderboardData(entries);
    } catch (error) {
      console.error('[SocialHub] Error loading leaderboard:', error);
    } finally {
      setIsLoading(false);
    }
  }, [selectedCategory]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  return (
    <ScenePage scene="achievements" title="Community" note="Miss dich mit anderen Spielern">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-4">
        <TabsList className="segments">
          <TabsTrigger value="leaderboard">Bestenliste</TabsTrigger>
          <TabsTrigger value="friends">Freunde</TabsTrigger>
        </TabsList>

        <TabsContent value="leaderboard" className="grid gap-4">
          <Select value={selectedCategory} onValueChange={(v) => setSelectedCategory(v as LeaderboardCategory)}>
            <SelectTrigger aria-label={`Kategorie: ${getCategoryLabel(selectedCategory)}`} className="h-12 w-full bg-card text-base">
              <SelectValue placeholder="Kategorie wählen" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  <div className="flex items-center gap-2">
                    <AssetImage src={CATEGORY_ICON_ASSETS[category]} alt="" className="size-6 object-contain" />
                    <span className="font-medium">{getCategoryLabel(category)}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isLoading ? (
            <p role="status" className="py-12 text-center text-muted-foreground">
              Bestenliste wird geladen ...
            </p>
          ) : leaderboardData.length > 0 ? (
            <ol className="grid gap-2">
              {leaderboardData.map((entry, index) => {
                const isCurrentUser = entry.userId === userId;
                return (
                  <li key={entry.userId} className={cn('leader', isCurrentUser && 'leader-me')}>
                    <span className="leader-rank">
                      <span className="sr-only">Platz </span>
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {entry.username}
                        {isCurrentUser && <span className="ml-2 text-accent">Du</span>}
                      </p>
                      <p className="text-sm">Level {entry.level}</p>
                    </div>
                    <p className="font-display text-xl leading-none font-bold">{formatScore(selectedCategory, entry.score)}</p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <EmptyState
              icon={<Trophy size={48} weight="fill" />}
              title="Noch keine Bestenliste"
              text="Hier stehen die besten Spieler, sobald es Online-Konten gibt. Deine eigenen Rekorde findest du in der Statistik."
            >
              <GameButton variant="violet" className="mt-2" onClick={() => navigateTo('STATISTICS')}>
                Zur Statistik
              </GameButton>
            </EmptyState>
          )}
        </TabsContent>

        <TabsContent value="friends">
          <EmptyState
            icon={<UserCirclePlus size={48} weight="fill" />}
            title="Freunde kommen bald"
            text="Dann kannst du Freunde hinzufügen und gegen sie antreten."
          />
        </TabsContent>
      </Tabs>
    </ScenePage>
  );
}

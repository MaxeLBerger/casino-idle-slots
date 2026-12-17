import React, { useState } from 'react';
// Einzelimport: das gleiche Zahnrad aus @phosphor-icons brächte rund 9 kB in diesen Chunk.
import GearIcon from 'lucide-react/dist/esm/icons/settings';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
import { GameButton } from '@/components/game/GameButton';
import { ConfirmDialog } from '@/components/game/GameDialog';
import { useGame } from '@/contexts/GameContext';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { GameCard } from '@/components/game/GameCard';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { SaveTransfer } from './SaveTransfer';
import { version } from '../../../package.json';

export const SettingsScreen: React.FC = () => {
  const { gameState, setGameState, resetGame } = useGame();
  const { preferences } = gameState;

  const updatePreference = <K extends keyof typeof preferences>(key: K, value: (typeof preferences)[K]) => {
    setGameState(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        preferences: {
          ...prev.preferences,
          [key]: value
        }
      };
    });
  };

  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <ScreenShell innerClassName="space-y-6">
      {/* "Einstellungen" passt bei 320 px nur kleiner und ohne Symbol neben "Zurück" (macht ScreenHeader). */}
      <ScreenHeader
        title="Einstellungen"
        icon={<GearIcon size={26} strokeWidth={2.5} />}
        subtitle="Ton, Spielablauf und Spielstand"
      />

        {/* Audio Settings */}
        <GameCard className="p-6 bg-card/70">
          <h2 className="mb-6 font-semibold leading-none text-foreground">Audio</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="sound-effects" className="text-foreground">Soundeffekte</Label>
              <Switch 
                id="sound-effects" 
                checked={preferences.soundEnabled}
                onCheckedChange={(checked) => updatePreference('soundEnabled', checked)}
              />
            </div>
            <Separator className="bg-border" />
            <div className="flex items-center justify-between">
              <Label htmlFor="music" className="text-foreground">Musik</Label>
              <Switch 
                id="music" 
                checked={preferences.musicEnabled}
                onCheckedChange={(checked) => updatePreference('musicEnabled', checked)}
              />
            </div>
          </div>
        </GameCard>

        {/* Gameplay Settings */}
        <GameCard className="p-6 bg-card/70">
          <h2 className="mb-6 font-semibold leading-none text-foreground">Spielablauf</h2>
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <Label htmlFor="haptics" className="text-foreground">Vibration</Label>
              <Switch 
                id="haptics" 
                checked={preferences.hapticsEnabled}
                onCheckedChange={(checked) => updatePreference('hapticsEnabled', checked)}
              />
            </div>
            
            <Separator className="bg-border" />
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-foreground">Auto-Spins am Stück</Label>
                <span className="text-sm text-muted-foreground">{preferences.autoSpinBatchSize} Spins</span>
              </div>
              <Slider 
                aria-label="Auto-Spins am Stück"
                value={[preferences.autoSpinBatchSize]} 
                min={10} 
                max={100} 
                step={10}
                onValueChange={(vals) => updatePreference('autoSpinBatchSize', vals[0] ?? preferences.autoSpinBatchSize)}
                className="py-2"
              />
            </div>
          </div>
        </GameCard>

        {/* Account / Data */}
        <GameCard className="p-6 bg-card/70">
          <h2 className="mb-6 font-semibold leading-none text-foreground">Spieldaten</h2>
          <div className="space-y-4">
            <SaveTransfer />
            <Separator className="bg-border" />
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted-foreground">
                Dein Spielstand wird derzeit lokal auf diesem Gerät gespeichert.
              </p>
              <GameButton
                variant="danger"
                onClick={() => setConfirmReset(true)}
                className="w-full sm:w-auto self-start mt-2"
              >
                Fortschritt zurücksetzen
              </GameButton>
            </div>
          </div>
        </GameCard>

        <div className="text-center text-xs text-muted-foreground pt-4">
          v{version} • Casino Idle Slots
        </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Fortschritt zurücksetzen?"
        description="Dein gesamter Spielstand wird gelöscht. Das lässt sich nicht rückgängig machen."
        confirmLabel="Zurücksetzen"
        tone="danger"
        onConfirm={() => {
          resetGame();
          toast.success('Spielstand zurückgesetzt.');
        }}
      />
    </ScreenShell>
  );
};

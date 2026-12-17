import React from 'react';
// Einzelimport: das gleiche Zahnrad aus @phosphor-icons brächte rund 9 kB in diesen Chunk.
import GearIcon from 'lucide-react/dist/esm/icons/settings';
import { BackButton } from '@/components/ui/BackButton';
import { useGame } from '@/contexts/GameContext';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

  const handleReset = () => {
    if (confirm('Willst du deinen Fortschritt wirklich zurücksetzen? Das lässt sich nicht rückgängig machen.')) {
      resetGame();
      toast.success('Spielstand zurückgesetzt.');
    }
  };

  return (
    <div className="h-full overflow-y-auto overscroll-contain p-4 pb-24">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Kopf wie Erfolge und Statistik */}
        <div className="flex items-center gap-3">
          <BackButton />
          <div className="min-w-0">
            {/* "Einstellungen" passt bei 320 px nur kleiner und ohne Symbol neben "Zurück". */}
            <h1 className="text-xl min-[390px]:text-2xl font-bold text-foreground flex items-center gap-2">
              <GearIcon size={26} strokeWidth={2.5} aria-hidden="true" className="text-primary shrink-0 hidden min-[360px]:block" />
              Einstellungen
            </h1>
            <p className="text-sm text-muted-foreground">Ton, Spielablauf und Spielstand</p>
          </div>
        </div>

        {/* Audio Settings */}
        <Card className="bg-white/5 border-white/10">
          <CardHeader>
            <CardTitle className="text-white">Audio</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="sound-effects" className="text-white">Soundeffekte</Label>
              <Switch 
                id="sound-effects" 
                checked={preferences.soundEnabled}
                onCheckedChange={(checked) => updatePreference('soundEnabled', checked)}
              />
            </div>
            <Separator className="bg-white/10" />
            <div className="flex items-center justify-between">
              <Label htmlFor="music" className="text-white">Musik</Label>
              <Switch 
                id="music" 
                checked={preferences.musicEnabled}
                onCheckedChange={(checked) => updatePreference('musicEnabled', checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Gameplay Settings */}
        <Card className="bg-white/5 border-white/10">
          <CardHeader>
            <CardTitle className="text-white">Spielablauf</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <Label htmlFor="haptics" className="text-white">Vibration</Label>
              <Switch 
                id="haptics" 
                checked={preferences.hapticsEnabled}
                onCheckedChange={(checked) => updatePreference('hapticsEnabled', checked)}
              />
            </div>
            
            <Separator className="bg-white/10" />
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-white">Auto-Spins am Stück</Label>
                <span className="text-sm text-white/70">{preferences.autoSpinBatchSize} Spins</span>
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
          </CardContent>
        </Card>

        {/* Account / Data */}
        <Card className="bg-white/5 border-white/10">
          <CardHeader>
            <CardTitle className="text-white">Spieldaten</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <SaveTransfer />
            <Separator className="bg-white/10" />
            <div className="flex flex-col gap-2">
              <p className="text-sm text-white/60">
                Dein Spielstand wird derzeit lokal auf diesem Gerät gespeichert.
              </p>
              <Button 
                variant="destructive" 
                onClick={handleReset}
                className="w-full sm:w-auto self-start mt-2"
              >
                Fortschritt zurücksetzen
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="text-center text-xs text-white/30 pt-4">
          v{version} • Casino Idle Slots
        </div>
      </div>
    </div>
  );
};

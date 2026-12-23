import React, { useState } from 'react';
import { ScreenHeader, ScreenShell } from '@/components/game/ScreenShell';
import { GameButton } from '@/components/game/GameButton';
import { ConfirmDialog } from '@/components/game/GameDialog';
import { useGame } from '@/contexts/GameContext';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';
import { SaveTransfer } from './SaveTransfer';
import { isDemoMode } from '@/lib/supabase';
import { version } from '../../../package.json';

interface SwitchRowProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}

function SwitchRow({ id, label, checked, onChange }: SwitchRowProps) {
  return (
    <div className="setting">
      <Label htmlFor={id} className="flex-1 self-stretch text-[17px]">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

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
    <ScreenShell>
      <ScreenHeader title="Einstellungen" compactBack className="mb-0" />

      <section>
        <h2 className="section-title">Ton</h2>
        <div className="panel">
          <SwitchRow id="sound-effects" label="Soundeffekte" checked={preferences.soundEnabled} onChange={(on) => updatePreference('soundEnabled', on)} />
          <SwitchRow id="music" label="Musik" checked={preferences.musicEnabled} onChange={(on) => updatePreference('musicEnabled', on)} />
        </div>
      </section>

      <section>
        <h2 className="section-title">Spielablauf</h2>
        <div className="panel">
          <SwitchRow id="haptics" label="Vibration" checked={preferences.hapticsEnabled} onChange={(on) => updatePreference('hapticsEnabled', on)} />
          <div className="setting flex-wrap gap-y-0 pt-4 pb-3">
            <span>Auto-Spins am Stück</span>
            <span className="font-display text-xl leading-none font-bold">{preferences.autoSpinBatchSize}</span>
            <Slider
              aria-label="Auto-Spins am Stück"
              value={[preferences.autoSpinBatchSize]}
              min={10}
              max={100}
              step={10}
              onValueChange={(vals) => updatePreference('autoSpinBatchSize', vals[0] ?? preferences.autoSpinBatchSize)}
              className="basis-full"
            />
          </div>
        </div>
      </section>

      <section>
        <h2 className="section-title">Spielstand</h2>
        <div className="panel p-4">
          <SaveTransfer />
        </div>
      </section>

      <section>
        <h2 className="section-title">Neu anfangen</h2>
        <div className="panel flex flex-col gap-3 p-4">
          <p className="text-muted-foreground">
            {isDemoMode && 'Dein Spielstand liegt nur auf diesem Gerät. '}Beim Zurücksetzen wird alles vollständig gelöscht.
          </p>
          <GameButton variant="danger" onClick={() => setConfirmReset(true)} className="w-full sm:w-auto sm:self-start">
            Fortschritt zurücksetzen
          </GameButton>
        </div>
      </section>

      <p className="mt-6 text-center text-sm text-muted-foreground">Casino Idle Slots, Version {version}</p>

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

import React, { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { DEFAULT_GAME_STATE } from '@/constants/game.constants';
import { useGame } from '@/contexts/GameContext';
import {
  BEFORE_IMPORT_STORAGE_KEY,
  BEFORE_LAST_IMPORT_STORAGE_KEY,
  requestPersistentStorage,
  type ImportOutcome,
} from '@/lib/persistence';
import { createExportCode, createExportJson, parseImport, type ImportError } from '@/lib/storage/save-transfer';
import { isDemoMode } from '@/lib/supabase';
import { formatNumber } from '@/lib/utils';
import type { GameState } from '@/types/game.types';

const IMPORT_ERRORS: Record<ImportError, string> = {
  unreadable: 'Der Code oder die Datei ist nicht lesbar. Bitte vollständig einfügen.',
  newer: 'Dieser Spielstand stammt aus einer neueren Version des Spiels. Lade die Seite neu und versuche es dann erneut.',
  'not-a-save': 'Das ist kein Spielstand von Casino Idle Slots.',
};

const OUTCOME_ERRORS: Record<Exclude<ImportOutcome, 'ok'>, string> = {
  unsupported: 'Import ist nur möglich, solange der Spielstand lokal gespeichert wird.',
  blocked: 'Das Spiel läuft gerade in einem anderen Tab. Import dort ausführen oder hier übernehmen.',
  'load-blocked':
    'Dein gespeicherter Stand konnte beim Start nicht geladen werden und ist nicht gesichert. Damit er nicht verloren geht, wird er nicht ersetzt. Lade die Seite neu.',
  'backup-failed': 'Der aktuelle Stand konnte nicht gesichert werden (Speicher voll?). Es wurde nichts geändert.',
  failed: 'Der Spielstand konnte nicht geschrieben werden. Dein bisheriger Stand ist unverändert.',
};

function localDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const summarize = (state: GameState) => `${formatNumber(state.coins)} Coins, Level ${state.level}, ${state.prestigePoints} Prestige-Punkte`;

function readSlot(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const textareaClass =
  'w-full min-h-20 rounded-md border border-white/15 bg-black/40 p-2 font-mono text-xs text-white break-all focus-visible:outline-2 focus-visible:outline-primary';

/** Spielstand als Datei oder Code sichern und wieder einlesen. */
export const SaveTransfer: React.FC = () => {
  const { gameState, importState } = useGame();
  const [code, setCode] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [original] = useState(() => readSlot(BEFORE_IMPORT_STORAGE_KEY));
  const [previous] = useState(() => readSlot(BEFORE_LAST_IMPORT_STORAGE_KEY));

  const downloadFile = () => {
    requestPersistentStorage();
    const now = new Date();
    const blob = new Blob([createExportJson(gameState, now.getTime())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `casino-idle-slots-${localDate(now)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const showCode = () => {
    requestPersistentStorage();
    setCode(createExportCode(gameState, Date.now()));
  };

  const copyCode = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Code kopiert.');
    } catch {
      toast.error('Kopieren nicht möglich. Bitte den Code markieren und selbst kopieren.');
    }
  };

  /** Prüft, fragt nach und ersetzt erst dann den Stand. Der bisherige wird vorher gesichert. */
  const runImport = (text: string, question: (incoming: GameState) => string) => {
    const result = parseImport(text, DEFAULT_GAME_STATE);
    if (!result.ok) {
      toast.error('Import nicht möglich', { description: IMPORT_ERRORS[result.error] });
      return;
    }
    if (!confirm(question(result.state))) return;

    requestPersistentStorage();
    const outcome = importState(result.state);
    if (outcome !== 'ok') {
      toast.error('Import nicht möglich', { description: OUTCOME_ERRORS[outcome] });
      return;
    }
    // Neu laden, damit der Stand den normalen Ladeweg nimmt (Prüfung, Tageswechsel, Erfolge).
    window.location.reload();
  };

  const importText = (text: string) =>
    runImport(
      text,
      (incoming) =>
        `Spielstand laden?\n\nNeu: ${summarize(incoming)}\nErsetzt: ${summarize(gameState)}\n\n` +
        'Der aktuelle Stand wird vorher in diesem Browser gesichert und lässt sich hier wiederherstellen.',
    );

  const onFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Import nicht möglich', { description: IMPORT_ERRORS['not-a-save'] });
      return;
    }
    importText(await file.text());
  };

  const restore = (raw: string, which: string) => {
    runImport(
      raw,
      (incoming) =>
        `Stand vor dem ${which} Import wiederherstellen?\n\nWiederhergestellt: ${summarize(incoming)}\nErsetzt: ${summarize(gameState)}\n\n` +
        'Der aktuelle Stand wird vorher gesichert.',
    );
  };
  const restoreButton = 'h-auto min-h-11 self-start whitespace-normal text-left';

  const canImport = isDemoMode;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-white/60">
          Sichere deinen Spielstand als Datei oder Code, um ihn aufzubewahren oder auf ein anderes Gerät mitzunehmen.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="h-11" onClick={downloadFile}>
            Als Datei sichern
          </Button>
          <Button variant="secondary" className="h-11" onClick={showCode}>
            Als Code anzeigen
          </Button>
        </div>
        {code && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="export-code" className="text-white">Dein Spielstand-Code</Label>
            <textarea id="export-code" readOnly value={code} className={textareaClass} onFocus={(e) => e.currentTarget.select()} />
            <Button variant="outline" className="h-11 self-start" onClick={() => void copyCode()}>
              Code kopieren
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="import-code" className="text-white">Spielstand laden</Label>
        {canImport ? (
          <>
            <textarea
              id="import-code"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Code hier einfügen"
              className={textareaClass}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="h-11" disabled={input.trim() === ''} onClick={() => importText(input)}>
                Code laden
              </Button>
              <Button variant="secondary" className="h-11" onClick={() => fileRef.current?.click()}>
                Datei laden
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json,.txt"
                className="hidden"
                aria-label="Spielstand-Datei wählen"
                onChange={(e) => void onFile(e)}
              />
            </div>
            {original && (
              <Button variant="outline" className={restoreButton} onClick={() => restore(original, 'ersten')}>
                Stand vor dem ersten Import wiederherstellen
              </Button>
            )}
            {previous && (
              <Button variant="outline" className={restoreButton} onClick={() => restore(previous, 'letzten')}>
                Stand vor dem letzten Import wiederherstellen
              </Button>
            )}
          </>
        ) : (
          <p className="text-sm text-white/60">Laden ist nur möglich, solange der Spielstand lokal gespeichert wird.</p>
        )}
      </div>
    </div>
  );
};

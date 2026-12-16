import { toast } from 'sonner';

/**
 * Erfolgsmeldungen des Spiels (Erfolge, Level, Diamantfund, Prestige, Tagesaufgabe).
 * Der Toaster zeigt nur einen Toast, deshalb landen alle Anlässe gesammelt in
 * derselben Meldung, statt sich gegenseitig zu verdecken. Zurückgehalten wird,
 * solange das Titelbild steht oder ein Hinweis zum Spielstand sichtbar bleiben muss.
 */
export interface GameNotice {
  title: string;
  description: string;
  /** Kürzerer Zusatz für die Zeile in einer gebündelten Meldung. */
  short?: string;
  kind?: 'achievement';
}

export type NoticeHold = 'title-screen' | 'load-error' | 'foreign-write' | 'save-error';

/** So viele Anlässe stehen einzeln in einer gebündelten Meldung. */
const MAX_LINES = 3;
const DURATION_MS = 4000;
const BUNDLE_DURATION_MS = 6000;

const holds = new Set<NoticeHold>();
let pending: GameNotice[] = [];
/** Inhalt der gerade sichtbaren Meldung. */
let shown: GameNotice[] = [];
let bundle = 0;

function flush() {
  if (holds.size > 0 || pending.length === 0) return;
  if (shown.length === 0) bundle += 1;
  shown = [...shown, ...pending];
  pending = [];

  const current = bundle;
  const close = () => {
    if (bundle === current) shown = [];
  };
  const [first] = shown;
  const single = shown.length === 1;
  const onlyAchievements = shown.every((notice) => notice.kind === 'achievement');
  const lines = shown.slice(0, MAX_LINES).map((notice) => `${notice.title} · ${notice.short ?? notice.description}`);
  if (shown.length > MAX_LINES) lines.push(`und ${shown.length - MAX_LINES} weitere`);

  toast.success(
    single ? first!.title : `${shown.length} ${onlyAchievements ? 'Erfolge freigeschaltet' : 'Neuigkeiten'}`,
    {
      id: `game-notice-${current}`,
      description: single ? first!.description : lines.join('\n'),
      duration: single ? DURATION_MS : BUNDLE_DURATION_MS,
      onAutoClose: close,
      onDismiss: close,
    },
  );
}

export function notifyGame(...notices: GameNotice[]) {
  pending.push(...notices);
  flush();
}

export function holdNotices(reason: NoticeHold, held: boolean) {
  if (held) {
    holds.add(reason);
  } else if (holds.delete(reason)) {
    flush();
  }
}

/** Verwirft wartende und gezeigte Anlässe (anderer Spielstand, Tests). */
export function clearNotices() {
  pending = [];
  shown = [];
}

/** Nur für Tests: auch die Sperren lösen. */
export function resetNotices() {
  holds.clear();
  bundle = 0;
  clearNotices();
}

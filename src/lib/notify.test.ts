import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

import { holdNotices, notifyGame, resetNotices } from '@/lib/notify';

vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

const calls = () =>
  vi.mocked(toast.success).mock.calls.map(([title, options]) => [title, options?.id, options?.description]);
const notice = (title: string) => ({ title, description: 'lang', short: 'kurz' });

beforeEach(() => {
  resetNotices();
  vi.mocked(toast.success).mockClear();
});

describe('Spielmeldungen', () => {
  it('sammelt während einer Sperre und meldet danach einmal, höchstens drei Zeilen', () => {
    holdNotices('title-screen', true);
    notifyGame(notice('A'), notice('B'));
    notifyGame(notice('C'), notice('D'), notice('E'));
    expect(toast.success).not.toHaveBeenCalled();

    holdNotices('title-screen', false);
    expect(calls()).toEqual([
      ['5 Neuigkeiten', 'game-notice-1', 'A · kurz\nB · kurz\nC · kurz\nund 2 weitere'],
    ]);
  });

  it('ergänzt die sichtbare Meldung und beginnt nach ihrem Ende eine neue', () => {
    notifyGame(notice('A'));
    notifyGame(notice('B'));
    const [single, merged] = calls();
    expect(merged).toEqual(['2 Neuigkeiten', single?.[1], 'A · kurz\nB · kurz']);

    const options = vi.mocked(toast.success).mock.calls[1]![1]!;
    options.onAutoClose?.({ id: 1 });
    notifyGame(notice('C'));
    expect(calls()[2]).toEqual(['C', 'game-notice-2', 'lang']);
  });

  it('wartet, bis alle Sperren gelöst sind', () => {
    holdNotices('load-error', true);
    holdNotices('save-error', true);
    notifyGame(notice('A'));
    holdNotices('load-error', false);
    expect(toast.success).not.toHaveBeenCalled();
    holdNotices('save-error', false);
    expect(toast.success).toHaveBeenCalledTimes(1);
  });
});

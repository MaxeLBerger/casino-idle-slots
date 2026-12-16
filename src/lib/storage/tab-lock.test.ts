import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeChannelHub, FakeLocks } from '@/test/fake-tabs';
import { LEADER_TOKEN_KEY, startTabLock, TAB_LOCK_NAME, TAKEOVER_FLAG_KEY, type TabLock, type TabRole } from './tab-lock';

let locks: FakeLocks;
let hub: FakeChannelHub;
const opened: TabLock[] = [];

function openTab(options: { locks?: LockManager | null } = {}) {
  const roles: TabRole[] = [];
  const onHandover = vi.fn();
  const reload = vi.fn();
  const lock = startTabLock({
    onRoleChange: (role) => roles.push(role),
    onHandover,
    locks: options.locks === undefined ? locks.asManager() : options.locks,
    createChannel: hub.create,
    reload,
  });
  opened.push(lock);
  return { lock, roles, onHandover, reload };
}

/** Mikrotasks abarbeiten (Lock-Callbacks, Nachrichten). */
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(() => {
  locks = new FakeLocks();
  hub = new FakeChannelHub();
});
afterEach(() => {
  opened.splice(0).forEach((lock) => lock.dispose());
  sessionStorage.clear();
  vi.useRealTimers();
});

describe('Tab-Schutz', () => {
  it('der erste Tab führt und darf schreiben, ein zweiter schaut nur zu', async () => {
    const a = openTab();
    expect(a.lock.role()).toBe('pending');
    expect(a.lock.canWrite()).toBe(false);
    await settle();
    expect(a.lock.role()).toBe('leader');
    expect(a.lock.canWrite()).toBe(true);

    const b = openTab();
    await settle();
    expect(b.lock.role()).toBe('follower');
    expect(b.lock.canWrite()).toBe(false);
    expect(a.lock.role()).toBe('leader');
  });

  it('wird der führende Tab geschlossen oder stürzt ab, ist der Lock frei', async () => {
    const a = openTab();
    await settle();
    // Schließen und Absturz geben den Web Lock im Browser frei; hier über dispose.
    a.lock.dispose();
    await settle();
    expect(locks.isHeld(TAB_LOCK_NAME)).toBe(false);

    const c = openTab();
    await settle();
    expect(c.lock.role()).toBe('leader');
  });

  it('Übernahme: der führende Tab sichert, gibt ab und pausiert; der neue lädt neu', async () => {
    vi.useFakeTimers();
    const a = openTab();
    await vi.advanceTimersByTimeAsync(0);
    const b = openTab();
    await vi.advanceTimersByTimeAsync(0);
    expect(b.lock.role()).toBe('follower');

    const done = b.lock.takeOver();
    await vi.advanceTimersByTimeAsync(0);
    expect(a.onHandover).toHaveBeenCalledTimes(1);
    expect(a.lock.role()).toBe('follower');
    expect(a.lock.canWrite()).toBe(false);
    await done;
    // Ohne auf die Wartezeit zu warten: der andere Tab hat sich zurückgemeldet.
    expect(b.reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(TAKEOVER_FLAG_KEY)).toBe('1');
    expect(locks.isHeld(TAB_LOCK_NAME)).toBe(false);
  });

  it('Übernahme ohne Antwort (Tab eingefroren) lädt nach der Wartezeit trotzdem neu', async () => {
    vi.useFakeTimers();
    const a = openTab();
    await vi.advanceTimersByTimeAsync(0);
    // Eingefroren: der führende Tab empfängt keine Nachrichten mehr (eigener Kanal ohne ihn).
    const reload = vi.fn();
    const b = startTabLock({
      onRoleChange: () => {},
      onHandover: () => {},
      locks: locks.asManager(),
      createChannel: new FakeChannelHub().create,
      reload,
    });
    opened.push(b);
    await vi.advanceTimersByTimeAsync(0);
    expect(b.role()).toBe('follower');

    const done = b.takeOver();
    await vi.advanceTimersByTimeAsync(1499);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(reload).toHaveBeenCalledTimes(1);
    expect(a.onHandover).not.toHaveBeenCalled();
  });

  it('nach dem Neuladen nimmt der übernehmende Tab den Lock auch einem hängenden Tab weg', async () => {
    const a = openTab();
    await settle();
    sessionStorage.setItem(TAKEOVER_FLAG_KEY, '1');

    const b = openTab();
    await settle();
    expect(b.lock.role()).toBe('leader');
    expect(a.lock.role()).toBe('follower');
    expect(a.lock.canWrite()).toBe(false);
    expect(sessionStorage.getItem(TAKEOVER_FLAG_KEY)).toBeNull();
  });

  it('schreibt nicht mehr, sobald ein anderer Tab als führend eingetragen ist', async () => {
    const a = openTab();
    await settle();
    expect(a.lock.canWrite()).toBe(true);
    // So sieht es aus, wenn der Lock genommen wurde, der Tab das aber noch nicht weiß.
    localStorage.setItem(LEADER_TOKEN_KEY, 'anderer-tab');
    expect(a.lock.role()).toBe('leader');
    expect(a.lock.canWrite()).toBe(false);
  });

  it('ohne Web Locks bleibt alles wie vorher: jeder Tab speichert', () => {
    const a = openTab({ locks: null });
    const b = openTab({ locks: null });
    expect(a.lock.role()).toBe('unsupported');
    expect(a.lock.canWrite()).toBe(true);
    expect(b.lock.canWrite()).toBe(true);
  });

  it('andere Fehler beim Lock zählen als "ohne Web Locks", nie als gesperrt', async () => {
    const failing = {
      request: () => Promise.reject(new DOMException('Speicher gesperrt', 'SecurityError')),
    } as unknown as LockManager;
    const a = openTab({ locks: failing });
    await settle();
    expect(a.lock.role()).toBe('unsupported');
    expect(a.lock.canWrite()).toBe(true);

    const throwing = {
      request: () => {
        throw new DOMException('Speicher gesperrt', 'SecurityError');
      },
    } as unknown as LockManager;
    const b = openTab({ locks: throwing });
    await settle();
    expect(b.lock.role()).toBe('unsupported');
    expect(b.lock.canWrite()).toBe(true);
  });

  it('die Übergabe wartet, bis der führende Tab fertig gesichert hat (z. B. laufender Spin)', async () => {
    vi.useFakeTimers();
    const a = openTab();
    await vi.advanceTimersByTimeAsync(0);
    let finish = () => {};
    a.onHandover.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
    const b = openTab();
    await vi.advanceTimersByTimeAsync(0);

    const done = b.lock.takeOver();
    await vi.advanceTimersByTimeAsync(4000);
    // Noch führend und schreibberechtigt, der übernehmende Tab wartet.
    expect(a.lock.role()).toBe('leader');
    expect(a.lock.canWrite()).toBe(true);
    expect(b.reload).not.toHaveBeenCalled();

    finish();
    await vi.advanceTimersByTimeAsync(0);
    await done;
    expect(a.lock.role()).toBe('follower');
    expect(b.reload).toHaveBeenCalledTimes(1);
  });
});

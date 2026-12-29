import { afterAll, describe, expect, it, vi } from 'vitest';

const created: FakeContext[] = [];

/** Gerade so viel Web Audio, wie die beiden Klänge dieses Tests brauchen. */
class FakeContext {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  resume = vi.fn(async () => { this.state = 'running'; });
  constructor() { created.push(this); }
  createOscillator() {
    return { frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn(), type: 'sine' };
  }
  createGain() {
    return { gain: param(), connect: vi.fn() };
  }
}

function param() {
  return { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
}

vi.stubGlobal('AudioContext', FakeContext);
afterAll(() => vi.unstubAllGlobals());

describe('AudioContext', () => {
  it('teilt sich einen Kontext und weckt ihn bei einer Nutzeraktion', async () => {
    const { playSpinSound, playAchievementSound } = await import('@/lib/sounds');
    playSpinSound();
    playAchievementSound();
    expect(created).toHaveLength(1);

    for (const event of ['pointerup', 'keydown']) {
      const [context] = created;
      if (!context) throw new Error('kein AudioContext angelegt');
      context.state = 'suspended';
      context.resume.mockClear();
      window.dispatchEvent(new Event(event));
      expect(context.resume, event).toHaveBeenCalledOnce();
    }
  });
});

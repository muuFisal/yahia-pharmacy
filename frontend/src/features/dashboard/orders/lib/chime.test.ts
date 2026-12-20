import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeOsc { type: string; frequency: { setValueAtTime: ReturnType<typeof vi.fn> }; connect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }

const oscillators: FakeOsc[] = [];
const gainNode = () => ({ gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() });

class FakeAudioContext {
  static created = 0;
  state = 'running';
  static last: FakeAudioContext | null = null;
  currentTime = 0;
  destination = {};
  constructor() { FakeAudioContext.created += 1; FakeAudioContext.last = this; }
  resume = vi.fn(() => Promise.resolve());
  createOscillator() {
    const osc: FakeOsc = { type: '', frequency: { setValueAtTime: vi.fn() }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    oscillators.push(osc);
    return osc;
  }
  createGain = gainNode;
}

const load = async () => {
  vi.resetModules();
  return import('./chime');
};

describe('chime', () => {
  beforeEach(() => {
    oscillators.length = 0;
    FakeAudioContext.created = 0;
    localStorage.clear();
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('no-ops until the first user gesture, then plays two short tones', async () => {
    const { chime, armChimeOnGesture } = await load();
    armChimeOnGesture();
    chime();
    expect(oscillators).toHaveLength(0);
    expect(FakeAudioContext.created).toBe(0);
    window.dispatchEvent(new Event('pointerdown'));
    chime();
    expect(FakeAudioContext.created).toBe(1);
    expect(oscillators).toHaveLength(2);
    oscillators.forEach((osc) => {
      expect(osc.start).toHaveBeenCalledTimes(1);
      expect(osc.stop).toHaveBeenCalledTimes(1);
    });
    const end = Math.max(...oscillators.map((o) => Number(o.stop.mock.calls[0][0])));
    expect(end).toBeLessThanOrEqual(0.3);
    chime();
    expect(FakeAudioContext.created).toBe(1);
  });

  it('also unlocks on a key press, and registers the listeners once', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const { chime, armChimeOnGesture } = await load();
    armChimeOnGesture();
    armChimeOnGesture();
    expect(add.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    chime();
    expect(oscillators).toHaveLength(2);
    add.mockRestore();
  });

  it('no-ops quietly when AudioContext is unavailable', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const { chime, armChimeOnGesture } = await load();
    armChimeOnGesture();
    window.dispatchEvent(new Event('pointerdown'));
    expect(() => chime()).not.toThrow();
    expect(oscillators).toHaveLength(0);
  });

  it('swallows a rejected resume() on a suspended context', async () => {
    const { chime, armChimeOnGesture } = await load();
    armChimeOnGesture();
    window.dispatchEvent(new Event('pointerdown'));
    const ctx = FakeAudioContext.last as FakeAudioContext;
    ctx.state = 'suspended';
    ctx.resume = vi.fn(() => Promise.reject(new Error('blocked')));
    expect(() => chime()).not.toThrow();
    await Promise.resolve();
    expect(ctx.resume).toHaveBeenCalled();
  });

  it('creates a new context at the next gesture when the old one was closed', async () => {
    const { chime, armChimeOnGesture } = await load();
    armChimeOnGesture();
    window.dispatchEvent(new Event('pointerdown'));
    (FakeAudioContext.last as FakeAudioContext).state = 'closed';
    chime();
    expect(oscillators).toHaveLength(0);
    window.dispatchEvent(new Event('keydown'));
    expect(FakeAudioContext.created).toBe(2);
    chime();
    expect(oscillators).toHaveLength(2);
  });

  it('persists the mute flag as orders_chime_muted', async () => {
    const { isChimeMuted, setChimeMuted } = await load();
    expect(isChimeMuted()).toBe(false);
    setChimeMuted(true);
    expect(localStorage.getItem('orders_chime_muted')).toBe('1');
    expect(isChimeMuted()).toBe(true);
    setChimeMuted(false);
    expect(localStorage.getItem('orders_chime_muted')).toBeNull();
    expect(isChimeMuted()).toBe(false);
  });
});

/**
 * The new-order chime: a short, quiet two-tone made with the Web Audio API (no audio asset).
 *
 * Browsers only allow sound after a user gesture, so the AudioContext is created lazily inside the
 * first `pointerdown` / `keydown`. Until then, or when the API is missing, `chime()` does nothing.
 */
const MUTE_KEY = 'orders_chime_muted';
/** Both tones end within about a quarter of a second. */
const TONES = [
  { frequency: 880, offset: 0, duration: 0.11 },
  { frequency: 1175, offset: 0.12, duration: 0.13 },
] as const;
const PEAK_GAIN = 0.08;
const SILENT_GAIN = 0.0001;

let armed = false;
let context: AudioContext | null = null;

type AudioContextCtor = typeof AudioContext;

const audioContextCtor = (): AudioContextCtor | undefined => {
  const scope = globalThis as typeof globalThis & { webkitAudioContext?: AudioContextCtor };
  return scope.AudioContext ?? scope.webkitAudioContext;
};

/** Registers (once) the listeners that unlock audio on the admin's first click, tap or key press. */
export function armChimeOnGesture(): void {
  if (armed || typeof window === 'undefined') return;
  armed = true;
  const unlock = () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    const Ctor = audioContextCtor();
    if (!Ctor) return;
    try {
      context = new Ctor();
    } catch {
      context = null;
    }
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

function playTone(ctx: AudioContext, start: number, frequency: number, duration: number): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(SILENT_GAIN, start);
  gain.gain.linearRampToValueAtTime(PEAK_GAIN, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

/** Plays the two-tone. Never throws: a missing, blocked or suspended audio stack is just silence. */
export function chime(): void {
  const ctx = context;
  if (!ctx) return;
  try {
    if (ctx.state === 'closed') {
      // The browser closed the context: drop it and unlock a fresh one on the next gesture.
      context = null;
      armed = false;
      armChimeOnGesture();
      return;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    TONES.forEach((tone) => playTone(ctx, now + tone.offset, tone.frequency, tone.duration));
  } catch {
    /* audio is a nicety; the badge and toast still tell the admin */
  }
}

export function isChimeMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setChimeMuted(muted: boolean): void {
  try {
    if (muted) localStorage.setItem(MUTE_KEY, '1');
    else localStorage.removeItem(MUTE_KEY);
  } catch {
    /* private mode: the toggle still works for this page view */
  }
}

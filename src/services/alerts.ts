// Synthesized Web Audio completion chime and device vibration helper (zero external audio assets)

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

/** Call inside a user click/tap gesture (e.g., pressing Play) so browsers allow chime playback when timer finishes */
export function unlockCompletionAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

export function triggerVibration(pattern: number[] = [220, 110, 220, 110, 360]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Vibration is best-effort and unavailable on some desktop browsers
  }
}

export function playCompletionChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    // Gentle ascending minimalist chime (C5 -> E5 -> G5)
    const notes = [
      { freq: 523.25, start: 0, duration: 0.55, peak: 0.16 },
      { freq: 659.25, start: 0.16, duration: 0.6, peak: 0.14 },
      { freq: 783.99, start: 0.34, duration: 0.9, peak: 0.18 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(note.peak, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.04);
    }
  } catch {
    // Audio playback is best-effort
  }
}

export function triggerCompletionFeedback(): void {
  playCompletionChime();
  triggerVibration();
}

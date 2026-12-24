export type SfxKind =
  | 'move'
  | 'capture'
  | 'check'
  | 'tombstone'
  | 'martyr'
  | 'achievement';

let audioCtx: AudioContext | null = null;
let sfxMuted = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextCtor) return null;

  if (!audioCtx) {
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxMuted(): boolean {
  return sfxMuted;
}

export function setSfxMuted(muted: boolean): void {
  sfxMuted = muted;
}

function tone(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0,
  endFreq?: number
): void {
  const start = ctx.currentTime + delaySec;
  const end = start + durationSec;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), end);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(end + 0.02);
}

export function playSfx(kind: SfxKind): void {
  if (sfxMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (kind) {
    case 'move':
      tone(ctx, 240, 0.055, 'triangle', 0.14, 0, 120);
      break;
    case 'capture':
      tone(ctx, 175, 0.09, 'sawtooth', 0.12, 0, 68);
      tone(ctx, 320, 0.04, 'triangle', 0.08, 0.01, 150);
      break;
    case 'check':
      tone(ctx, 660, 0.09, 'square', 0.07, 0);
      tone(ctx, 880, 0.12, 'square', 0.07, 0.085);
      break;
    case 'tombstone':
      tone(ctx, 440, 0.14, 'sine', 0.11, 0);
      tone(ctx, 554.37, 0.14, 'sine', 0.11, 0.08);
      tone(ctx, 659.25, 0.22, 'sine', 0.12, 0.16);
      break;
    case 'martyr':
      tone(ctx, 130, 0.28, 'sawtooth', 0.18, 0, 36);
      tone(ctx, 90, 0.34, 'triangle', 0.16, 0.03, 28);
      break;
    case 'achievement':
      tone(ctx, 523.25, 0.1, 'triangle', 0.1, 0);
      tone(ctx, 659.25, 0.1, 'triangle', 0.1, 0.08);
      tone(ctx, 783.99, 0.12, 'triangle', 0.11, 0.16);
      tone(ctx, 1046.5, 0.22, 'sine', 0.12, 0.24);
      break;
  }
}
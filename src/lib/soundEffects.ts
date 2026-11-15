// Web Audio API Synthesizer for tactile "Dhak-Dhak" (heartbeat / mechanical click) sound effects
// 100% Client-side, zero external MP3 dependencies, works offline and instantaneously!

let audioCtx: AudioContext | null = null;
let soundEnabled = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('ev_sound_enabled');
    if (saved !== null) return saved === 'true';
  }
  return soundEnabled;
}

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
  if (typeof window !== 'undefined') {
    localStorage.setItem('ev_sound_enabled', String(enabled));
  }
}

/**
 * Plays a deep, tactile "Dhak-Dhak" (lub-dub dual heartbeat resonance)
 * whenever an action button or card is clicked.
 */
export function playDhakDhak() {
  if (!isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // First Beat: "DHAK" (Low resonant punch)
    playHeartbeatPulse(ctx, now, 85, 42, 0.12, 0.35);

    // Second Beat: "DHAK" (Slightly higher secondary echo ~110ms later)
    playHeartbeatPulse(ctx, now + 0.11, 95, 48, 0.10, 0.28);
  } catch (e) {
    // Ignore audio autoplay restrictions gracefully
  }
}

function playHeartbeatPulse(
  ctx: AudioContext,
  startTime: number,
  startFreq: number,
  endFreq: number,
  duration: number,
  gainLevel: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  // Lowpass filter for warm, punchy organic sound
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(160, startTime);

  osc.type = 'sine';
  osc.frequency.setValueAtTime(startFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(gainLevel, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

/**
 * Click sound helper for minor interactions
 */
export function playSoftClick() {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    playHeartbeatPulse(ctx, now, 120, 60, 0.06, 0.15);
  } catch (e) {}
}

/**
 * Festive sound effects engine.
 * Plays the custom "FAAAAH!" audio clip on reveal (with synthesized fallback)
 * plus Web Audio API pops, boings, and chimes with full mute support.
 */

const FAAAAH_AUDIO_URL = '/assets/aistudio/Fahhh_-_QuickSounds.com_21994c56.mp3';

let audioCtx: AudioContext | null = null;
let faaaahAudio: HTMLAudioElement | null = null;
let isMutedGlobal = false;

function getFaaaahAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!faaaahAudio) {
    faaaahAudio = new Audio(FAAAAH_AUDIO_URL);
    faaaahAudio.preload = 'auto';
    faaaahAudio.volume = 0.95;
  }
  return faaaahAudio;
}

export function setSoundMuted(muted: boolean) {
  isMutedGlobal = muted;
  if (muted && faaaahAudio) {
    faaaahAudio.pause();
    faaaahAudio.currentTime = 0;
  }
}

export function getSoundMuted(): boolean {
  return isMutedGlobal;
}

function getAudioContext(): AudioContext | null {
  if (isMutedGlobal) return null;
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function playPopSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

export function playBoingSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
  osc.frequency.exponentialRampToValueAtTime(290, now + 0.22);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.25);
}

export function playChimeSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.075);
    gain.gain.setValueAtTime(0.001, now + idx * 0.075);
    gain.gain.linearRampToValueAtTime(0.16, now + idx * 0.075 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.075);
    osc.stop(now + idx * 0.075 + 0.38);
  });
}

/**
 * Plays the custom "FAAAAH!" audio clip on reveal, respecting the global mute toggle,
 * with a synthesized Web Audio fallback if playback fails.
 */
export function playFaaaahSound() {
  if (isMutedGlobal) return;
  const audio = getFaaaahAudio();
  if (audio) {
    try {
      audio.pause();
      audio.currentTime = 0;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          playSynthesizedFaaaahFallback();
        });
      }
      return;
    } catch {
      // Fall through to synthesized fallback
    }
  }
  playSynthesizedFaaaahFallback();
}

function playSynthesizedFaaaahFallback() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1. Breathy "F-" consonant burst using filtered white noise
  const bufferSize = Math.floor(ctx.sampleRate * 0.14);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.setValueAtTime(2400, now);
  noiseFilter.Q.setValueAtTime(1.4, now);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(0.24, now + 0.04);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // 2. Comic vocal "AAAAH!" formant chord (sawtooth through dual vocal-A formant filters)
  const chordFreqs = [220, 277.18, 329.63, 440]; // A major dramatic reveal!
  const formant1 = ctx.createBiquadFilter();
  formant1.type = 'bandpass';
  formant1.frequency.setValueAtTime(750, now + 0.08);
  formant1.Q.setValueAtTime(3.2, now + 0.08);

  const formant2 = ctx.createBiquadFilter();
  formant2.type = 'bandpass';
  formant2.frequency.setValueAtTime(1250, now + 0.08);
  formant2.Q.setValueAtTime(3.5, now + 0.08);

  const masterVoiceGain = ctx.createGain();
  masterVoiceGain.gain.setValueAtTime(0.001, now + 0.07);
  masterVoiceGain.gain.linearRampToValueAtTime(0.32, now + 0.22);
  masterVoiceGain.gain.setValueAtTime(0.28, now + 0.85);
  masterVoiceGain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

  formant1.connect(masterVoiceGain);
  formant2.connect(masterVoiceGain);
  masterVoiceGain.connect(ctx.destination);

  // Gentle comic vibrato LFO
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(5.5, now + 0.2);
  lfoGain.gain.setValueAtTime(6, now + 0.2);
  lfo.connect(lfoGain);
  lfo.start(now + 0.08);
  lfo.stop(now + 1.48);

  chordFreqs.forEach((baseFreq) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq * 0.92, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.24);
    lfoGain.connect(osc.frequency);
    osc.connect(formant1);
    osc.connect(formant2);
    osc.start(now + 0.08);
    osc.stop(now + 1.48);
  });

  // 3. Festive bell sparkles on top
  const sparkles = [880, 1108.73, 1318.51, 1760];
  sparkles.forEach((freq, i) => {
    const bell = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bell.type = 'sine';
    const start = now + 0.16 + i * 0.08;
    bell.frequency.setValueAtTime(freq, start);
    bellGain.gain.setValueAtTime(0.001, start);
    bellGain.gain.linearRampToValueAtTime(0.11, start + 0.02);
    bellGain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
    bell.connect(bellGain);
    bellGain.connect(ctx.destination);
    bell.start(start);
    bell.stop(start + 0.6);
  });
}

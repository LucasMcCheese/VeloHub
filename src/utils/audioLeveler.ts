import { MusicTrack } from '../types';

export const TARGET_RMS = 0.072; // ~ -22.8 dBFS RMS broadcast listening target
export const OUTPUT_HEADROOM = 0.58; // Keeps peaks comfortably below full scale
export const MIN_ADAPTIVE_GAIN = 0.14;
export const MAX_ADAPTIVE_GAIN = 4.0;
export const SILENCE_RMS_THRESHOLD = 0.0012;

const CORS_ENABLED_HOSTS = new Set([
  'audio.ncs.io',
  'cdn.jsdelivr.net',
  'stream.nightride.fm',
  'radio.plaza.one',
  'api.audius.co',
]);

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Known hosts that return Access-Control-Allow-Origin headers when requested
 * with crossOrigin="anonymous", plus local blob: files.
 */
export function supportsWebAudioCors(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('blob:')) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (CORS_ENABLED_HOSTS.has(host)) return true;
    if (host.endsWith('.audius.co') || host.endsWith('.jsdelivr.net')) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Perceptual volume slider curve so mid-range slider values feel balanced
 * instead of jumping straight to maximum loudness.
 */
export function perceptualVolumeGain(sliderValue: number): number {
  return Math.pow(clamp(sliderValue, 0, 1), 1.7);
}

/**
 * Source- and genre-calibrated initial pre-gain so hot tracks never blast
 * during the first moments before adaptive RMS tracking locks in.
 */
export function getInitialTrackGain(
  track: Pick<MusicTrack, 'category' | 'subgenre' | 'url'>
): number {
  const sub = (track.subgenre || '').toLowerCase();

  if (track.category === 'NCS') {
    if (/dubstep|trap|drum|hardstyle|glitch|electro/.test(sub)) return 0.36;
    return 0.44;
  }

  if (track.category === 'Game OSTs') {
    if (/geometry dash|fnf|arcade/.test(sub)) return 0.42;
    return 0.50;
  }

  if (track.category === 'Live Radio') {
    return 0.46;
  }

  if (track.category === 'Lofi & Focus') {
    if (track.url.includes('mcclassic') || /ambient/.test(sub)) return 1.45;
    return 0.62;
  }

  if (track.category === 'Indie & Hip-Hop') {
    return 0.85;
  }

  if (track.category === 'Royalty-Free') {
    if (/electronic|rock|pop|horror|hip-hop|disco/.test(sub)) return 0.32;
    if (/classical|ambient|acoustic|blues/.test(sub)) return 0.45;
    return 0.38;
  }

  return 0.48;
}

/**
 * Final volume applied to non-CORS <audio> elements that bypass Web Audio.
 */
export function computeDirectPlaybackVolume(
  sliderValue: number,
  muted: boolean,
  track: Pick<MusicTrack, 'category' | 'subgenre' | 'url'>,
  autoLevelEnabled: boolean
): number {
  if (muted) return 0;
  const cleanSlider = clamp(sliderValue, 0, 1);
  if (!autoLevelEnabled) return cleanSlider;
  return clamp(perceptualVolumeGain(cleanSlider) * OUTPUT_HEADROOM * getInitialTrackGain(track), 0, 1);
}

/**
 * Pure adaptive RMS loudness step:
 * - Ignores digital silence so noise floors aren't boosted during pauses/intros.
 * - Reacts quickly (~150ms) to loud drops so ears are never blasted.
 * - Recovers gently (~1.5s) on quiet passages without audible pumping.
 */
export function computeAdaptiveGainStep(
  currentGain: number,
  rms: number,
  targetRms: number = TARGET_RMS
): number {
  if (!Number.isFinite(rms) || rms < SILENCE_RMS_THRESHOLD) {
    return clamp(currentGain, MIN_ADAPTIVE_GAIN, MAX_ADAPTIVE_GAIN);
  }
  const desired = clamp(currentGain * (targetRms / rms), MIN_ADAPTIVE_GAIN, MAX_ADAPTIVE_GAIN);
  const alpha = desired < currentGain ? 0.35 : 0.04;
  return clamp(currentGain + (desired - currentGain) * alpha, MIN_ADAPTIVE_GAIN, MAX_ADAPTIVE_GAIN);
}

export interface LevelerSnapshot {
  currentGain: number;
  currentRms: number;
  attached: boolean;
}

/**
 * Browser Web Audio mastering chain:
 * Source -> PreGain (Adaptive AGC) -> Analyser -> Broadcast Compressor ->
 * Brickwall Peak Limiter -> Headroom Trim -> Perceptual Master Gain -> Output
 */
export class WebAudioLeveler {
  private ctx: AudioContext | null = null;
  private preGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private headroomGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private sampleBuffer: Float32Array<ArrayBuffer> | null = null;
  private timerId: number | null = null;

  private currentGain = 0.5;
  private currentRms = 0;
  private autoLevelEnabled = true;
  private sliderVolume = 0.55;
  private muted = false;
  private attachedElement: HTMLAudioElement | null = null;

  ensureAttached(audioEl: HTMLAudioElement): boolean {
    if (this.attachedElement === audioEl && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return true;
    }

    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);
      const preGain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.78;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 14;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.22;

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.08;

      const headroomGain = ctx.createGain();
      headroomGain.gain.value = OUTPUT_HEADROOM;

      const masterGain = ctx.createGain();
      masterGain.gain.value = perceptualVolumeGain(this.sliderVolume);

      source
        .connect(preGain)
        .connect(analyser)
        .connect(compressor)
        .connect(limiter)
        .connect(headroomGain)
        .connect(masterGain)
        .connect(ctx.destination);

      this.ctx = ctx;
      this.preGain = preGain;
      this.analyser = analyser;
      this.compressor = compressor;
      this.limiter = limiter;
      this.headroomGain = headroomGain;
      this.masterGain = masterGain;
      this.sampleBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      this.attachedElement = audioEl;

      this.applyModes();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  resetForTrack(track: Pick<MusicTrack, 'category' | 'subgenre' | 'url'>): void {
    this.currentGain = this.autoLevelEnabled ? getInitialTrackGain(track) : 1;
    this.currentRms = 0;
    if (this.ctx && this.preGain) {
      this.preGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.preGain.gain.setValueAtTime(this.currentGain, this.ctx.currentTime);
    }
  }

  configure(options: { sliderVolume: number; muted: boolean; autoLevelEnabled: boolean }): void {
    this.sliderVolume = clamp(options.sliderVolume, 0, 1);
    this.muted = options.muted;
    this.autoLevelEnabled = options.autoLevelEnabled;
    this.applyModes();
  }

  setTrackingActive(active: boolean): void {
    if (active && this.timerId === null && typeof window !== 'undefined') {
      this.timerId = window.setInterval(() => this.sampleAndAdjust(), 60);
    } else if (!active && this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  getSnapshot(): LevelerSnapshot {
    return {
      currentGain: Number(this.currentGain.toFixed(3)),
      currentRms: Number(this.currentRms.toFixed(4)),
      attached: this.attachedElement !== null,
    };
  }

  getFrequencyBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 1024;
  }

  readVisualizerSamples(
    freqOut: Uint8Array<ArrayBuffer>,
    waveOut: Float32Array<ArrayBuffer>
  ): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(freqOut);
    this.analyser.getFloatTimeDomainData(waveOut);
    return true;
  }

  dispose(): void {
    this.setTrackingActive(false);
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.attachedElement = null;
  }

  private applyModes(): void {
    if (!this.ctx || !this.masterGain || !this.headroomGain || !this.compressor || !this.limiter || !this.preGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const outputLevel = this.muted
      ? 0
      : this.autoLevelEnabled
        ? perceptualVolumeGain(this.sliderVolume)
        : this.sliderVolume;

    this.masterGain.gain.setTargetAtTime(outputLevel, now, 0.02);
    this.headroomGain.gain.setTargetAtTime(this.autoLevelEnabled ? OUTPUT_HEADROOM : 1, now, 0.03);

    if (this.autoLevelEnabled) {
      this.compressor.threshold.setValueAtTime(-20, now);
      this.compressor.ratio.setValueAtTime(6, now);
      this.limiter.threshold.setValueAtTime(-3, now);
      this.limiter.ratio.setValueAtTime(20, now);
    } else {
      this.compressor.threshold.setValueAtTime(0, now);
      this.compressor.ratio.setValueAtTime(1, now);
      this.limiter.threshold.setValueAtTime(0, now);
      this.limiter.ratio.setValueAtTime(1, now);
      this.currentGain = 1;
      this.preGain.gain.setTargetAtTime(1, now, 0.03);
    }
  }

  private sampleAndAdjust(): void {
    if (!this.autoLevelEnabled || !this.analyser || !this.sampleBuffer || !this.ctx || !this.preGain) {
      return;
    }
    this.analyser.getFloatTimeDomainData(this.sampleBuffer);
    let sumSq = 0;
    for (let i = 0; i < this.sampleBuffer.length; i++) {
      const s = this.sampleBuffer[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / this.sampleBuffer.length);
    this.currentRms = rms;
    const nextGain = computeAdaptiveGainStep(this.currentGain, rms, TARGET_RMS);
    if (nextGain !== this.currentGain) {
      this.currentGain = nextGain;
      this.preGain.gain.setTargetAtTime(nextGain, this.ctx.currentTime, 0.05);
    }
  }
}

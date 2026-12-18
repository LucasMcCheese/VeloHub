import React, { useEffect, useRef } from 'react';
import { VisualizerMode } from '../types';
import { hexToRgba } from '../data/themes';
import { WebAudioLeveler } from '../utils/audioLeveler';

interface AudioVisualizerProps {
  leveler: WebAudioLeveler | null;
  isPlaying: boolean;
  isCorsAudio: boolean;
  mode: VisualizerMode;
  reduceMotion?: boolean;
  compact?: boolean;
  className?: string;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  leveler,
  isPlaying,
  isCorsAudio,
  mode,
  reduceMotion = false,
  compact = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedBarsRef = useRef<Float32Array>(new Float32Array(64));
  const peakHoldRef = useRef<Float32Array>(new Float32Array(64));
  const freqBufRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const waveBufRef = useRef<Float32Array<ArrayBuffer> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId: number | null = null;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);

    const drawFrame = (timeMs: number) => {
      if (width <= 0 || height <= 0) return;

      const styles = getComputedStyle(document.documentElement);
      const accentHex = styles.getPropertyValue('--accent').trim() || '#F59E0B';
      const borderColor = styles.getPropertyValue('--border-subtle').trim() || 'rgba(255,255,255,0.08)';
      const mutedColor = styles.getPropertyValue('--text-muted').trim() || '#6C7689';

      ctx.clearRect(0, 0, width, height);

      // Subtle reference line(s) matching studio surface style
      if (!compact) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const midY = mode === 'spectrum' ? height - 1 : Math.round(height / 2) + 0.5;
        ctx.moveTo(0, midY);
        ctx.lineTo(width, midY);
        ctx.stroke();
      }

      const barCount = compact ? 18 : mode === 'mirror' ? 44 : 48;
      const smoothed = smoothedBarsRef.current;
      const peaks = peakHoldRef.current;

      const binCount = leveler?.getFrequencyBinCount() ?? 1024;
      if (!freqBufRef.current || freqBufRef.current.length !== binCount) {
        freqBufRef.current = new Uint8Array(new ArrayBuffer(binCount));
      }
      if (!waveBufRef.current || waveBufRef.current.length !== binCount * 2) {
        waveBufRef.current = new Float32Array(new ArrayBuffer(binCount * 2 * 4));
      }

      const hasLiveData =
        isPlaying &&
        isCorsAudio &&
        Boolean(leveler?.readVisualizerSamples(freqBufRef.current, waveBufRef.current));

      const t = timeMs * 0.001;
      const freq = freqBufRef.current;
      const wave = waveBufRef.current;

      if (mode === 'waveform' && !compact) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = accentHex;
        ctx.beginPath();

        const points = 128;
        for (let i = 0; i < points; i++) {
          const x = (i / (points - 1)) * width;
          let sample = 0;
          if (!isPlaying) {
            sample = 0;
          } else if (reduceMotion) {
            sample = Math.sin((i / points) * Math.PI * 4) * 0.25;
          } else if (hasLiveData) {
            const idx = Math.min(wave.length - 1, Math.floor((i / points) * wave.length));
            sample = wave[idx] * 2.1;
          } else {
            // Smooth ambient fallback for non-CORS streams
            const norm = i / points;
            sample =
              (Math.sin(norm * 14 + t * 5.2) * 0.34 +
                Math.sin(norm * 29 - t * 3.7) * 0.2 +
                Math.cos(norm * 7 + t * 2.1) * 0.22) *
              Math.sin(norm * Math.PI);
          }
          const clamped = Math.max(-0.92, Math.min(0.92, sample));
          const y = height * 0.5 - clamped * (height * 0.42);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Subtle accent wash beneath waveform
        ctx.lineTo(width, height * 0.5);
        ctx.lineTo(0, height * 0.5);
        ctx.closePath();
        ctx.fillStyle = hexToRgba(accentHex, 0.12);
        ctx.fill();
      } else {
        // Spectrum or Mirror bar analyzer
        const usableBins = Math.floor(binCount * 0.62);
        const gap = compact ? 2 : 3;
        const barW = Math.max(2, (width - gap * (barCount - 1)) / barCount);

        for (let i = 0; i < barCount; i++) {
          let target = 0;
          if (!isPlaying) {
            target = 0;
          } else if (reduceMotion) {
            target = 0.2 + 0.35 * Math.abs(Math.sin(i * 0.45));
          } else if (hasLiveData) {
            // Log-like frequency distribution emphasizing bass/mids evenly
            const startRatio = Math.pow(i / barCount, 1.35);
            const endRatio = Math.pow((i + 1) / barCount, 1.35);
            const startIdx = Math.floor(startRatio * usableBins);
            const endIdx = Math.max(startIdx + 1, Math.floor(endRatio * usableBins));
            let peak = 0;
            for (let b = startIdx; b < endIdx && b < freq.length; b++) {
              if (freq[b] > peak) peak = freq[b];
            }
            target = Math.min(1, (peak / 255) * 1.18);
          } else {
            // Envelope-driven synthetic spectrum for non-CORS streams
            const phase = t * 4.4;
            const envelope =
              0.42 +
              0.28 * Math.sin(phase + i * 0.37) +
              0.22 * Math.cos(phase * 1.63 - i * 0.21);
            const taper = 1 - (i / barCount) * 0.38;
            target = Math.max(0.08, Math.min(0.95, envelope * taper));
          }

          const attack = target > smoothed[i] ? 0.45 : 0.16;
          smoothed[i] = smoothed[i] + (target - smoothed[i]) * attack;
          const level = smoothed[i];

          if (level > peaks[i]) {
            peaks[i] = level;
          } else {
            peaks[i] = Math.max(level, peaks[i] - 0.008);
          }

          const x = i * (barW + gap);
          const minBarH = isPlaying ? 3 : 2;

          if (mode === 'mirror' && !compact) {
            const halfH = Math.max(minBarH / 2, level * (height * 0.45));
            const centerY = height / 2;
            ctx.fillStyle = hexToRgba(accentHex, isPlaying ? 0.85 : 0.25);
            ctx.fillRect(x, centerY - halfH, barW, halfH * 2);

            if (isPlaying && peaks[i] > 0.04) {
              const peakOffset = peaks[i] * (height * 0.45);
              ctx.fillStyle = accentHex;
              ctx.fillRect(x, centerY - peakOffset - 1.5, barW, 1.5);
              ctx.fillRect(x, centerY + peakOffset, barW, 1.5);
            }
          } else {
            const barH = Math.max(minBarH, level * (height - (compact ? 2 : 8)));
            const y = height - barH;
            ctx.fillStyle = isPlaying
              ? hexToRgba(accentHex, compact ? 0.88 : 0.3 + level * 0.65)
              : hexToRgba(mutedColor, 0.25);
            ctx.fillRect(x, y, barW, barH);

            if (!compact && isPlaying && peaks[i] > 0.04) {
              const peakY = Math.max(1, height - peaks[i] * (height - 8) - 2);
              ctx.fillStyle = accentHex;
              ctx.fillRect(x, peakY, barW, 2);
            }
          }
        }
      }
    };

    if (reduceMotion || !isPlaying) {
      drawFrame(performance.now());
      return () => {
        observer?.disconnect();
      };
    }

    let running = true;
    const loop = (ts: number) => {
      if (!running) return;
      drawFrame(ts);
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      running = false;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [leveler, isPlaying, isCorsAudio, mode, reduceMotion, compact]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Audio frequency visualizer"
      className={`block w-full ${className}`}
    />
  );
};

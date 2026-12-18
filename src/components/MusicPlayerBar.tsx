import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MusicTrack, VisualizerMode } from '../types';
import { formatSessionClock } from '../utils/storage';
import {
  computeDirectPlaybackVolume,
  supportsWebAudioCors,
  WebAudioLeveler,
} from '../utils/audioLeveler';
import { AudioVisualizer } from './AudioVisualizer';

interface MusicPlayerBarProps {
  track: MusicTrack | null;
  isPlaying: boolean;
  isFavorite: boolean;
  shuffle: boolean;
  repeatOne: boolean;
  volume: number;
  autoLevelAudio: boolean;
  pausedByPanic: boolean;
  queueCount: number;
  queueOpen: boolean;
  visualizerMode: VisualizerMode;
  reduceMotion?: boolean;
  levelerRef: React.MutableRefObject<WebAudioLeveler | null>;
  onCorsModeChange: (isCors: boolean) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleFavorite: (trackId: string) => void;
  onVolumeChange: (vol: number) => void;
  onToggleQueue: () => void;
  onOpenMusicHub: () => void;
  onClosePlayer: () => void;
}

export const MusicPlayerBar: React.FC<MusicPlayerBarProps> = ({
  track,
  isPlaying,
  isFavorite,
  shuffle,
  repeatOne,
  volume,
  autoLevelAudio,
  pausedByPanic,
  queueCount,
  queueOpen,
  visualizerMode,
  reduceMotion = false,
  levelerRef,
  onCorsModeChange,
  onTogglePlay,
  onPrev,
  onNext,
  onToggleShuffle,
  onToggleRepeat,
  onToggleFavorite,
  onVolumeChange,
  onToggleQueue,
  onOpenMusicHub,
  onClosePlayer,
}) => {
  const corsAudioRef = useRef<HTMLAudioElement | null>(null);
  const directAudioRef = useRef<HTMLAudioElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [corsFallbackTrackId, setCorsFallbackTrackId] = useState<string | null>(null);

  const useCors = Boolean(
    track && supportsWebAudioCors(track.url) && corsFallbackTrackId !== track.id
  );

  useEffect(() => {
    onCorsModeChange(useCors);
  }, [useCors, onCorsModeChange]);

  // Clean up Web Audio context on unmount
  useEffect(() => {
    return () => {
      levelerRef.current?.dispose();
      levelerRef.current = null;
    };
  }, [levelerRef]);

  // Load new track onto the appropriate <audio> element (CORS Web Audio vs direct)
  useEffect(() => {
    const corsEl = corsAudioRef.current;
    const directEl = directAudioRef.current;
    if (!corsEl || !directEl) return;

    setCurrentTime(0);
    setDuration(0);
    setAudioError(false);

    const stopEl = (el: HTMLAudioElement) => {
      el.pause();
      el.removeAttribute('src');
      el.load();
    };

    if (!track) {
      stopEl(corsEl);
      stopEl(directEl);
      levelerRef.current?.setTrackingActive(false);
      return;
    }

    const activeEl = useCors ? corsEl : directEl;
    const inactiveEl = useCors ? directEl : corsEl;
    stopEl(inactiveEl);

    if (useCors) {
      if (!levelerRef.current) {
        levelerRef.current = new WebAudioLeveler();
      }
      const attached = levelerRef.current.ensureAttached(corsEl);
      if (attached) {
        corsEl.volume = 1;
        levelerRef.current.configure({
          sliderVolume: volume,
          muted,
          autoLevelEnabled: autoLevelAudio,
        });
        levelerRef.current.resetForTrack(track);
      } else {
        corsEl.volume = computeDirectPlaybackVolume(volume, muted, track, autoLevelAudio);
      }
    } else {
      levelerRef.current?.setTrackingActive(false);
      directEl.volume = computeDirectPlaybackVolume(volume, muted, track, autoLevelAudio);
    }

    activeEl.src = track.url;
    activeEl.load();

    if (isPlaying && !pausedByPanic) {
      activeEl.play().catch(() => {
        // Browser autoplay guard or transient stream error
      });
      levelerRef.current?.setTrackingActive(useCors);
    }
  }, [track?.id, track?.url, useCors]);

  // Sync play/pause & panic pause immediately
  useEffect(() => {
    const corsEl = corsAudioRef.current;
    const directEl = directAudioRef.current;
    if (!corsEl || !directEl) return;

    if (pausedByPanic || !isPlaying || !track) {
      corsEl.pause();
      directEl.pause();
      levelerRef.current?.setTrackingActive(false);
      return;
    }

    const activeEl = useCors ? corsEl : directEl;
    if (useCors) {
      levelerRef.current?.ensureAttached(corsEl);
    }
    activeEl.play().catch(() => {
      setAudioError(true);
    });
    levelerRef.current?.setTrackingActive(useCors);
  }, [isPlaying, pausedByPanic, track, useCors, levelerRef]);

  // Sync volume, mute, and auto-leveler toggle without restarting track
  useEffect(() => {
    if (useCors) {
      levelerRef.current?.configure({
        sliderVolume: volume,
        muted,
        autoLevelEnabled: autoLevelAudio,
      });
    } else if (directAudioRef.current && track) {
      directAudioRef.current.volume = computeDirectPlaybackVolume(
        volume,
        muted,
        track,
        autoLevelAudio
      );
    }
  }, [volume, muted, autoLevelAudio, useCors, track, levelerRef]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setCurrentTime(val);
    const activeEl = useCors ? corsAudioRef.current : directAudioRef.current;
    if (activeEl) {
      activeEl.currentTime = val;
    }
  };

  const handleTimeUpdate = (el: HTMLAudioElement, isCorsEl: boolean) => {
    if (isCorsEl !== useCors) return;
    setCurrentTime(el.currentTime);
    if (barRef.current && isCorsEl && levelerRef.current) {
      const snap = levelerRef.current.getSnapshot();
      barRef.current.setAttribute('data-leveler-gain', String(snap.currentGain));
      barRef.current.setAttribute('data-leveler-rms', String(snap.currentRms));
    }
  };

  const handleMetadata = (el: HTMLAudioElement, isCorsEl: boolean) => {
    if (isCorsEl !== useCors) return;
    if (Number.isFinite(el.duration)) {
      setDuration(el.duration);
    }
  };

  return (
    <>
      {/* Permanently mounted audio elements so Web Audio MediaElementAudioSourceNode never breaks across track switches or panic mode */}
      <audio
        ref={corsAudioRef}
        crossOrigin="anonymous"
        preload="none"
        className="hidden"
        aria-hidden="true"
        loop={Boolean(track && repeatOne && !track.isLive)}
        onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget, true)}
        onLoadedMetadata={(e) => handleMetadata(e.currentTarget, true)}
        onEnded={() => {
          if (useCors && !repeatOne) onNext();
        }}
        onError={() => {
          if (track && useCors) {
            if (corsFallbackTrackId !== track.id) {
              setCorsFallbackTrackId(track.id);
            } else {
              setAudioError(true);
            }
          }
        }}
      />
      <audio
        ref={directAudioRef}
        preload="none"
        className="hidden"
        aria-hidden="true"
        loop={Boolean(track && repeatOne && !track.isLive)}
        onTimeUpdate={(e) => handleTimeUpdate(e.currentTarget, false)}
        onLoadedMetadata={(e) => handleMetadata(e.currentTarget, false)}
        onEnded={() => {
          if (!useCors && !repeatOne) onNext();
        }}
        onError={() => {
          if (track && !useCors) {
            setAudioError(true);
          }
        }}
      />

      {track && !pausedByPanic && (
        <div
          ref={barRef}
          data-testid="music-player-bar"
          data-audio-mode={useCors ? 'web-audio' : 'direct'}
          data-leveler-enabled={String(autoLevelAudio)}
          className="sticky bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-[58px] flex items-center justify-between gap-3 sm:gap-5">
            {/* Track Info + Compact Mini Visualizer */}
            <div className="flex items-center gap-3 min-w-0 flex-1 max-w-[300px]">
              <button
                type="button"
                onClick={onOpenMusicHub}
                aria-label="Open Music Studio"
                className="vh-control w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] flex items-center justify-center text-[var(--accent)] shrink-0"
              >
                <Disc3
                  className={`w-4 h-4 ${isPlaying && !audioError ? 'animate-spin' : ''}`}
                  style={{ animationDuration: '4s' }}
                />
              </button>
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={onOpenMusicHub}
                  className="block text-left text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate hover:text-[var(--accent)] transition-colors max-w-full"
                >
                  {track.title}
                </button>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {audioError ? 'Stream unavailable — try Next' : track.artist}
                </p>
              </div>
              <div className="hidden xl:block w-16 h-6 shrink-0">
                <AudioVisualizer
                  leveler={levelerRef.current}
                  isPlaying={isPlaying && !audioError}
                  isCorsAudio={useCors}
                  mode={visualizerMode}
                  reduceMotion={reduceMotion}
                  compact
                  className="h-6"
                />
              </div>
              <button
                type="button"
                onClick={() => onToggleFavorite(track.id)}
                aria-label={isFavorite ? `Unfavorite ${track.title}` : `Favorite ${track.title}`}
                className={`vh-control hidden sm:inline-flex p-1.5 rounded-md shrink-0 ${
                  isFavorite
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Heart className="w-3.5 h-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
            </div>

            {/* Transport + Progress */}
            <div className="flex items-center gap-2 sm:gap-3 flex-1 justify-center max-w-md">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                aria-pressed={shuffle}
                className={`vh-control hidden md:inline-flex p-1.5 rounded-md ${
                  shuffle
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous track"
                className="vh-control p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause music' : 'Play music'}
                className="vh-control w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center hover:opacity-90 shrink-0"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Next track"
                className="vh-control p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleRepeat}
                aria-label="Toggle repeat track"
                aria-pressed={repeatOne}
                className={`vh-control hidden md:inline-flex p-1.5 rounded-md ${
                  repeatOne
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>

              <div className="hidden lg:flex items-center gap-2 flex-1 min-w-[140px]">
                {track.isLive ? (
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)] truncate">
                    24/7 Live Stream
                  </span>
                ) : (
                  <>
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)] w-9 text-right">
                      {formatSessionClock(currentTime)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={duration > 0 ? duration : 100}
                      value={duration > 0 ? Math.min(currentTime, duration) : 0}
                      onChange={handleSeek}
                      aria-label="Seek track position"
                      className="w-full h-1 accent-[var(--accent)] cursor-pointer"
                    />
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)] w-9">
                      {duration > 0 ? formatSessionClock(duration) : '--:--'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Volume, Queue & Dismiss */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleQueue}
                aria-label="Toggle playback queue"
                aria-expanded={queueOpen}
                className={`vh-control inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                  queueOpen
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <ListMusic className="w-3.5 h-3.5" />
                <span className="hidden sm:inline font-mono-num">
                  Queue{queueCount > 0 ? ` (${queueCount})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="vh-control hidden sm:inline-flex p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setMuted(false);
                  onVolumeChange(Number(e.target.value));
                }}
                aria-label="Volume"
                className="hidden md:block w-20 h-1 accent-[var(--accent)] cursor-pointer"
              />
              <button
                type="button"
                onClick={onClosePlayer}
                aria-label="Close music bar"
                className="vh-control p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

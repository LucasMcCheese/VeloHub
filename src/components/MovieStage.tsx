import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Heart, Maximize2, Pause, Play, RefreshCw } from 'lucide-react';
import { MovieItem } from '../types';

interface MovieStageProps {
  movie: MovieItem;
  isFavorite: boolean;
  externalPaused: boolean;
  onExit: () => void;
  onToggleFavorite: (movieId: string) => void;
}

export const MovieStage: React.FC<MovieStageProps> = ({
  movie,
  isFavorite,
  externalPaused,
  onExit,
  onToggleFavorite,
}) => {
  const [mirrorIndex, setMirrorIndex] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const playerViewportRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const effectivePaused = manualPaused || externalPaused;
  const activeMirror = movie.mirrors[mirrorIndex] ?? movie.mirrors[0];

  useEffect(() => {
    setMirrorIndex(0);
    setReloadNonce(0);
    setManualPaused(false);
  }, [movie.id]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === playerViewportRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (effectivePaused) {
      v.pause();
    }
  }, [effectivePaused]);

  const handleFullscreen = () => {
    if (!playerViewportRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      playerViewportRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      data-testid="movie-stage"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
    >
      <div className="px-4 sm:px-6 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] leading-tight truncate">
              {movie.title}
            </h1>
            <p className="text-xs text-[var(--text-muted)] font-mono-num truncate">
              {movie.year} · {movie.genre} · {movie.director} · {movie.runtimeMinutes}m
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {movie.mirrors.length > 1 && (
            <select
              value={mirrorIndex}
              onChange={(e) => setMirrorIndex(Number(e.target.value))}
              aria-label="Select movie stream source"
              className="px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              {movie.mirrors.map((m, idx) => (
                <option key={`${m.label}-${idx}`} value={idx}>
                  Stream {idx + 1}: {m.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setManualPaused((p) => !p)}
            aria-label={manualPaused ? 'Resume screening' : 'Pause screening'}
            className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            {manualPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            aria-label="Reload stream"
            className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(movie.id)}
            aria-label={isFavorite ? 'Remove favorite movie' : 'Add favorite movie'}
            className={`p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ${
              isFavorite ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
            }`}
          >
            <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter full fullscreen'}
            title="Full Fullscreen"
            className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Video Player Surface (Fullscreen target: edge-to-edge without HUD or footer) */}
      <div
        ref={playerViewportRef}
        data-testid="movie-fullscreen-viewport"
        className={
          isFullscreen
            ? 'relative w-screen h-screen bg-black overflow-hidden'
            : 'relative w-full bg-[#05070D] aspect-video max-h-[72vh]'
        }
      >
        {effectivePaused ? (
          <div className="w-full h-full min-h-[360px] flex flex-col items-center justify-center gap-3 text-center px-6">
            <Pause className="w-6 h-6 text-[var(--accent)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">Screening Paused</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Click Resume above to continue watching {movie.title}.
            </p>
          </div>
        ) : activeMirror?.mode === 'video-mp4' ? (
          <video
            key={`${movie.id}-${mirrorIndex}-${reloadNonce}`}
            ref={videoRef}
            data-testid="movie-video"
            src={activeMirror.url}
            poster={movie.posterUrl}
            controls
            autoPlay
            playsInline
            onError={() => {
              if (mirrorIndex + 1 < movie.mirrors.length) {
                setMirrorIndex(mirrorIndex + 1);
              }
            }}
            className="block w-full h-full bg-black"
          />
        ) : (
          <iframe
            key={`${movie.id}-${mirrorIndex}-${reloadNonce}`}
            data-testid="movie-frame"
            src={activeMirror?.url}
            title={movie.title}
            allowFullScreen
            className="block w-full h-full border-0 bg-black"
          />
        )}
      </div>

      <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <p className="line-clamp-2 max-w-2xl">{movie.description}</p>
        <span className="font-mono-num text-[var(--text-muted)] shrink-0">
          Source: {activeMirror?.label}
        </span>
      </div>
    </div>
  );
};

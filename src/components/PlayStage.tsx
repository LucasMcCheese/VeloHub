import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bug, Heart, Maximize2, Pause, Play, RefreshCw } from 'lucide-react';
import { GameFolder, GameItem } from '../types';
import { OnlineGamePlayer } from './OnlineGamePlayer';
import { DebugPanel } from './DebugPanel';
import { GameFolderPicker } from './GameFolderPicker';
import { formatPlaytime, formatSessionClock } from '../utils/storage';

interface PlayStageProps {
  game: GameItem;
  isFavorite: boolean;
  totalGamePlaytime: number;
  externalPaused: boolean;
  autoSwitchMirrors: boolean;
  folders: GameFolder[];
  onExit: () => void;
  onToggleFavorite: (gameId: string) => void;
  onToggleFolder: (folderId: string, gameId: string) => void;
  onCreateFolder: (name: string, colorHex?: string, initialGameIds?: string[]) => void;
  onTickSecond: (gameId: string) => void;
}

export const PlayStage: React.FC<PlayStageProps> = ({
  game,
  isFavorite,
  totalGamePlaytime,
  externalPaused,
  autoSwitchMirrors,
  folders,
  onExit,
  onToggleFavorite,
  onToggleFolder,
  onCreateFolder,
  onTickSecond,
}) => {
  const [mirrorIndex, setMirrorIndex] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [sessionSec, setSessionSec] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const playerViewportRef = useRef<HTMLDivElement | null>(null);

  const effectivePaused = manualPaused || externalPaused;

  useEffect(() => {
    setMirrorIndex(0);
    setReloadNonce(0);
    setSessionSec(0);
    setManualPaused(false);
    document.body.dataset.state = 'playing';
    return () => {
      delete document.body.dataset.state;
    };
  }, [game.id]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === playerViewportRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (effectivePaused) return;
    const id = setInterval(() => {
      setSessionSec((s) => s + 1);
      onTickSecond(game.id);
    }, 1000);
    return () => clearInterval(id);
  }, [effectivePaused, game.id, onTickSecond]);

  const handleFullscreen = () => {
    if (!playerViewportRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      playerViewportRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const activeMirror = game.mirrors[mirrorIndex] ?? game.mirrors[0];

  return (
    <div
      data-testid="play-stage"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
    >
      {/* Compact Stage HUD */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="vh-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] leading-tight truncate">
              {game.title}
            </h1>
            <p className="text-xs text-[var(--text-muted)] font-mono-num truncate">
              {game.genre} · {game.author || activeMirror?.label} · Total {formatPlaytime(totalGamePlaytime)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {game.mirrors.length > 1 && (
            <select
              value={mirrorIndex}
              onChange={(e) => setMirrorIndex(Number(e.target.value))}
              aria-label="Select mirror source"
              className="px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            >
              {game.mirrors.map((m, idx) => (
                <option key={`${m.label}-${idx}`} value={idx}>
                  Mirror {idx + 1}: {m.label}
                </option>
              ))}
            </select>
          )}

          <div className="hidden sm:flex items-center gap-2 text-xs font-mono-num px-2">
            <span className="text-[var(--text-muted)]">SESSION</span>
            <strong className="text-sm text-[var(--text-primary)]">
              {formatSessionClock(sessionSec)}
            </strong>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setManualPaused((p) => !p)}
              aria-label={manualPaused ? 'Resume game' : 'Pause game'}
              title={manualPaused ? 'Resume' : 'Pause & Mute Frame'}
              className="vh-control p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)]"
            >
              {manualPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              aria-label="Reload game frame"
              title="Reload frame"
              className="vh-control p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)]"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <GameFolderPicker
              gameId={game.id}
              gameTitle={game.title}
              folders={folders}
              align="right"
              buttonClassName={`vh-control p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)] ${
                folders.some((f) => f.gameIds.includes(game.id))
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-primary)]'
              }`}
              onToggleFolder={onToggleFolder}
              onCreateFolder={onCreateFolder}
            />
            <button
              type="button"
              onClick={() => onToggleFavorite(game.id)}
              aria-label={isFavorite ? 'Remove favorite' : 'Add favorite'}
              className={`vh-control p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)] ${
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
              className="vh-control p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)]"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDebugOpen((open) => !open)}
              aria-expanded={debugOpen}
              aria-label={debugOpen ? 'Close diagnostics panel' : 'Open diagnostics panel'}
              title="Built-in Diagnostics"
              data-testid="debug-toggle"
              className={`vh-control inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium hover:bg-[var(--bg-surface-hover)] ${
                debugOpen
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Bug className="w-3.5 h-3.5" />
              Debug
            </button>
          </div>
        </div>
      </div>

      {debugOpen && <DebugPanel onClose={() => setDebugOpen(false)} />}

      {/* Main Online Game Frame (Fullscreen target: edge-to-edge without HUD or footer) */}
      <div
        ref={playerViewportRef}
        data-testid="game-fullscreen-viewport"
        className={
          isFullscreen
            ? 'w-screen h-screen bg-black flex flex-col overflow-hidden'
            : 'w-full flex-1 flex flex-col bg-[#05070b]'
        }
      >
        <OnlineGamePlayer
          game={game}
          mirrorIndex={mirrorIndex}
          reloadNonce={reloadNonce}
          paused={effectivePaused}
          autoSwitchMirrors={autoSwitchMirrors}
          onSwitchMirror={(nextIdx) => setMirrorIndex(nextIdx)}
          onRetry={() => setReloadNonce((n) => n + 1)}
        />
      </div>

      {/* Footer Info */}
      <div className="px-6 py-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span>Source: {activeMirror?.label ?? 'Mirror'} ({game.mirrors.length} available)</span>
        <span className="font-mono-num text-[var(--text-muted)]">
          {autoSwitchMirrors
            ? 'Blocked on your network? Mirrors auto-switch or choose another node above'
            : 'Auto-switch disabled · Choose another mirror node above if blocked'}
        </span>
      </div>
    </div>
  );
};

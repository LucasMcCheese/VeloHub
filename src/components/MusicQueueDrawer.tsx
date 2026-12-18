import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ListMusic,
  Pause,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { MusicTrack } from '../types';

interface MusicQueueDrawerProps {
  isOpen: boolean;
  allTracks: MusicTrack[];
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  manualQueueIds: string[];
  contextTrackIds: string[];
  activeContextLabel: string;
  onClose: () => void;
  onPlayTrack: (track: MusicTrack) => void;
  onMoveQueueItem: (index: number, direction: -1 | 1) => void;
  onRemoveQueueItem: (index: number) => void;
  onClearQueue: () => void;
  onSaveQueueAsPlaylist: (name: string, trackIds: string[]) => void;
}

export const MusicQueueDrawer: React.FC<MusicQueueDrawerProps> = ({
  isOpen,
  allTracks,
  currentTrack,
  isPlaying,
  manualQueueIds,
  contextTrackIds,
  activeContextLabel,
  onClose,
  onPlayTrack,
  onMoveQueueItem,
  onRemoveQueueItem,
  onClearQueue,
  onSaveQueueAsPlaylist,
}) => {
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [playlistName, setPlaylistName] = useState('');

  const trackById = useMemo(() => {
    const map = new Map<string, MusicTrack>();
    for (const t of allTracks) map.set(t.id, t);
    return map;
  }, [allTracks]);

  const queuedTracks = useMemo(
    () =>
      manualQueueIds
        .map((id, idx) => ({ track: trackById.get(id), index: idx }))
        .filter((entry): entry is { track: MusicTrack; index: number } => Boolean(entry.track)),
    [manualQueueIds, trackById]
  );

  const upcomingContextTracks = useMemo(() => {
    const pool =
      contextTrackIds.length > 0
        ? contextTrackIds
            .map((id) => trackById.get(id))
            .filter((t): t is MusicTrack => Boolean(t))
        : allTracks;
    if (!currentTrack) return pool.slice(0, 12);
    const curIdx = pool.findIndex((t) => t.id === currentTrack.id);
    if (curIdx === -1) return pool.slice(0, 12);
    const rotated = [...pool.slice(curIdx + 1), ...pool.slice(0, curIdx)];
    return rotated.slice(0, 12);
  }, [allTracks, contextTrackIds, currentTrack, trackById]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = playlistName.trim();
    if (!clean) return;
    const combinedIds = [
      ...(currentTrack ? [currentTrack.id] : []),
      ...queuedTracks.map((q) => q.track.id),
    ];
    if (combinedIds.length === 0) return;
    onSaveQueueAsPlaylist(clean, combinedIds);
    setPlaylistName('');
    setSavingPlaylist(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Playback Queue"
      data-testid="music-queue-drawer"
      className="fixed inset-x-0 bottom-[62px] z-40 px-3 sm:px-6 pointer-events-none"
    >
      <div className="max-w-[1280px] mx-auto flex justify-end">
        <div className="vh-menu-pop pointer-events-auto w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] shadow-2xl overflow-hidden flex flex-col max-h-[70vh]">
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <ListMusic className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  Up Next Queue
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] truncate font-mono-num">
                  {queuedTracks.length} queued · Context: {activeContextLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {(queuedTracks.length > 0 || currentTrack) && (
                <button
                  type="button"
                  onClick={() => setSavingPlaylist((v) => !v)}
                  className="vh-control inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                >
                  <Plus className="w-3 h-3" />
                  Save Playlist
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close queue drawer"
                className="vh-control p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {savingPlaylist && (
            <form
              onSubmit={handleSave}
              className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center gap-2"
            >
              <input
                type="text"
                value={playlistName}
                onChange={(e) => setPlaylistName(e.target.value)}
                placeholder="New playlist name..."
                aria-label="Playlist name from queue"
                autoFocus
                className="flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="vh-control px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
              >
                Save
              </button>
            </form>
          )}

          {/* Scrollable Body */}
          <div className="overflow-y-auto p-3 space-y-4">
            {/* Now Playing */}
            {currentTrack && (
              <div className="space-y-1.5">
                <p className="px-1 text-[11px] font-medium text-[var(--text-muted)]">
                  Now Playing
                </p>
                <div className="px-3 py-2.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {currentTrack.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">
                      {currentTrack.artist} · {currentTrack.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayTrack(currentTrack)}
                    aria-label={isPlaying ? 'Pause current track' : 'Play current track'}
                    className="vh-control w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                  </button>
                </div>
              </div>
            )}

            {/* Manual Up Next Queue */}
            <div className="space-y-1.5">
              <div className="px-1 flex items-center justify-between">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Up Next ({queuedTracks.length})
                </p>
                {queuedTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearQueue}
                    className="text-[11px] text-rose-400 hover:underline"
                  >
                    Clear Queue
                  </button>
                )}
              </div>

              {queuedTracks.length === 0 ? (
                <p className="px-3 py-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
                  Queue is empty. Use "Play Next" or "+ Queue" on any track to line songs up here.
                </p>
              ) : (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] divide-y divide-[var(--border-subtle)]">
                  {queuedTracks.map(({ track, index }, pos) => (
                    <div
                      key={`${track.id}-${index}`}
                      className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--bg-surface-hover)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveQueueItem(index);
                          onPlayTrack(track);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {track.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {track.artist}
                        </p>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={pos === 0}
                          onClick={() => onMoveQueueItem(index, -1)}
                          aria-label={`Move ${track.title} up in queue`}
                          className="vh-control p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={pos === queuedTracks.length - 1}
                          onClick={() => onMoveQueueItem(index, 1)}
                          aria-label={`Move ${track.title} down in queue`}
                          className="vh-control p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveQueueItem(index)}
                          aria-label={`Remove ${track.title} from queue`}
                          className="vh-control p-1 rounded text-[var(--text-muted)] hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming from active context */}
            {upcomingContextTracks.length > 0 && (
              <div className="space-y-1.5">
                <p className="px-1 text-[11px] font-medium text-[var(--text-muted)]">
                  Next from {activeContextLabel}
                </p>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] divide-y divide-[var(--border-subtle)]">
                  {upcomingContextTracks.map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => onPlayTrack(track)}
                      className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[var(--bg-surface-hover)]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {track.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {track.artist}
                        </p>
                      </div>
                      <Play className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  AudioWaveform,
  Check,
  Disc3,
  Edit3,
  FolderPlus,
  Heart,
  Headphones,
  ListMusic,
  ListPlus,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MusicPlaylist, MusicTrack, VisualizerMode } from '../types';
import {
  filterMusicTracks,
  MUSIC_CATEGORIES,
  MusicFilterCategory,
} from '../data/musicCatalog';
import { WebAudioLeveler } from '../utils/audioLeveler';
import { AudioVisualizer } from './AudioVisualizer';

interface MusicViewProps {
  tracks: MusicTrack[];
  playlists: MusicPlaylist[];
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  isCorsAudio: boolean;
  favoriteTrackIds: string[];
  manualQueueCount: number;
  visualizerMode: VisualizerMode;
  reduceMotion: boolean;
  levelerRef: React.MutableRefObject<WebAudioLeveler | null>;
  onChangeVisualizerMode: (mode: VisualizerMode) => void;
  onPlayTrack: (track: MusicTrack, contextTrackIds?: string[], contextLabel?: string) => void;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onPlayPlaylist: (playlist: MusicPlaylist, shuffleStart?: boolean) => void;
  onPlayNextInQueue: (track: MusicTrack) => void;
  onAddToQueue: (track: MusicTrack) => void;
  onToggleQueueDrawer: () => void;
  onToggleFavoriteTrack: (trackId: string) => void;
  onAddCustomTrack: (track: MusicTrack) => void;
  onCreatePlaylist: (name: string, initialTrackIds?: string[]) => MusicPlaylist | null;
  onRenamePlaylist: (playlistId: string, name: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
  onMoveTrackInPlaylist: (playlistId: string, index: number, direction: -1 | 1) => void;
}

const PAGE_SIZE = 50;

const VISUALIZER_MODES: { id: VisualizerMode; label: string }[] = [
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'waveform', label: 'Waveform' },
  { id: 'mirror', label: 'Mirror' },
];

export const MusicView: React.FC<MusicViewProps> = ({
  tracks,
  playlists,
  currentTrack,
  isPlaying,
  isCorsAudio,
  favoriteTrackIds,
  manualQueueCount,
  visualizerMode,
  reduceMotion,
  levelerRef,
  onChangeVisualizerMode,
  onPlayTrack,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onPlayPlaylist,
  onPlayNextInQueue,
  onAddToQueue,
  onToggleQueueDrawer,
  onToggleFavoriteTrack,
  onAddCustomTrack,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onToggleTrackInPlaylist,
  onMoveTrackInPlaylist,
}) => {
  const [category, setCategory] = useState<MusicFilterCategory>('All');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [showAddForm, setShowAddForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customArtist, setCustomArtist] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [formError, setFormError] = useState('');

  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [renamingPlaylistId, setRenamingPlaylistId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState<string | null>(null);
  const [inlinePlaylistName, setInlinePlaylistName] = useState('');
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setPlaylistMenuTrackId(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const trackById = useMemo(() => {
    const map = new Map<string, MusicTrack>();
    for (const t of tracks) map.set(t.id, t);
    return map;
  }, [tracks]);

  const activePlaylist = useMemo(
    () => (selectedPlaylistId ? playlists.find((p) => p.id === selectedPlaylistId) ?? null : null),
    [playlists, selectedPlaylistId]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: tracks.length,
      Favorites: favoriteTrackIds.length,
    };
    for (const c of MUSIC_CATEGORIES) counts[c] = 0;
    for (const t of tracks) {
      counts[t.category] = (counts[t.category] ?? 0) + 1;
    }
    return counts;
  }, [tracks, favoriteTrackIds.length]);

  const deferredSearch = useDeferredValue(search);

  const visibleTracks = useMemo(() => {
    if (activePlaylist) {
      const playlistTracks = activePlaylist.trackIds
        .map((id) => trackById.get(id))
        .filter((t): t is MusicTrack => Boolean(t));
      return deferredSearch.trim()
        ? filterMusicTracks(playlistTracks, 'All', deferredSearch, favoriteTrackIds)
        : playlistTracks;
    }
    return filterMusicTracks(tracks, category, deferredSearch, favoriteTrackIds);
  }, [activePlaylist, trackById, tracks, category, deferredSearch, favoriteTrackIds]);

  const contextTrackIds = useMemo(() => visibleTracks.map((t) => t.id), [visibleTracks]);
  const activeContextLabel = activePlaylist ? activePlaylist.name : category;

  const totalPages = Math.max(1, Math.ceil(visibleTracks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedTracks = useMemo(
    () => visibleTracks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [visibleTracks, safePage]
  );

  const featuredHighlights = useMemo(() => {
    const ncsHit =
      tracks.find((t) => t.category === 'NCS' && /on & on/i.test(t.title)) ??
      tracks.find((t) => t.category === 'NCS');
    const radioHit = tracks.find((t) => t.category === 'Live Radio');
    const lofiHit = tracks.find((t) => t.category === 'Lofi & Focus');
    return [
      ncsHit ? { track: ncsHit, kicker: 'NCS Anthem', icon: 'disc' as const } : null,
      radioHit ? { track: radioHit, kicker: '24/7 Live Radio', icon: 'radio' as const } : null,
      lofiHit ? { track: lofiHit, kicker: 'Lofi Study Focus', icon: 'headphones' as const } : null,
    ].filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [tracks]);

  const handleCategoryChange = (next: MusicFilterCategory) => {
    setSelectedPlaylistId(null);
    setCategory(next);
    setPage(1);
  };

  const handleSelectPlaylist = (playlistId: string) => {
    setSelectedPlaylistId(playlistId);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = onCreatePlaylist(newPlaylistName, currentTrack ? [currentTrack.id] : []);
    if (created) {
      setNewPlaylistName('');
      setCreatingPlaylist(false);
      setSelectedPlaylistId(created.id);
      setPage(1);
    }
  };

  const handleRenameSubmit = (e: React.FormEvent, playlistId: string) => {
    e.preventDefault();
    onRenamePlaylist(playlistId, renameDraft);
    setRenamingPlaylistId(null);
    setRenameDraft('');
  };

  const handleAddUrlTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customTitle.trim();
    const url = customUrl.trim();
    if (!title || !url) {
      setFormError('Enter both a track title and an audio stream or MP3 URL.');
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      setFormError('Audio URL must start with http:// or https://.');
      return;
    }
    const next: MusicTrack = {
      id: `custom-${Date.now()}`,
      title,
      artist: customArtist.trim() || 'Custom Audio',
      category: 'Custom',
      subgenre: 'Stream',
      url,
      isLive: !/\.(mp3|ogg|wav|m4a)(\?|$)/i.test(url),
    };
    onAddCustomTrack(next);
    onPlayTrack(next, [next.id], 'Custom');
    setCustomTitle('');
    setCustomArtist('');
    setCustomUrl('');
    setFormError('');
    setShowAddForm(false);
    handleCategoryChange('Custom');
  };

  const handleLocalFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    let firstAdded: MusicTrack | null = null;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const objectUrl = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '');
      const track: MusicTrack = {
        id: `local-${Date.now()}-${i}`,
        title: cleanName,
        artist: 'Local File',
        category: 'Custom',
        subgenre: 'Local MP3',
        url: objectUrl,
        isLive: false,
      };
      onAddCustomTrack(track);
      if (!firstAdded) firstAdded = track;
    }
    if (firstAdded) {
      onPlayTrack(firstAdded);
      handleCategoryChange('Custom');
      setShowAddForm(false);
    }
    e.target.value = '';
  };

  const filterTabs: MusicFilterCategory[] = ['All', ...MUSIC_CATEGORIES, 'Favorites'];
  const rangeStart = visibleTracks.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, visibleTracks.length);

  return (
    <div className="space-y-7" ref={menuContainerRef}>
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Music Studio
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] font-mono-num">
            {tracks.length.toLocaleString()} tracks · {playlists.length} playlists · keeps playing while you game
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search NCS, artists, genres"
              aria-label="Search music"
              className="w-full pl-9 pr-8 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                aria-label="Clear music search"
                className="vh-control absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleQueueDrawer}
            className="vh-control inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
          >
            <ListMusic className="w-3.5 h-3.5 text-[var(--accent)]" />
            Queue ({manualQueueCount})
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="vh-control inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Audio
          </button>
        </div>
      </div>

      {/* Live Audio Visualizer & Studio Deck */}
      <section
        data-testid="music-visualizer-deck"
        className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--accent)] shrink-0">
              <AudioWaveform className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-mono-num text-[var(--text-muted)] truncate">
                {currentTrack
                  ? `${isPlaying ? 'NOW PLAYING' : 'PAUSED'} · ${
                      isCorsAudio ? 'Web Audio FFT' : 'Ambient Stream'
                    }`
                  : 'AUDIO VISUALIZER READY'}
              </p>
              <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] truncate">
                {currentTrack ? `${currentTrack.title} — ${currentTrack.artist}` : 'Pick a track or station to start'}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              {VISUALIZER_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeVisualizerMode(m.id)}
                  className={`vh-control px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    visualizerMode === m.id
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {currentTrack ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onPrevTrack}
                  aria-label="Studio previous track"
                  className="vh-control p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Studio pause' : 'Studio play'}
                  className="vh-control p-2 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={onNextTrack}
                  aria-label="Studio next track"
                  className="vh-control p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              tracks[0] && (
                <button
                  type="button"
                  onClick={() => onPlayTrack(tracks[0], contextTrackIds, activeContextLabel)}
                  className="vh-control inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
                >
                  <Play className="w-3.5 h-3.5" fill="currentColor" />
                  Start Listening
                </button>
              )
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 overflow-hidden">
          <AudioVisualizer
            leveler={levelerRef.current}
            isPlaying={Boolean(currentTrack && isPlaying)}
            isCorsAudio={isCorsAudio}
            mode={visualizerMode}
            reduceMotion={reduceMotion}
            className="h-24 sm:h-28"
          />
        </div>
      </section>

      {/* Custom Audio / Local MP3 Drawer */}
      {showAddForm && (
        <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Load Local MP3 or Custom Stream URL
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Add MP3, WAV, or OGG files from your computer or paste a direct audio stream link.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              Choose Local Files
              <input
                type="file"
                accept="audio/*"
                multiple
                onChange={handleLocalFiles}
                className="hidden"
              />
            </label>
          </div>

          <form onSubmit={handleAddUrlTrack} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Track title"
              aria-label="Custom track title"
              className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={customArtist}
              onChange={(e) => setCustomArtist(e.target.value)}
              placeholder="Artist (optional)"
              aria-label="Custom artist"
              className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            />
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://.../song.mp3"
              aria-label="Custom audio URL"
              className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="vh-control px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
            >
              Add & Play
            </button>
          </form>
          {formError && <p className="text-xs text-rose-400">{formError}</p>}
        </section>
      )}

      {/* Custom Playlists Bar */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Your Playlists
            </h2>
            <span className="text-xs font-mono-num text-[var(--text-muted)]">
              ({playlists.length})
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCreatingPlaylist((v) => !v)}
            className="vh-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
            New Playlist
          </button>
        </div>

        {creatingPlaylist && (
          <form onSubmit={handleCreatePlaylistSubmit} className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Playlist name (e.g. Late Night Grind)"
              aria-label="New playlist name"
              autoFocus
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="vh-control px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingPlaylist(false);
                setNewPlaylistName('');
              }}
              className="vh-control px-3 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </form>
        )}

        {playlists.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Create custom playlists to group favorite NCS tracks, game OSTs, or local files.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {playlists.map((pl) => {
              const active = selectedPlaylistId === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => handleSelectPlaylist(pl.id)}
                  className={`vh-control inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{pl.name}</span>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {pl.trackIds.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Playlist Controls Header */}
      {activePlaylist && (
        <section className="rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {renamingPlaylistId === activePlaylist.id ? (
            <form
              onSubmit={(e) => handleRenameSubmit(e, activePlaylist.id)}
              className="flex flex-wrap items-center gap-2 flex-1"
            >
              <input
                type="text"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                aria-label="Rename playlist"
                autoFocus
                className="px-3 py-1.5 rounded-lg text-sm bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                className="vh-control px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Save Name
              </button>
              <button
                type="button"
                onClick={() => setRenamingPlaylistId(null)}
                className="vh-control px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="min-w-0">
              <p className="text-[11px] font-mono-num text-[var(--accent)]">CUSTOM PLAYLIST</p>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)] truncate">
                {activePlaylist.name} ({visibleTracks.length})
              </h2>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={visibleTracks.length === 0}
              onClick={() => onPlayPlaylist(activePlaylist, false)}
              className="vh-control inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" fill="currentColor" />
              Play Playlist
            </button>
            <button
              type="button"
              disabled={visibleTracks.length === 0}
              onClick={() => onPlayPlaylist(activePlaylist, true)}
              className="vh-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40"
            >
              <Shuffle className="w-3.5 h-3.5 text-[var(--accent)]" />
              Shuffle
            </button>
            <button
              type="button"
              onClick={() => {
                setRenamingPlaylistId(activePlaylist.id);
                setRenameDraft(activePlaylist.name);
              }}
              aria-label="Rename playlist"
              className="vh-control p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const delId = activePlaylist.id;
                setSelectedPlaylistId(null);
                onDeletePlaylist(delId);
              }}
              aria-label="Delete playlist"
              className="vh-control p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Quick Featured Picks (shown on All without search & outside playlists) */}
      {!activePlaylist && category === 'All' && !search && featuredHighlights.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {featuredHighlights.map(({ track, kicker, icon }) => {
            const active = currentTrack?.id === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onPlayTrack(track, contextTrackIds, activeContextLabel)}
                className={`vh-surface-card vh-surface-card-interactive text-left p-4 rounded-xl border flex items-center justify-between gap-4 ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {kicker}
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-[var(--text-primary)] truncate">
                    {track.title}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {track.artist}
                  </p>
                </div>
                <span className="w-9 h-9 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent)] shrink-0">
                  {active && isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : icon === 'radio' ? (
                    <Radio className="w-4 h-4" />
                  ) : icon === 'headphones' ? (
                    <Headphones className="w-4 h-4" />
                  ) : (
                    <Disc3 className="w-4 h-4" />
                  )}
                </span>
              </button>
            );
          })}
        </section>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto md:flex-wrap pb-1">
        {filterTabs.map((tab) => {
          const active = !activePlaylist && category === tab;
          const count = categoryCounts[tab] ?? 0;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => handleCategoryChange(tab)}
              className={`vh-control px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 font-mono-num ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold hover:opacity-90'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              {tab} ({count.toLocaleString()})
            </button>
          );
        })}
      </div>

      {/* Track List */}
      {pagedTracks.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {activePlaylist
              ? `No tracks in "${activePlaylist.name}" yet`
              : category === 'Favorites'
                ? 'No favorite tracks yet'
                : category === 'Custom'
                  ? 'No custom audio added yet'
                  : 'No matching tracks found'}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {activePlaylist
              ? 'Switch to All tracks and click the playlist icon on any song to add it here.'
              : category === 'Custom'
                ? 'Click Add Audio above to load local MP3 files or paste a direct stream link.'
                : 'Try another search term or switch back to All tracks.'}
          </p>
        </div>
      ) : (
        <>
          <div
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]"
            data-testid="music-track-list"
          >
            {pagedTracks.map((track, idx) => {
              const active = currentTrack?.id === track.id;
              const fav = favoriteTrackIds.includes(track.id);
              const absoluteNum = (safePage - 1) * PAGE_SIZE + idx + 1;
              const metaParts = [
                track.artist,
                track.category,
                track.subgenre && track.subgenre !== track.category ? track.subgenre : null,
                track.isLive ? 'Live Stream' : null,
              ].filter(Boolean);

              const playlistIndex = activePlaylist
                ? activePlaylist.trackIds.indexOf(track.id)
                : -1;
              const menuOpen = playlistMenuTrackId === track.id;

              return (
                <div
                  key={track.id}
                  className={`relative px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                    active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onPlayTrack(track, contextTrackIds, activeContextLabel)}
                      aria-label={active && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                      className={`vh-control w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90'
                          : 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      {active && isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 ml-0.5" />
                      )}
                    </button>

                    <span className="hidden sm:inline-block w-9 text-xs font-mono-num text-[var(--text-muted)] text-right shrink-0">
                      {String(absoluteNum).padStart(2, '0')}
                    </span>

                    <button
                      type="button"
                      onClick={() => onPlayTrack(track, contextTrackIds, activeContextLabel)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p
                        className={`text-sm font-medium truncate ${
                          active ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {metaParts.join(' · ')}
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    {activePlaylist && !deferredSearch.trim() && playlistIndex >= 0 && (
                      <>
                        <button
                          type="button"
                          disabled={playlistIndex === 0}
                          onClick={() => onMoveTrackInPlaylist(activePlaylist.id, playlistIndex, -1)}
                          aria-label={`Move ${track.title} up`}
                          className="vh-control p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={playlistIndex === activePlaylist.trackIds.length - 1}
                          onClick={() => onMoveTrackInPlaylist(activePlaylist.id, playlistIndex, 1)}
                          aria-label={`Move ${track.title} down`}
                          className="vh-control p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onPlayNextInQueue(track)}
                      title="Play Next"
                      aria-label={`Play ${track.title} next`}
                      className="vh-control hidden sm:inline-flex px-2 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] whitespace-nowrap"
                    >
                      Play Next
                    </button>

                    <button
                      type="button"
                      onClick={() => onAddToQueue(track)}
                      title="Add to Queue"
                      aria-label={`Add ${track.title} to queue`}
                      className="vh-control p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <ListPlus className="w-4 h-4" />
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setPlaylistMenuTrackId(menuOpen ? null : track.id);
                          setInlinePlaylistName('');
                        }}
                        title="Add to Playlist"
                        aria-label={`Add ${track.title} to playlist`}
                        className={`vh-control p-1.5 rounded-md ${
                          menuOpen
                            ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <FolderPlus className="w-4 h-4" />
                      </button>

                      {menuOpen && (
                        <div className="vh-menu-pop absolute right-0 top-9 z-40 w-60 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] shadow-2xl p-2 space-y-1.5">
                          <p className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                            Save to Playlist
                          </p>
                          {playlists.length > 0 && (
                            <div className="max-h-40 overflow-y-auto space-y-0.5">
                              {playlists.map((pl) => {
                                const inPl = pl.trackIds.includes(track.id);
                                return (
                                  <button
                                    key={pl.id}
                                    type="button"
                                    onClick={() => onToggleTrackInPlaylist(pl.id, track.id)}
                                    className="vh-control w-full px-2 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)]"
                                  >
                                    <span className="truncate">{pl.name}</span>
                                    {inPl && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const created = onCreatePlaylist(inlinePlaylistName, [track.id]);
                              if (created) {
                                setInlinePlaylistName('');
                                setPlaylistMenuTrackId(null);
                              }
                            }}
                            className="pt-1.5 border-t border-[var(--border-subtle)] flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={inlinePlaylistName}
                              onChange={(e) => setInlinePlaylistName(e.target.value)}
                              placeholder="New playlist..."
                              aria-label="Create playlist for track"
                              className="flex-1 min-w-0 px-2 py-1 rounded-md text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                            />
                            <button
                              type="submit"
                              className="vh-control px-2 py-1 rounded-md text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
                            >
                              Add
                            </button>
                          </form>
                        </div>
                      )}
                    </div>

                    {activePlaylist && (
                      <button
                        type="button"
                        onClick={() => onToggleTrackInPlaylist(activePlaylist.id, track.id)}
                        title="Remove from playlist"
                        aria-label={`Remove ${track.title} from ${activePlaylist.name}`}
                        className="vh-control p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleFavoriteTrack(track.id)}
                      aria-label={fav ? `Remove ${track.title} from favorite music` : `Add ${track.title} to favorite music`}
                      aria-pressed={fav}
                      className={`vh-control p-1.5 rounded-md ${
                        fav
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={fav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)]">
              <span className="text-xs text-[var(--text-muted)] font-mono-num">
                Showing {rangeStart.toLocaleString()}–{rangeEnd.toLocaleString()} of {visibleTracks.length.toLocaleString()} tracks · Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="vh-control px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40 hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)]"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="vh-control px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40 hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)]"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

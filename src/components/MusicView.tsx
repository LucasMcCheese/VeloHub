import React, { useDeferredValue, useMemo, useState } from 'react';
import { Disc3, Heart, Headphones, Pause, Play, Plus, Radio, Search, Upload, X } from 'lucide-react';
import { MusicTrack } from '../types';
import {
  filterMusicTracks,
  MUSIC_CATEGORIES,
  MusicFilterCategory,
} from '../data/musicCatalog';

interface MusicViewProps {
  tracks: MusicTrack[];
  currentTrackId: string | null;
  isPlaying: boolean;
  favoriteTrackIds: string[];
  onPlayTrack: (track: MusicTrack) => void;
  onToggleFavoriteTrack: (trackId: string) => void;
  onAddCustomTrack: (track: MusicTrack) => void;
}

const PAGE_SIZE = 50;

export const MusicView: React.FC<MusicViewProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  favoriteTrackIds,
  onPlayTrack,
  onToggleFavoriteTrack,
  onAddCustomTrack,
}) => {
  const [category, setCategory] = useState<MusicFilterCategory>('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAddForm, setShowAddForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customArtist, setCustomArtist] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [formError, setFormError] = useState('');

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

  const visibleTracks = useMemo(
    () => filterMusicTracks(tracks, category, deferredSearch, favoriteTrackIds),
    [tracks, category, deferredSearch, favoriteTrackIds]
  );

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
    setCategory(next);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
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
    onPlayTrack(next);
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
    <div className="space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Music Studio
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] font-mono-num">
            {tracks.length.toLocaleString()} NCS, royalty-free, indie, OST & radio tracks · keeps playing while you game
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-72">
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
            onClick={() => setShowAddForm((s) => !s)}
            className="vh-control inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Audio
          </button>
        </div>
      </div>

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

      {/* Quick Featured Picks (shown on All without search) */}
      {category === 'All' && !search && featuredHighlights.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {featuredHighlights.map(({ track, kicker, icon }) => {
            const active = currentTrackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onPlayTrack(track)}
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
          const active = category === tab;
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
            {category === 'Favorites'
              ? 'No favorite tracks yet'
              : category === 'Custom'
                ? 'No custom audio added yet'
                : 'No matching tracks found'}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {category === 'Custom'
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
              const active = currentTrackId === track.id;
              const fav = favoriteTrackIds.includes(track.id);
              const absoluteNum = (safePage - 1) * PAGE_SIZE + idx + 1;
              const metaParts = [
                track.artist,
                track.category,
                track.subgenre && track.subgenre !== track.category ? track.subgenre : null,
                track.isLive ? 'Live Stream' : null,
              ].filter(Boolean);

              return (
                <div
                  key={track.id}
                  className={`px-4 py-3 flex items-center justify-between gap-4 transition-colors ${
                    active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onPlayTrack(track)}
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
                      onClick={() => onPlayTrack(track)}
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

                  <div className="flex items-center gap-2 shrink-0">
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

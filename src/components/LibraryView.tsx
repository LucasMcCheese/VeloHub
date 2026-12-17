import React, { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { CardDensity, GameItem, MusicTrack, PlayerProgress } from '../types';
import { GAME_BY_ID } from '../data/catalog';
import { GameCard } from './GameCard';
import { formatPlaytime, getTotalPlaytime } from '../utils/storage';

interface LibraryViewProps {
  progress: PlayerProgress;
  musicTracks: MusicTrack[];
  currentTrackId: string | null;
  isMusicPlaying: boolean;
  cardDensity: CardDensity;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
  onPlayTrack: (track: MusicTrack) => void;
  onBrowseCatalog: () => void;
  onBrowseMusic: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  progress,
  musicTracks,
  currentTrackId,
  isMusicPlaying,
  cardDensity,
  onPlay,
  onToggleFavorite,
  onPlayTrack,
  onBrowseCatalog,
  onBrowseMusic,
}) => {
  const [tab, setTab] = useState<'favorites' | 'recent'>('favorites');

  const ids = tab === 'favorites' ? progress.favorites : progress.recentIds;
  const games = ids.map((id) => GAME_BY_ID[id]).filter((g): g is GameItem => Boolean(g));

  const favTrackIds = progress.favoriteTracks ?? [];
  const favTracks = favTrackIds
    .map((id) => musicTracks.find((t) => t.id === id))
    .filter((t): t is MusicTrack => Boolean(t));

  const totalSeconds = getTotalPlaytime(progress);
  const totalSessions = Object.values(progress.playCounts).reduce((a, b) => a + b, 0);

  const gridClass =
    cardDensity === 'compact'
      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4';

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Your Library
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] font-mono-num">
            {progress.favorites.length} games · {favTracks.length} tracks · {formatPlaytime(totalSeconds)} logged · {totalSessions} sessions
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`vh-control px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'favorites'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            Favorites ({progress.favorites.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('recent')}
            className={`vh-control px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === 'recent'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            Recent ({progress.recentIds.length})
          </button>
        </div>
      </div>

      {/* Games Section */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {tab === 'favorites' ? 'Favorite Games' : 'Recently Played Games'}
          </h2>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
          >
            Explore Games
          </button>
        </div>

        {games.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-2.5">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {tab === 'favorites' ? 'No favorite games yet' : 'No recently played games'}
            </p>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              {tab === 'favorites'
                ? 'Tap the heart icon on any game card or inside the play stage to pin titles here.'
                : 'Launch any game from the catalog to automatically track your session history and playtime.'}
            </p>
          </div>
        ) : (
          <div className={gridClass}>
            {games.map((game, idx) => (
              <GameCard
                key={game.id}
                game={game}
                isFavorite={progress.favorites.includes(game.id)}
                playtimeSeconds={progress.playtimeByGame[game.id] ?? 0}
                cardDensity={cardDensity}
                staggerIndex={idx}
                onPlay={onPlay}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        )}
      </section>

      {/* Saved Music Section */}
      {tab === 'favorites' && (
        <section className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Saved Music Tracks
            </h2>
            <button
              type="button"
              onClick={onBrowseMusic}
              className="vh-control text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
            >
              Open Music Studio
            </button>
          </div>

          {favTracks.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Heart any radio station or song in Music Studio to save it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {favTracks.map((track) => {
                const active = currentTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onPlayTrack(track)}
                    className={`vh-surface-card vh-surface-card-interactive p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {track.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {track.artist} · {track.subgenre && track.subgenre !== track.category ? `${track.category} · ${track.subgenre}` : track.category}
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent)] shrink-0">
                      {active && isMusicPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Film, Heart, Pause, Play } from 'lucide-react';
import { CardDensity, GameItem, MovieItem, MusicTrack, PlayerProgress } from '../types';
import { GAME_BY_ID } from '../data/catalog';
import { MOVIE_BY_ID } from '../data/movieCatalog';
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
  onWatchMovie: (movie: MovieItem) => void;
  onToggleFavoriteMovie: (movieId: string) => void;
  onPlayTrack: (track: MusicTrack) => void;
  onBrowseCatalog: () => void;
  onBrowseMovies: () => void;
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
  onWatchMovie,
  onToggleFavoriteMovie,
  onPlayTrack,
  onBrowseCatalog,
  onBrowseMovies,
  onBrowseMusic,
}) => {
  const [tab, setTab] = useState<'favorites' | 'recent'>('favorites');
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});

  const ids = tab === 'favorites' ? progress.favorites : progress.recentIds;
  const games = ids.map((id) => GAME_BY_ID[id]).filter((g): g is GameItem => Boolean(g));

  const favMovieIds = progress.favoriteMovies ?? [];
  const recentMovieIds = progress.recentMovieIds ?? [];
  const movieIds = tab === 'favorites' ? favMovieIds : recentMovieIds;
  const movies = movieIds.map((id) => MOVIE_BY_ID[id]).filter((m): m is MovieItem => Boolean(m));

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
            {progress.favorites.length} games · {favMovieIds.length} movies · {favTracks.length} tracks · {formatPlaytime(totalSeconds)} logged · {totalSessions} sessions
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'favorites'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Favorites ({progress.favorites.length + favMovieIds.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('recent')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'recent'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Recent ({progress.recentIds.length + recentMovieIds.length})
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
            {games.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                isFavorite={progress.favorites.includes(game.id)}
                playtimeSeconds={progress.playtimeByGame[game.id] ?? 0}
                cardDensity={cardDensity}
                onPlay={onPlay}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        )}
      </section>

      {/* Movies Section */}
      <section className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {tab === 'favorites' ? 'Saved Movies' : 'Recently Watched Movies'}
          </h2>
          <button
            type="button"
            onClick={onBrowseMovies}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
          >
            Open Movies
          </button>
        </div>

        {movies.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            {tab === 'favorites'
              ? 'Heart any film in Cinema & Movies to bookmark it here.'
              : 'Films you watch will appear here for quick resuming.'}
          </p>
        ) : (
          <div className={gridClass}>
            {movies.map((movie) => {
              const isFav = favMovieIds.includes(movie.id);
              const showPoster = Boolean(movie.posterUrl) && !failedPosters[movie.id];
              return (
                <article
                  key={movie.id}
                  className={`group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] ${
                    cardDensity === 'compact' ? 'p-2.5' : 'p-3.5'
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onWatchMovie(movie)}
                      className="w-full text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    >
                      <div className="relative w-full aspect-[16/10] rounded-lg overflow-hidden bg-[#070A14] border border-white/5">
                        {showPoster ? (
                          <img
                            src={movie.posterUrl}
                            alt={`${movie.title} poster`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedPosters((prev) => ({ ...prev, [movie.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[var(--bg-elevated)]">
                            <Film className="w-5 h-5 text-[var(--accent)]" />
                          </div>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-sm font-semibold text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--accent)]">
                        {movie.title}
                      </h3>
                    </button>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)] font-mono-num truncate">
                      {movie.year} · {movie.genre} · {movie.runtimeMinutes}m
                    </p>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onWatchMovie(movie)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Watch
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteMovie(movie.id)}
                      aria-label={isFav ? `Remove ${movie.title} from favorite movies` : `Add ${movie.title} to favorite movies`}
                      className={`p-1.5 rounded-md ${
                        isFav ? 'text-[var(--accent)] bg-[var(--accent-soft)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {tab === 'favorites' && (
        <section className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Saved Music Tracks
            </h2>
            <button
              type="button"
              onClick={onBrowseMusic}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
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
                    className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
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

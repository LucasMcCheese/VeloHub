import React, { useMemo, useState } from 'react';
import { Film, Heart, Play, Search, X } from 'lucide-react';
import { CardDensity, MovieGenre, MovieItem, PlayerProgress } from '../types';
import { filterAndSortMovies, MOVIE_GENRES, MovieSort } from '../data/movieCatalog';

interface MoviesViewProps {
  movies: MovieItem[];
  progress: PlayerProgress;
  cardDensity: CardDensity;
  onWatchMovie: (movie: MovieItem) => void;
  onToggleFavoriteMovie: (movieId: string) => void;
}

const PAGE_SIZE = 36;

export const MoviesView: React.FC<MoviesViewProps> = ({
  movies,
  progress,
  cardDensity,
  onWatchMovie,
  onToggleFavoriteMovie,
}) => {
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<MovieGenre | 'All'>('All');
  const [sort, setSort] = useState<MovieSort>('featured');
  const [page, setPage] = useState(1);
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});

  const favIds = progress.favoriteMovies ?? [];
  const results = useMemo(
    () => filterAndSortMovies(movies, search, genre, sort, favIds),
    [movies, search, genre, sort, favIds]
  );

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = useMemo(
    () => results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [results, safePage]
  );

  const gridClass =
    cardDensity === 'compact'
      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Cinema & Movies
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] font-mono-num">
            {results.length.toLocaleString()} of {movies.length.toLocaleString()} full-length public domain & open cinema films
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search titles, directors, years..."
              aria-label="Search movies"
              className="w-full pl-9 pr-8 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                aria-label="Clear movie search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as MovieSort);
              setPage(1);
            }}
            aria-label="Sort movies"
            className="px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest Year</option>
            <option value="az">Sort: Title A–Z</option>
          </select>
        </div>
      </div>

      {/* Genre Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['All', ...MOVIE_GENRES] as const).map((g) => {
          const active = genre === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGenre(g);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {g}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center space-y-3">
          <p className="text-base font-medium text-[var(--text-primary)]">
            No matching movies found
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setGenre('All');
              setPage(1);
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className={gridClass} data-testid="movies-grid">
            {visible.map((movie) => {
              const isFav = favIds.includes(movie.id);
              const showPoster = Boolean(movie.posterUrl) && !failedPosters[movie.id];
              return (
                <article
                  key={movie.id}
                  className={`group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] hover:-translate-y-0.5 ${
                    cardDensity === 'compact' ? 'p-2.5' : 'p-3.5'
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onWatchMovie(movie)}
                      className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
                      aria-label={`Watch ${movie.title}`}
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
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[var(--bg-elevated)]">
                            <Film className="w-5 h-5 text-[var(--accent)]" />
                            <span className="text-xs font-semibold text-[var(--text-secondary)] px-3 text-center line-clamp-1">
                              {movie.title}
                            </span>
                          </div>
                        )}
                      </div>

                      <h2 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-1 group-hover:text-[var(--accent)] transition-colors">
                        {movie.title}
                      </h2>
                    </button>

                    <p className="mt-1 text-xs text-[var(--text-muted)] font-mono-num truncate">
                      {movie.year} · {movie.genre} · {movie.runtimeMinutes}m
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onWatchMovie(movie)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Watch Now
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteMovie(movie.id)}
                      aria-label={isFav ? `Remove ${movie.title} from favorite movies` : `Add ${movie.title} to favorite movies`}
                      aria-pressed={isFav}
                      className={`p-1.5 rounded-md transition-colors ${
                        isFav
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="pt-4 flex items-center justify-between border-t border-[var(--border-subtle)]">
              <span className="text-xs text-[var(--text-muted)] font-mono-num">
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40 hover:bg-[var(--bg-surface-hover)]"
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
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] disabled:opacity-40 hover:bg-[var(--bg-surface-hover)]"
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

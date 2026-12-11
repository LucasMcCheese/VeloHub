import React, { useState } from 'react';
import { ArrowRight, Film, Heart, Play, Shuffle } from 'lucide-react';
import { CardDensity, GameItem, Genre, MovieItem, PlayerProgress } from '../types';
import { GameCard } from './GameCard';
import { formatPlaytime, getTotalPlaytime } from '../utils/storage';

interface HomeViewProps {
  catalog: GameItem[];
  movies: MovieItem[];
  musicCount: number;
  progress: PlayerProgress;
  cardDensity: CardDensity;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
  onWatchMovie: (movie: MovieItem) => void;
  onToggleFavoriteMovie: (movieId: string) => void;
  onBrowseCatalog: (genre?: Genre | 'All') => void;
  onBrowseMovies: () => void;
}

const BASE = import.meta.env.BASE_URL;

const SPOTLIGHT_COLLECTIONS: {
  title: string;
  subtitle: string;
  genre: Genre;
  image: string;
  alt: string;
}[] = [
  {
    title: 'Action & Platformers',
    subtitle: 'OvO, Stickman Hook, Bowmasters, Temple Run 2, and Friday Night Funkin.',
    genre: 'Platformer',
    image: `${BASE}src/assets/images/spotlight_arcade_vector_1796958013017.jpg`,
    alt: 'Dark anodized aluminum arcade control console with amber indicator',
  },
  {
    title: 'Racing & Velocity',
    subtitle: 'Slope, Drift Hunters, Drive Mad, Smash Karts, and high-speed tracks.',
    genre: 'Racing',
    image: `${BASE}src/assets/images/spotlight_strategy_board_1796958013023.jpg`,
    alt: 'Matte black and brushed brass geometric architectural blocks',
  },
  {
    title: 'Puzzle & Strategy',
    subtitle: 'Block Blast, Cookie Clicker, Papa’s series, 2048, and clean logic games.',
    genre: 'Puzzle',
    image: `${BASE}src/assets/images/spotlight_puzzle_prism_1796958012769.jpg`,
    alt: 'Matte charcoal precision interlocking geometric puzzle cubes',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  catalog,
  movies,
  musicCount,
  progress,
  cardDensity,
  onPlay,
  onToggleFavorite,
  onWatchMovie,
  onToggleFavoriteMovie,
  onBrowseCatalog,
  onBrowseMovies,
}) => {
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});

  const heroGame =
    catalog.find((g) => g.title.toLowerCase() === 'slope') ??
    catalog[0];

  const recentGames = progress.recentIds
    .map((id) => catalog.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g))
    .slice(0, cardDensity === 'compact' ? 5 : 4);

  const starterShelf =
    recentGames.length > 0
      ? recentGames
      : catalog.slice(0, cardDensity === 'compact' ? 10 : 8);

  const recentMovieItems = (progress.recentMovieIds ?? [])
    .map((id) => movies.find((m) => m.id === id))
    .filter((m): m is MovieItem => Boolean(m))
    .slice(0, cardDensity === 'compact' ? 5 : 4);

  const movieShelf =
    recentMovieItems.length > 0
      ? recentMovieItems
      : movies.slice(0, cardDensity === 'compact' ? 5 : 4);

  const favMovies = progress.favoriteMovies ?? [];
  const totalTime = getTotalPlaytime(progress);

  const gameGridClass =
    cardDensity === 'compact'
      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4';

  const launchRandom = () => {
    const pick = catalog[Math.floor(Math.random() * Math.min(catalog.length, 600))];
    if (pick) onPlay(pick);
  };

  return (
    <div className="space-y-11">
      {/* Hero Spotlight */}
      <section className="grid lg:grid-cols-12 gap-0 items-stretch rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[var(--text-muted)] font-mono-num">
              {catalog.length.toLocaleString()} games · {movies.length.toLocaleString()} movies · {musicCount.toLocaleString()} tracks · {formatPlaytime(totalTime)} logged
            </p>
            <h1
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Quiet focus. Instant media.
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Launch over {catalog.length.toLocaleString()} unblocked web games, stream full-length
              movies, play curated music, and sync your library across devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {heroGame && (
              <button
                type="button"
                onClick={() => onPlay(heroGame)}
                data-start="true"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Play {heroGame.title}
              </button>
            )}
            <button
              type="button"
              onClick={() => onBrowseCatalog('All')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors whitespace-nowrap"
            >
              Games
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBrowseMovies}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors whitespace-nowrap"
            >
              <Film className="w-4 h-4 text-[var(--accent)]" />
              Movies
            </button>
            <button
              type="button"
              onClick={launchRandom}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4" />
              Surprise Me
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[220px] lg:min-h-[320px] bg-[#070A14] relative">
          <img
            src={`${BASE}src/assets/images/hero_vertex_spotlight_1796958011853.jpg`}
            alt="Minimalist matte dark architectural geometric blocks with warm rim light"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Continue Playing / Popular Games */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            {recentGames.length > 0 ? 'Continue Playing' : 'Popular Games'}
          </h2>
          <button
            type="button"
            onClick={() => onBrowseCatalog('All')}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
          >
            View all {catalog.length.toLocaleString()}
          </button>
        </div>

        <div className={gameGridClass}>
          {starterShelf.map((game) => (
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
      </section>

      {/* Cinema & Featured Movies */}
      {movieShelf.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              {recentMovieItems.length > 0 ? 'Resume Watching' : 'Featured Movies'}
            </h2>
            <button
              type="button"
              onClick={onBrowseMovies}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
            >
              Browse {movies.length.toLocaleString()} movies
            </button>
          </div>

          <div className={gameGridClass}>
            {movieShelf.map((movie) => {
              const isFav = favMovies.includes(movie.id);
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
                          <div className="w-full h-full flex items-center justify-center bg-[var(--bg-elevated)]">
                            <Film className="w-5 h-5 text-[var(--accent)]" />
                          </div>
                        )}
                      </div>
                      <h3 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-1 group-hover:text-[var(--accent)] transition-colors">
                        {movie.title}
                      </h3>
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
                      aria-label={
                        isFav
                          ? `Remove ${movie.title} from favorite movies`
                          : `Add ${movie.title} to favorite movies`
                      }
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
        </section>
      )}

      {/* Curated Collections */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          Featured Game Collections
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SPOTLIGHT_COLLECTIONS.map((col) => (
            <button
              key={col.genre}
              type="button"
              onClick={() => onBrowseCatalog(col.genre)}
              className="group text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[var(--border-strong)] transition-all duration-150 hover:-translate-y-0.5"
            >
              <div className="h-44 w-full bg-[#070A14] overflow-hidden">
                <img
                  src={col.image}
                  alt={col.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                />
              </div>
              <div className="p-4 space-y-1">
                <h3 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                  {col.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {col.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

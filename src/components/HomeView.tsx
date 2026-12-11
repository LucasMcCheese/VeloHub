import React from 'react';
import { ArrowRight, Play, Shuffle } from 'lucide-react';
import { GameItem, Genre, PlayerProgress } from '../types';
import { GameCard } from './GameCard';
import { formatPlaytime, getTotalPlaytime } from '../utils/storage';

interface HomeViewProps {
  catalog: GameItem[];
  progress: PlayerProgress;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
  onBrowseCatalog: (genre?: Genre | 'All') => void;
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
  progress,
  onPlay,
  onToggleFavorite,
  onBrowseCatalog,
}) => {
  const heroGame =
    catalog.find((g) => g.title.toLowerCase() === 'slope') ??
    catalog[0];

  const recentGames = progress.recentIds
    .map((id) => catalog.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g))
    .slice(0, 4);

  const starterShelf = recentGames.length > 0 ? recentGames : catalog.slice(0, 8);
  const totalTime = getTotalPlaytime(progress);

  const launchRandom = () => {
    const pick = catalog[Math.floor(Math.random() * Math.min(catalog.length, 600))];
    if (pick) onPlay(pick);
  };

  return (
    <div className="space-y-12">
      {/* Hero Spotlight */}
      <section className="grid lg:grid-cols-12 gap-8 items-stretch rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[var(--text-muted)] font-mono-num">
              {catalog.length.toLocaleString()} online games · {formatPlaytime(totalTime)} logged
            </p>
            <h1
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.1]"
              style={{ textWrap: 'balance' }}
            >
              Quiet focus. Instant play.
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Play over {catalog.length.toLocaleString()} unblocked web games with multi-mirror
              redundancy, customizable dark themes, playtime tracking, and instant study cloaking.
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors whitespace-nowrap"
            >
              Browse All {catalog.length.toLocaleString()}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={launchRandom}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4" />
              Surprise Me
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[240px] lg:min-h-[340px] bg-[#090C12] relative">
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
            {recentGames.length > 0 ? 'Continue Playing' : 'Popular Right Now'}
          </h2>
          <button
            type="button"
            onClick={() => onBrowseCatalog('All')}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
          >
            View full catalog
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {starterShelf.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              isFavorite={progress.favorites.includes(game.id)}
              playtimeSeconds={progress.playtimeByGame[game.id] ?? 0}
              onPlay={onPlay}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>

      {/* Curated Collections */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          Featured Collections
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SPOTLIGHT_COLLECTIONS.map((col) => (
            <button
              key={col.genre}
              type="button"
              onClick={() => onBrowseCatalog(col.genre)}
              className="group text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[var(--border-strong)] transition-colors"
            >
              <div className="h-44 w-full bg-[#090C12] overflow-hidden">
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

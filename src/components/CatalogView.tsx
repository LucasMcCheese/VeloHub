import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CardDensity, CatalogSort, GameItem, Genre, PlayerProgress } from '../types';
import { ALL_GENRES, filterAndSortCatalog } from '../data/catalog';
import { GameCard } from './GameCard';

interface CatalogViewProps {
  catalog: GameItem[];
  progress: PlayerProgress;
  initialGenre: Genre | 'All';
  cardDensity: CardDensity;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
}

const PAGE_SIZE = 48;

export const CatalogView: React.FC<CatalogViewProps> = ({
  catalog,
  progress,
  initialGenre,
  cardDensity,
  onPlay,
  onToggleFavorite,
}) => {
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<Genre | 'All'>(initialGenre);
  const [sort, setSort] = useState<CatalogSort>('featured');
  const [page, setPage] = useState(1);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setGenre(initialGenre);
    setPage(1);
  }, [initialGenre]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(
    () => filterAndSortCatalog(catalog, { search, genre, sort }, progress.playCounts),
    [catalog, search, genre, sort, progress.playCounts]
  );

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleGames = useMemo(
    () => results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [results, safePage]
  );

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleGenreChange = (nextGenre: Genre | 'All') => {
    setGenre(nextGenre);
    setPage(1);
  };

  const gridClass =
    cardDensity === 'compact'
      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Game Catalog
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] font-mono-num">
            {results.length.toLocaleString()} of {catalog.length.toLocaleString()} online games ready to launch
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search Slope, OvO, 1v1... ( / )"
              aria-label="Search games"
              className="w-full pl-9 pr-8 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                aria-label="Clear search"
                className="vh-control absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as CatalogSort);
              setPage(1);
            }}
            aria-label="Sort games"
            className="px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="featured">Sort: Popular</option>
            <option value="most-played">Sort: Most Played</option>
            <option value="az">Sort: Title A–Z</option>
          </select>
        </div>
      </div>

      {/* Genre Segmented Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['All', ...ALL_GENRES] as const).map((g) => {
          const active = genre === g;
          return (
            <button
              key={g}
              type="button"
              onClick={() => handleGenreChange(g)}
              className={`vh-control px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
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

      {visibleGames.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center space-y-3">
          <p className="text-base font-medium text-[var(--text-primary)]">
            No matching games found
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Try clearing your search query or switching back to All genres.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setGenre('All');
              setPage(1);
            }}
            className="vh-control px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div key={`${genre}-${sort}-${safePage}`} className={gridClass} data-testid="catalog-grid">
            {visibleGames.map((game, idx) => (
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

import React, { useMemo, useState } from 'react';
import { ArrowRight, Disc3, Headphones, Monitor, Pause, Play, Radio, Shuffle } from 'lucide-react';
import { CardDensity, GameItem, Genre, MusicTrack, PlayerProgress } from '../types';
import { ALL_GENRES } from '../data/catalog';
import { GameCard } from './GameCard';
import { formatPlaytime, getTotalPlaytime } from '../utils/storage';

interface HomeViewProps {
  catalog: GameItem[];
  tracks: MusicTrack[];
  currentTrackId: string | null;
  isMusicPlaying: boolean;
  progress: PlayerProgress;
  cardDensity: CardDensity;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
  onToggleFolder: (folderId: string, gameId: string) => void;
  onCreateFolder: (name: string, colorHex?: string, initialGameIds?: string[]) => void;
  onPlayTrack: (track: MusicTrack) => void;
  onBrowseCatalog: (genre?: Genre | 'All') => void;
  onBrowseMusic: () => void;
  onLaunchVeloOs: () => void;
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

const HOME_GENRE_FILTERS: (Genre | 'All')[] = [
  'All',
  'Action',
  'Platformer',
  'Shooter',
  'Racing',
  'Puzzle',
  'Strategy',
  'Horror',
];

export const HomeView: React.FC<HomeViewProps> = ({
  catalog,
  tracks,
  currentTrackId,
  isMusicPlaying,
  progress,
  cardDensity,
  onPlay,
  onToggleFavorite,
  onToggleFolder,
  onCreateFolder,
  onPlayTrack,
  onBrowseCatalog,
  onBrowseMusic,
  onLaunchVeloOs,
}) => {
  const [shelfGenre, setShelfGenre] = useState<Genre | 'All'>('All');

  const heroGame =
    catalog.find((g) => g.title.toLowerCase() === 'slope') ??
    catalog[0];

  const recentGames = useMemo(
    () =>
      progress.recentIds
        .map((id) => catalog.find((g) => g.id === id))
        .filter((g): g is GameItem => Boolean(g))
        .slice(0, cardDensity === 'compact' ? 5 : 4),
    [progress.recentIds, catalog, cardDensity]
  );

  const lastPlayedGame = recentGames[0] && recentGames[0].id !== heroGame?.id ? recentGames[0] : null;

  const genreShelfGames = useMemo(() => {
    const limit = cardDensity === 'compact' ? 10 : 8;
    if (shelfGenre === 'All') {
      return catalog.slice(0, limit);
    }
    return catalog.filter((g) => g.genre === shelfGenre).slice(0, limit);
  }, [catalog, shelfGenre, cardDensity]);

  const genreCounts = useMemo(() => {
    const counts: Record<string, number> = { All: catalog.length };
    for (const g of ALL_GENRES) counts[g] = 0;
    for (const game of catalog) {
      counts[game.genre] = (counts[game.genre] ?? 0) + 1;
    }
    return counts;
  }, [catalog]);

  const quickAudioPicks = useMemo(() => {
    const ncs = tracks.find((t) => t.category === 'NCS' && /on & on/i.test(t.title)) ?? tracks.find((t) => t.category === 'NCS');
    const radio = tracks.find((t) => t.category === 'Live Radio');
    const lofi = tracks.find((t) => t.category === 'Lofi & Focus');
    return [
      ncs ? { track: ncs, label: 'NCS Hit', icon: 'disc' as const } : null,
      radio ? { track: radio, label: '24/7 Radio', icon: 'radio' as const } : null,
      lofi ? { track: lofi, label: 'Focus Stream', icon: 'headphones' as const } : null,
    ].filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [tracks]);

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
      <section className="vh-surface-card grid lg:grid-cols-12 gap-0 items-stretch border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-lg shadow-black/20">
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[var(--text-muted)] font-mono-num">
              {catalog.length.toLocaleString()} games · {tracks.length.toLocaleString()} tracks · {formatPlaytime(totalTime)} logged
            </p>
            <h1
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Quiet focus. Instant media.
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Launch over {catalog.length.toLocaleString()} unblocked web games, play curated
              music, and sync your library across devices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {heroGame && (
              <button
                type="button"
                onClick={() => onPlay(heroGame)}
                data-start="true"
                className="vh-control inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap shadow-md"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                Play {heroGame.title}
              </button>
            )}
            {lastPlayedGame && (
              <button
                type="button"
                onClick={() => onPlay(lastPlayedGame)}
                className="vh-control inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 text-[var(--accent)]" />
                Resume {lastPlayedGame.title}
              </button>
            )}
            <button
              type="button"
              onClick={() => onBrowseCatalog('All')}
              className="vh-control inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
            >
              Games
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onLaunchVeloOs}
              className="vh-control inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
            >
              <Monitor className="w-4 h-4 text-[var(--accent)]" />
              Launch VeloOS
            </button>
            <button
              type="button"
              onClick={launchRandom}
              className="vh-control inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4" />
              Surprise Me
            </button>
          </div>
        </div>

        <div className="group lg:col-span-5 min-h-[220px] lg:min-h-[320px] bg-[#070A14] relative overflow-hidden">
          <img
            src={`${BASE}src/assets/images/hero_vertex_spotlight_1796958011853.jpg`}
            alt="Minimalist matte dark architectural geometric blocks with warm rim light"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 80% 25%, var(--accent-soft), transparent 62%), linear-gradient(to top, rgba(7,10,20,0.72) 0%, transparent 45%)',
            }}
          />
          {heroGame && (
            <button
              type="button"
              onClick={() => onPlay(heroGame)}
              className="vh-control absolute bottom-4 right-4 inline-flex items-center gap-2 px-3.5 py-2 bg-[#070A14]/85 backdrop-blur-md border border-white/15 text-xs font-medium text-white hover:border-[var(--accent)]"
            >
              <Play className="w-3.5 h-3.5 text-[var(--accent)]" fill="currentColor" />
              Featured: {heroGame.title}
            </button>
          )}
        </div>
      </section>

      {/* Continue Playing (shown when user has history) */}
      {recentGames.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Continue Playing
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
            {recentGames.map((game, idx) => (
              <GameCard
                key={game.id}
                game={game}
                isFavorite={progress.favorites.includes(game.id)}
                playtimeSeconds={progress.playtimeByGame[game.id] ?? 0}
                cardDensity={cardDensity}
                staggerIndex={idx}
                folders={progress.gameFolders ?? []}
                onPlay={onPlay}
                onToggleFavorite={onToggleFavorite}
                onToggleFolder={onToggleFolder}
                onCreateFolder={onCreateFolder}
              />
            ))}
          </div>
        </section>
      )}

      {/* Popular Games with Quick Genre Filter */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Popular Right Now
            </h2>
            <button
              type="button"
              onClick={() => onBrowseCatalog(shelfGenre)}
              className="sm:hidden text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {HOME_GENRE_FILTERS.map((g) => {
              const active = shelfGenre === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setShelfGenre(g)}
                  className={`vh-control px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {g}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onBrowseCatalog(shelfGenre)}
              className="hidden sm:inline-flex items-center gap-1 pl-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
            >
              All {shelfGenre === 'All' ? catalog.length.toLocaleString() : `${shelfGenre} (${(genreCounts[shelfGenre] ?? 0).toLocaleString()})`}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div key={shelfGenre} className={gameGridClass}>
          {genreShelfGames.map((game, idx) => (
            <GameCard
              key={game.id}
              game={game}
              isFavorite={progress.favorites.includes(game.id)}
              playtimeSeconds={progress.playtimeByGame[game.id] ?? 0}
              cardDensity={cardDensity}
              staggerIndex={idx}
              folders={progress.gameFolders ?? []}
              onPlay={onPlay}
              onToggleFavorite={onToggleFavorite}
              onToggleFolder={onToggleFolder}
              onCreateFolder={onCreateFolder}
            />
          ))}
        </div>
      </section>

      {/* Focus Audio Quick-Launch Strip */}
      {quickAudioPicks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Background Soundtrack
            </h2>
            <button
              type="button"
              onClick={onBrowseMusic}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
            >
              Open {tracks.length.toLocaleString()} tracks
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {quickAudioPicks.map(({ track, label, icon }, idx) => {
              const active = currentTrackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onPlayTrack(track)}
                  style={{ '--stagger': idx } as React.CSSProperties}
                  className={`vh-surface-card vh-surface-card-interactive vh-card-stagger text-left p-4 border flex items-center justify-between gap-4 ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono-num text-[var(--text-muted)]">{label}</p>
                    <h3 className="mt-0.5 text-sm font-semibold text-[var(--text-primary)] truncate">
                      {track.title}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] truncate">{track.artist}</p>
                  </div>
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      active && isMusicPlaying
                        ? 'bg-[var(--accent)] border-transparent text-[var(--accent-contrast)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--accent)]'
                    }`}
                  >
                    {active && isMusicPlaying ? (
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
          </div>
        </section>
      )}

      {/* Curated Collections */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
          Featured Game Collections
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SPOTLIGHT_COLLECTIONS.map((col, idx) => (
            <button
              key={col.genre}
              type="button"
              onClick={() => onBrowseCatalog(col.genre)}
              style={{ '--stagger': idx } as React.CSSProperties}
              className="vh-surface-card vh-surface-card-interactive vh-card-stagger group text-left border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[var(--border-strong)]"
            >
              <div className="relative h-44 w-full bg-[#070A14] overflow-hidden">
                <img
                  src={col.image}
                  alt={col.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300 ease-out"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
                />
              </div>
              <div className="p-4 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                    {col.title}
                  </h3>
                  <span className="text-xs font-mono-num text-[var(--text-muted)] shrink-0">
                    {(genreCounts[col.genre] ?? 0).toLocaleString()}
                  </span>
                </div>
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

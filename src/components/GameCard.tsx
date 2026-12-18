import React, { useState } from 'react';
import { Gamepad2, Heart, Play } from 'lucide-react';
import { CardDensity, GameFolder, GameItem } from '../types';
import { formatPlaytime } from '../utils/storage';
import { GameFolderPicker } from './GameFolderPicker';

interface GameCardProps {
  game: GameItem;
  isFavorite: boolean;
  playtimeSeconds: number;
  cardDensity?: CardDensity;
  staggerIndex?: number;
  folders?: GameFolder[];
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
  onToggleFolder?: (folderId: string, gameId: string) => void;
  onCreateFolder?: (name: string, colorHex?: string, initialGameIds?: string[]) => void;
}

const GENRE_ACCENTS: Record<string, string> = {
  Action: '#F59E0B',
  Platformer: '#38BDF8',
  Shooter: '#FB7185',
  Racing: '#F97316',
  Sports: '#34D399',
  Puzzle: '#A78BFA',
  Strategy: '#60A5FA',
  Horror: '#E11D48',
  Retro: '#FBBF24',
};

export const GameCard: React.FC<GameCardProps> = ({
  game,
  isFavorite,
  playtimeSeconds,
  cardDensity = 'comfortable',
  staggerIndex = 0,
  folders,
  onPlay,
  onToggleFavorite,
  onToggleFolder,
  onCreateFolder,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);

  const metaParts: string[] = [game.genre];
  if (game.mirrors.length > 1) {
    metaParts.push(`${game.mirrors.length} mirrors`);
  }
  if (playtimeSeconds > 0) {
    metaParts.push(formatPlaytime(playtimeSeconds));
  }

  const showCover = Boolean(game.coverUrl) && !imgFailed;
  const fallbackColor = GENRE_ACCENTS[game.genre] ?? '#818CF8';
  const initials = game.title
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const isCompact = cardDensity === 'compact';

  return (
    <article
      style={{ '--stagger': staggerIndex } as React.CSSProperties}
      className={`vh-surface-card vh-surface-card-interactive vh-card-stagger group relative flex flex-col justify-between border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] ${
        folderMenuOpen ? 'z-30' : ''
      } ${isCompact ? 'p-2.5' : 'p-3.5'}`}
    >
      <div>
        <button
          type="button"
          onClick={() => onPlay(game)}
          className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
          aria-label={`Play ${game.title}`}
        >
          <div className="relative w-full aspect-[16/10] rounded-lg overflow-hidden bg-[#070A14] border border-white/5">
            {showCover ? (
              <img
                src={game.coverUrl}
                alt={`${game.title} cover`}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
              />
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-1.5 transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                style={{
                  background: `radial-gradient(circle at 25% 20%, ${fallbackColor}26, transparent 62%), #0B1020`,
                }}
              >
                <Gamepad2 className="w-5 h-5" style={{ color: fallbackColor }} />
                <span className="font-display text-lg font-bold tracking-wider text-white/80">
                  {initials || 'VH'}
                </span>
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] shadow-lg flex items-center justify-center opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200"
            >
              <Play className="w-3.5 h-3.5 ml-0.5" fill="currentColor" />
            </span>
          </div>

          <div className={`${isCompact ? 'mt-2' : 'mt-3'} flex items-start justify-between gap-2`}>
            <h3
              className={`${
                isCompact ? 'text-sm' : 'text-[15px]'
              } font-semibold text-[var(--text-primary)] leading-snug line-clamp-1 group-hover:text-[var(--accent)] transition-colors`}
            >
              {game.title}
            </h3>
          </div>
        </button>

        <p className="mt-1 text-xs text-[var(--text-muted)] font-mono-num truncate">
          {metaParts.join(' · ')}
        </p>
      </div>

      <div
        className={`${
          isCompact ? 'mt-2 pt-2' : 'mt-3 pt-2.5'
        } border-t border-[var(--border-subtle)] flex items-center justify-between gap-2`}
      >
        <button
          type="button"
          onClick={() => onPlay(game)}
          className="vh-control inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" />
          Play Now
        </button>
        <div className="flex items-center gap-1 shrink-0">
          {folders && onToggleFolder && onCreateFolder && (
            <GameFolderPicker
              gameId={game.id}
              gameTitle={game.title}
              folders={folders}
              align="right"
              onToggleFolder={onToggleFolder}
              onCreateFolder={onCreateFolder}
              onOpenChange={setFolderMenuOpen}
            />
          )}
          <button
            type="button"
            onClick={() => onToggleFavorite(game.id)}
            aria-label={isFavorite ? `Remove ${game.title} from favorites` : `Add ${game.title} to favorites`}
            aria-pressed={isFavorite}
            className={`vh-control p-1.5 transition-colors ${
              isFavorite
                ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
    </article>
  );
};

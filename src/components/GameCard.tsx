import React, { useState } from 'react';
import { Gamepad2, Heart, Play } from 'lucide-react';
import { CardDensity, GameItem } from '../types';
import { formatPlaytime } from '../utils/storage';

interface GameCardProps {
  game: GameItem;
  isFavorite: boolean;
  playtimeSeconds: number;
  cardDensity?: CardDensity;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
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
  onPlay,
  onToggleFavorite,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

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
      className={`group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] hover:-translate-y-0.5 ${
        isCompact ? 'p-2.5' : 'p-3.5'
      }`}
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
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-1.5"
                style={{
                  background: `radial-gradient(circle at 25% 20%, ${fallbackColor}22, transparent 60%), #0B1020`,
                }}
              >
                <Gamepad2 className="w-5 h-5" style={{ color: fallbackColor }} />
                <span className="font-display text-lg font-bold tracking-wider text-white/80">
                  {initials || 'VH'}
                </span>
              </div>
            )}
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
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" />
          Play Now
        </button>
        <button
          type="button"
          onClick={() => onToggleFavorite(game.id)}
          aria-label={isFavorite ? `Remove ${game.title} from favorites` : `Add ${game.title} to favorites`}
          aria-pressed={isFavorite}
          className={`p-1.5 rounded-md transition-colors ${
            isFavorite
              ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  );
};

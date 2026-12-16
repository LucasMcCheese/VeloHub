import onlineGamesData from './onlineGames.json';
import { CatalogSort, GameItem, GameMirror, Genre } from '../types';

export function mirrorPriority(mirror: GameMirror): number {
  const hostname = new URL(mirror.url).hostname.toLowerCase();
  if (hostname === 'cdn.jsdelivr.net') return 0;
  if (hostname === 'fastly.jsdelivr.net' || hostname === 'gcore.jsdelivr.net') return 1;
  if (hostname === '3kh0-lite.pages.dev' || hostname === 'iza165.github.io') return 2;
  if (hostname === 'cdn.statically.io') return 3;
  if (
    hostname === 'gms.parcoil.com' ||
    hostname === 'netlify.app' ||
    hostname.endsWith('.netlify.app') ||
    mirror.mode === 'iframe-src'
  ) {
    return 4;
  }
  if (hostname === 'rawcdn.githack.com') return 5;
  if (hostname === 'raw.githubusercontent.com') return 6;
  return 4;
}

export const GAME_CATALOG: GameItem[] = (onlineGamesData as GameItem[]).map((game) => ({
  ...game,
  mirrors: [...game.mirrors].sort((a, b) => mirrorPriority(a) - mirrorPriority(b)),
}));

export const GAME_BY_ID: Record<string, GameItem> = Object.fromEntries(
  GAME_CATALOG.map((g) => [g.id, g])
);

export const ALL_GENRES: Genre[] = [
  'Action',
  'Platformer',
  'Shooter',
  'Racing',
  'Sports',
  'Puzzle',
  'Strategy',
  'Horror',
  'Retro',
];

export interface CatalogQuery {
  search: string;
  genre: Genre | 'All';
  sort: CatalogSort;
}

export function filterAndSortCatalog(
  catalog: GameItem[],
  query: CatalogQuery,
  playCounts: Record<string, number>
): GameItem[] {
  const needle = query.search.trim().toLowerCase();

  const filtered = catalog.filter((game) => {
    if (query.genre !== 'All' && game.genre !== query.genre) {
      return false;
    }
    if (!needle) return true;
    return (
      game.title.toLowerCase().includes(needle) ||
      game.genre.toLowerCase().includes(needle) ||
      game.author.toLowerCase().includes(needle)
    );
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (query.sort === 'az') {
      return a.title.localeCompare(b.title);
    }
    if (query.sort === 'most-played') {
      const diff = (playCounts[b.id] ?? 0) - (playCounts[a.id] ?? 0);
      return diff !== 0 ? diff : b.popularity - a.popularity;
    }
    return b.popularity - a.popularity;
  });

  return sorted;
}

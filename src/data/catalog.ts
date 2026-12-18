import onlineGamesData from './onlineGames.json';
import { CatalogSort, GameItem, GameMirror, Genre } from '../types';
import {
  MatchReason,
  SearchFields,
  searchItemsWithMeta,
} from '../utils/smartSearch';

export function mirrorPriority(mirror: GameMirror): number {
  const hostname = new URL(mirror.url).hostname.toLowerCase();
  if (hostname === 'cdn.jsdelivr.net') return 0;
  if (hostname === 'fastly.jsdelivr.net' || hostname === 'gcore.jsdelivr.net') return 1;
  if (hostname === 'cdn.statically.io') return 2;
  if (hostname === 'rawcdn.githack.com') return 3;
  if (hostname === '3kh0-lite.pages.dev' || hostname === 'iza165.github.io') return 4;
  if (
    hostname === 'netlify.app' ||
    hostname.endsWith('.netlify.app') ||
    mirror.mode === 'iframe-src'
  ) {
    return 5;
  }
  if (hostname === 'raw.githubusercontent.com') return 6;
  return 5;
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

export interface CatalogSearchMeta {
  score: number;
  reason: MatchReason;
  matchedAlias?: string;
}

export interface CatalogSearchOutput {
  items: GameItem[];
  metaById: Record<string, CatalogSearchMeta>;
  suggestion: string | null;
}

export function getGameSearchFields(game: GameItem): SearchFields {
  return {
    title: game.title,
    secondary: game.author,
    tags: [game.genre],
    popularity: game.popularity,
  };
}

export function searchCatalogWithMeta(
  catalog: GameItem[],
  query: CatalogQuery,
  playCounts: Record<string, number>
): CatalogSearchOutput {
  const genreFiltered =
    query.genre === 'All' ? catalog : catalog.filter((g) => g.genre === query.genre);

  const rawSearch = query.search.trim();
  if (!rawSearch) {
    const sorted = [...genreFiltered];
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
    return { items: sorted, metaById: {}, suggestion: null };
  }

  const { results, suggestion } = searchItemsWithMeta(
    genreFiltered,
    rawSearch,
    getGameSearchFields,
    { cacheKey: `games:${query.genre}` }
  );

  const metaById: Record<string, CatalogSearchMeta> = {};
  for (const r of results) {
    metaById[r.item.id] = {
      score: r.score,
      reason: r.reason,
      matchedAlias: r.matchedAlias,
    };
  }

  const sorted = [...results];
  if (query.sort === 'az') {
    sorted.sort((a, b) => a.item.title.localeCompare(b.item.title));
  } else if (query.sort === 'most-played') {
    sorted.sort((a, b) => {
      // Respect major relevance bands while sorting by play count within a band
      const bandA = Math.floor(a.score / 200);
      const bandB = Math.floor(b.score / 200);
      if (bandA !== bandB) return bandB - bandA;
      const playDiff = (playCounts[b.item.id] ?? 0) - (playCounts[a.item.id] ?? 0);
      if (playDiff !== 0) return playDiff;
      return b.score - a.score;
    });
  }
  // When sort === 'featured', keep pure smart-search relevance order (tie-broken by popularity)

  return {
    items: sorted.map((r) => r.item),
    metaById,
    suggestion,
  };
}

export function filterAndSortCatalog(
  catalog: GameItem[],
  query: CatalogQuery,
  playCounts: Record<string, number>
): GameItem[] {
  return searchCatalogWithMeta(catalog, query, playCounts).items;
}

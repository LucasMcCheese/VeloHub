import rawMovies from './movies.json';
import { MovieGenre, MovieItem } from '../types';

export const MOVIE_CATALOG: MovieItem[] = rawMovies as MovieItem[];

export const MOVIE_GENRES: MovieGenre[] = [
  'Animation',
  'Sci-Fi & Horror',
  'Mystery & Noir',
  'Comedy',
  'Action & Adventure',
  'Classic Cinema',
];

export const MOVIE_BY_ID: Record<string, MovieItem> = Object.fromEntries(
  MOVIE_CATALOG.map((m) => [m.id, m])
);

export type MovieSort = 'featured' | 'newest' | 'az';

export function filterAndSortMovies(
  movies: MovieItem[],
  search: string,
  genre: MovieGenre | 'All',
  sort: MovieSort,
  favoriteIds: string[] = []
): MovieItem[] {
  const q = search.trim().toLowerCase();
  const favSet = new Set(favoriteIds);

  const filtered = movies.filter((m) => {
    if (genre === 'Favorites' as unknown) return favSet.has(m.id);
    if (genre !== 'All' && m.genre !== genre) return false;
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.genre.toLowerCase().includes(q) ||
      m.director.toLowerCase().includes(q) ||
      String(m.year).includes(q)
    );
  });

  if (sort === 'newest') {
    return [...filtered].sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
  }
  if (sort === 'az') {
    return [...filtered].sort((a, b) => a.title.localeCompare(b.title));
  }
  return filtered;
}

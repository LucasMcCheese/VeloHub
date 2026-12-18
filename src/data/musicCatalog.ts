import musicLibraryData from './musicLibrary.json';
import { MusicCategory, MusicTrack } from '../types';
import { SearchFields, searchItems } from '../utils/smartSearch';

export const MUSIC_CATEGORIES: MusicCategory[] = [
  'NCS',
  'Live Radio',
  'Lofi & Focus',
  'Indie & Hip-Hop',
  'Game OSTs',
  'Royalty-Free',
  'Custom',
];

export const MUSIC_CATALOG: MusicTrack[] = musicLibraryData as MusicTrack[];

export type MusicFilterCategory = MusicCategory | 'All' | 'Favorites';

export function getTrackSearchFields(track: MusicTrack): SearchFields {
  return {
    title: track.title,
    secondary: track.artist,
    tags: track.subgenre ? [track.category, track.subgenre] : [track.category],
    popularity: track.category === 'NCS' ? 80 : track.category === 'Game OSTs' ? 75 : 50,
  };
}

export function filterMusicTracks(
  tracks: MusicTrack[],
  category: MusicFilterCategory,
  search: string,
  favoriteTrackIds: string[]
): MusicTrack[] {
  const favSet = category === 'Favorites' ? new Set(favoriteTrackIds) : null;

  const scoped = tracks.filter((t) => {
    if (favSet && !favSet.has(t.id)) {
      return false;
    }
    if (category !== 'All' && category !== 'Favorites' && t.category !== category) {
      return false;
    }
    return true;
  });

  const rawSearch = search.trim();
  if (!rawSearch) return scoped;

  return searchItems(scoped, rawSearch, getTrackSearchFields, {
    cacheKey: `music:${category}`,
  }).map((r) => r.item);
}

export function pickNextTrack(
  queue: MusicTrack[],
  currentId: string | null,
  direction: 1 | -1,
  shuffle: boolean
): MusicTrack | null {
  if (queue.length === 0) return null;
  if (!currentId) return queue[0];
  if (shuffle && queue.length > 1) {
    const candidates = queue.filter((t) => t.id !== currentId);
    return candidates[Math.floor(Math.random() * candidates.length)] ?? queue[0];
  }
  const idx = queue.findIndex((t) => t.id === currentId);
  if (idx === -1) return queue[0];
  const nextIdx = (idx + direction + queue.length) % queue.length;
  return queue[nextIdx] ?? queue[0];
}

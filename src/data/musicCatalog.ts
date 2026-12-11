import musicLibraryData from './musicLibrary.json';
import { MusicCategory, MusicTrack } from '../types';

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

export function filterMusicTracks(
  tracks: MusicTrack[],
  category: MusicFilterCategory,
  search: string,
  favoriteTrackIds: string[]
): MusicTrack[] {
  const needle = search.trim().toLowerCase();
  const favSet = category === 'Favorites' ? new Set(favoriteTrackIds) : null;

  return tracks.filter((t) => {
    if (favSet && !favSet.has(t.id)) {
      return false;
    }
    if (category !== 'All' && category !== 'Favorites' && t.category !== category) {
      return false;
    }
    if (!needle) return true;
    return (
      t.title.toLowerCase().includes(needle) ||
      t.artist.toLowerCase().includes(needle) ||
      t.category.toLowerCase().includes(needle) ||
      (t.subgenre ? t.subgenre.toLowerCase().includes(needle) : false)
    );
  });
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

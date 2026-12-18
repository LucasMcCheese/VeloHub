import { GameFolder, MusicPlaylist, MusicTrack } from '../types';
import { pickNextTrack } from '../data/musicCatalog';

export const FOLDER_COLORS = [
  '#F59E0B',
  '#818CF8',
  '#10B981',
  '#3B82F6',
  '#FB7185',
  '#06B6D4',
  '#8B5CF6',
  '#84CC16',
] as const;

export const MAX_PLAYLISTS = 50;
export const MAX_PLAYLIST_TRACKS = 300;
export const MAX_GAME_FOLDERS = 40;
export const MAX_FOLDER_GAMES = 250;
export const MAX_QUEUE_LENGTH = 200;

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function dedupeStrings(items: unknown, limit: number, maxLen = 128): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (typeof item === 'string' && item.length > 0 && item.length <= maxLen && !seen.has(item)) {
      seen.add(item);
      out.push(item);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export function sanitizePlaylists(raw: unknown): MusicPlaylist[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const out: MusicPlaylist[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<MusicPlaylist>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : '';
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
    if (!id || !name || seenIds.has(id)) continue;
    seenIds.add(id);
    const now = Date.now();
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now;
    const updatedAt =
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : createdAt;
    out.push({
      id,
      name,
      trackIds: dedupeStrings(obj.trackIds, MAX_PLAYLIST_TRACKS),
      createdAt,
      updatedAt,
    });
    if (out.length >= MAX_PLAYLISTS) break;
  }
  return out;
}

export function sanitizeGameFolders(raw: unknown): GameFolder[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const out: GameFolder[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<GameFolder>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : '';
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 48) : '';
    if (!id || !name || seenIds.has(id)) continue;
    seenIds.add(id);
    const now = Date.now();
    const colorHex =
      typeof obj.colorHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(obj.colorHex)
        ? obj.colorHex
        : FOLDER_COLORS[out.length % FOLDER_COLORS.length];
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now;
    const updatedAt =
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : createdAt;
    out.push({
      id,
      name,
      colorHex,
      gameIds: dedupeStrings(obj.gameIds, MAX_FOLDER_GAMES),
      createdAt,
      updatedAt,
    });
    if (out.length >= MAX_GAME_FOLDERS) break;
  }
  return out;
}

export function createPlaylist(
  playlists: MusicPlaylist[],
  name: string,
  initialTrackIds: string[] = []
): { playlists: MusicPlaylist[]; created: MusicPlaylist | null } {
  const cleanName = name.trim().slice(0, 60);
  if (!cleanName || playlists.length >= MAX_PLAYLISTS) {
    return { playlists, created: null };
  }
  const now = Date.now();
  const created: MusicPlaylist = {
    id: makeId('pl'),
    name: cleanName,
    trackIds: dedupeStrings(initialTrackIds, MAX_PLAYLIST_TRACKS),
    createdAt: now,
    updatedAt: now,
  };
  return {
    playlists: [created, ...playlists],
    created,
  };
}

export function renamePlaylist(
  playlists: MusicPlaylist[],
  playlistId: string,
  name: string
): MusicPlaylist[] {
  const cleanName = name.trim().slice(0, 60);
  if (!cleanName) return playlists;
  const now = Date.now();
  return playlists.map((pl) =>
    pl.id === playlistId ? { ...pl, name: cleanName, updatedAt: now } : pl
  );
}

export function deletePlaylist(playlists: MusicPlaylist[], playlistId: string): MusicPlaylist[] {
  return playlists.filter((pl) => pl.id !== playlistId);
}

export function addTrackToPlaylist(
  playlists: MusicPlaylist[],
  playlistId: string,
  trackId: string
): MusicPlaylist[] {
  if (!trackId) return playlists;
  const now = Date.now();
  return playlists.map((pl) => {
    if (pl.id !== playlistId || pl.trackIds.includes(trackId)) return pl;
    if (pl.trackIds.length >= MAX_PLAYLIST_TRACKS) return pl;
    return {
      ...pl,
      trackIds: [...pl.trackIds, trackId],
      updatedAt: now,
    };
  });
}

export function removeTrackFromPlaylist(
  playlists: MusicPlaylist[],
  playlistId: string,
  trackId: string
): MusicPlaylist[] {
  const now = Date.now();
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    const nextIds = pl.trackIds.filter((id) => id !== trackId);
    if (nextIds.length === pl.trackIds.length) return pl;
    return {
      ...pl,
      trackIds: nextIds,
      updatedAt: now,
    };
  });
}

export function moveTrackInPlaylist(
  playlists: MusicPlaylist[],
  playlistId: string,
  index: number,
  direction: -1 | 1
): MusicPlaylist[] {
  const now = Date.now();
  return playlists.map((pl) => {
    if (pl.id !== playlistId) return pl;
    const target = index + direction;
    if (index < 0 || index >= pl.trackIds.length || target < 0 || target >= pl.trackIds.length) {
      return pl;
    }
    const next = [...pl.trackIds];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    return {
      ...pl,
      trackIds: next,
      updatedAt: now,
    };
  });
}

export function createGameFolder(
  folders: GameFolder[],
  name: string,
  colorHex?: string,
  initialGameIds: string[] = []
): { folders: GameFolder[]; created: GameFolder | null } {
  const cleanName = name.trim().slice(0, 48);
  if (!cleanName || folders.length >= MAX_GAME_FOLDERS) {
    return { folders, created: null };
  }
  const now = Date.now();
  const validColor =
    colorHex && /^#[0-9a-fA-F]{6}$/.test(colorHex)
      ? colorHex
      : FOLDER_COLORS[folders.length % FOLDER_COLORS.length];
  const created: GameFolder = {
    id: makeId('fld'),
    name: cleanName,
    colorHex: validColor,
    gameIds: dedupeStrings(initialGameIds, MAX_FOLDER_GAMES),
    createdAt: now,
    updatedAt: now,
  };
  return {
    folders: [...folders, created],
    created,
  };
}

export function renameGameFolder(
  folders: GameFolder[],
  folderId: string,
  name: string,
  colorHex?: string
): GameFolder[] {
  const cleanName = name.trim().slice(0, 48);
  if (!cleanName) return folders;
  const now = Date.now();
  return folders.map((f) => {
    if (f.id !== folderId) return f;
    const validColor =
      colorHex && /^#[0-9a-fA-F]{6}$/.test(colorHex) ? colorHex : f.colorHex;
    return {
      ...f,
      name: cleanName,
      colorHex: validColor,
      updatedAt: now,
    };
  });
}

export function deleteGameFolder(folders: GameFolder[], folderId: string): GameFolder[] {
  return folders.filter((f) => f.id !== folderId);
}

export function toggleGameInFolder(
  folders: GameFolder[],
  folderId: string,
  gameId: string
): GameFolder[] {
  if (!gameId) return folders;
  const now = Date.now();
  return folders.map((f) => {
    if (f.id !== folderId) return f;
    const exists = f.gameIds.includes(gameId);
    if (!exists && f.gameIds.length >= MAX_FOLDER_GAMES) return f;
    return {
      ...f,
      gameIds: exists ? f.gameIds.filter((id) => id !== gameId) : [gameId, ...f.gameIds],
      updatedAt: now,
    };
  });
}

export function removeGameFromFolder(
  folders: GameFolder[],
  folderId: string,
  gameId: string
): GameFolder[] {
  const now = Date.now();
  return folders.map((f) => {
    if (f.id !== folderId) return f;
    if (!f.gameIds.includes(gameId)) return f;
    return {
      ...f,
      gameIds: f.gameIds.filter((id) => id !== gameId),
      updatedAt: now,
    };
  });
}

export function getFoldersForGame(folders: GameFolder[], gameId: string): GameFolder[] {
  return folders.filter((f) => f.gameIds.includes(gameId));
}

export function mergePlaylists(cloud: MusicPlaylist[], local: MusicPlaylist[]): MusicPlaylist[] {
  const byId = new Map<string, MusicPlaylist>();
  for (const item of [...cloud, ...local]) {
    const prev = byId.get(item.id);
    if (!prev || item.updatedAt >= prev.updatedAt) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_PLAYLISTS);
}

export function mergeGameFolders(cloud: GameFolder[], local: GameFolder[]): GameFolder[] {
  const byId = new Map<string, GameFolder>();
  for (const item of [...cloud, ...local]) {
    const prev = byId.get(item.id);
    if (!prev || item.updatedAt >= prev.updatedAt) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, MAX_GAME_FOLDERS);
}

export function enqueueNext(queueIds: string[], trackId: string): string[] {
  if (!trackId) return queueIds;
  return [trackId, ...queueIds.filter((id) => id !== trackId)].slice(0, MAX_QUEUE_LENGTH);
}

export function enqueueLast(queueIds: string[], trackId: string): string[] {
  if (!trackId) return queueIds;
  if (queueIds.includes(trackId)) return queueIds;
  return [...queueIds, trackId].slice(0, MAX_QUEUE_LENGTH);
}

export function moveQueueItem(
  queueIds: string[],
  index: number,
  direction: -1 | 1
): string[] {
  const target = index + direction;
  if (index < 0 || index >= queueIds.length || target < 0 || target >= queueIds.length) {
    return queueIds;
  }
  const next = [...queueIds];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

export function removeQueueItem(queueIds: string[], index: number): string[] {
  if (index < 0 || index >= queueIds.length) return queueIds;
  return queueIds.filter((_, idx) => idx !== index);
}

export interface PlaybackStepParams {
  allTracks: MusicTrack[];
  contextTrackIds: string[];
  manualQueueIds: string[];
  currentTrackId: string | null;
  direction: 1 | -1;
  shuffle: boolean;
}

export interface PlaybackStepResult {
  nextTrack: MusicTrack | null;
  nextManualQueueIds: string[];
}

export function resolveNextPlaybackStep({
  allTracks,
  contextTrackIds,
  manualQueueIds,
  currentTrackId,
  direction,
  shuffle,
}: PlaybackStepParams): PlaybackStepResult {
  if (allTracks.length === 0) {
    return { nextTrack: null, nextManualQueueIds: manualQueueIds };
  }

  const trackById = new Map<string, MusicTrack>();
  for (const track of allTracks) {
    trackById.set(track.id, track);
  }

  // Forward playback drains the manual Up Next queue first
  if (direction === 1 && manualQueueIds.length > 0) {
    const remaining = [...manualQueueIds];
    while (remaining.length > 0) {
      const candidateId = remaining.shift()!;
      const resolved = trackById.get(candidateId);
      if (resolved) {
        return {
          nextTrack: resolved,
          nextManualQueueIds: remaining,
        };
      }
    }
  }

  const scopedTracks =
    contextTrackIds.length > 0
      ? contextTrackIds
          .map((id) => trackById.get(id))
          .filter((t): t is MusicTrack => Boolean(t))
      : allTracks;

  const pool = scopedTracks.length > 0 ? scopedTracks : allTracks;
  const nextTrack = pickNextTrack(pool, currentTrackId, direction, shuffle);
  return {
    nextTrack,
    nextManualQueueIds: manualQueueIds,
  };
}

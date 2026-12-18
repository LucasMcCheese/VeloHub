import { HubPreferences, PlayerProgress } from '../types';
import { sanitizeGameFolders, sanitizePlaylists } from './collections';

const PREFS_KEY = 'vertex.hub.preferences.v1';
const PROGRESS_KEY = 'vertex.hub.progress.v1';

export const DEFAULT_PREFERENCES: HubPreferences = {
  themeId: 'midnight',
  accentHex: '#F59E0B',
  surfaceStyle: 'glass',
  cornerStyle: 'rounded',
  backdropStyle: 'grid',
  animationSpeed: 'smooth',
  cloakPreset: 'none',
  customCloakTitle: 'Linear Algebra — Lecture Notes',
  panicKey: 'Escape',
  soundEnabled: true,
  autoLevelAudio: true,
  cardDensity: 'comfortable',
  showQuickDock: false,
  clock24Hour: false,
  reduceMotion: false,
  autoSwitchMirrors: true,
  defaultView: 'home',
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  favorites: [],
  recentIds: [],
  playtimeByGame: {},
  highScores: {},
  playCounts: {},
  favoriteTracks: [],
  favoriteMovies: [],
  recentMovieIds: [],
  playlists: [],
  gameFolders: [],
};

function safeGetStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadPreferences(): HubPreferences {
  const storage = safeGetStorage();
  if (!storage) return { ...DEFAULT_PREFERENCES };
  try {
    const raw = storage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<HubPreferences> & { defaultView?: string };
    const migratedKey = 'velohub.dockDefaultCollapsed.v1';
    let showQuickDock = parsed.showQuickDock ?? DEFAULT_PREFERENCES.showQuickDock;
    if (!storage.getItem(migratedKey)) {
      showQuickDock = false;
      storage.setItem(migratedKey, '1');
    }
    const defaultView =
      parsed.defaultView === 'catalog' || parsed.defaultView === 'music'
        ? parsed.defaultView
        : DEFAULT_PREFERENCES.defaultView;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      defaultView,
      showQuickDock,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: HubPreferences): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadProgress(): PlayerProgress {
  const storage = safeGetStorage();
  if (!storage) return { ...DEFAULT_PROGRESS };
  try {
    const raw = storage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
      playtimeByGame: parsed.playtimeByGame ?? {},
      highScores: parsed.highScores ?? {},
      playCounts: parsed.playCounts ?? {},
      favoriteTracks: Array.isArray(parsed.favoriteTracks) ? parsed.favoriteTracks : [],
      favoriteMovies: Array.isArray(parsed.favoriteMovies) ? parsed.favoriteMovies : [],
      recentMovieIds: Array.isArray(parsed.recentMovieIds) ? parsed.recentMovieIds : [],
      playlists: sanitizePlaylists(parsed.playlists),
      gameFolders: sanitizeGameFolders(parsed.gameFolders),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function toggleFavoriteId(progress: PlayerProgress, gameId: string): PlayerProgress {
  const exists = progress.favorites.includes(gameId);
  return {
    ...progress,
    favorites: exists
      ? progress.favorites.filter((id) => id !== gameId)
      : [gameId, ...progress.favorites].slice(0, 250),
  };
}

export function toggleFavoriteTrackId(progress: PlayerProgress, trackId: string): PlayerProgress {
  const current = progress.favoriteTracks ?? [];
  const exists = current.includes(trackId);
  return {
    ...progress,
    favoriteTracks: exists
      ? current.filter((id) => id !== trackId)
      : [trackId, ...current].slice(0, 250),
  };
}

export function toggleFavoriteMovieId(progress: PlayerProgress, movieId: string): PlayerProgress {
  const current = progress.favoriteMovies ?? [];
  const exists = current.includes(movieId);
  return {
    ...progress,
    favoriteMovies: exists
      ? current.filter((id) => id !== movieId)
      : [movieId, ...current].slice(0, 250),
  };
}

export function recordGameLaunch(progress: PlayerProgress, gameId: string): PlayerProgress {
  const nextRecent = [gameId, ...progress.recentIds.filter((id) => id !== gameId)].slice(0, 60);
  return {
    ...progress,
    recentIds: nextRecent,
    playCounts: {
      ...progress.playCounts,
      [gameId]: (progress.playCounts[gameId] ?? 0) + 1,
    },
  };
}

export function recordMovieWatch(progress: PlayerProgress, movieId: string): PlayerProgress {
  const current = progress.recentMovieIds ?? [];
  return {
    ...progress,
    recentMovieIds: [movieId, ...current.filter((id) => id !== movieId)].slice(0, 60),
  };
}

export function recordPlaytimeSeconds(
  progress: PlayerProgress,
  gameId: string,
  seconds: number
): PlayerProgress {
  if (seconds <= 0) return progress;
  return {
    ...progress,
    playtimeByGame: {
      ...progress.playtimeByGame,
      [gameId]: (progress.playtimeByGame[gameId] ?? 0) + seconds,
    },
  };
}

export function recordHighScore(
  progress: PlayerProgress,
  gameId: string,
  score: number
): PlayerProgress {
  const cleanScore = Math.max(0, Math.round(score));
  const currentBest = progress.highScores[gameId] ?? 0;
  if (cleanScore <= currentBest) return progress;
  return {
    ...progress,
    highScores: {
      ...progress.highScores,
      [gameId]: cleanScore,
    },
  };
}

export function formatPlaytime(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function formatSessionClock(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function getTotalPlaytime(progress: PlayerProgress): number {
  return Object.values(progress.playtimeByGame).reduce((sum, val) => sum + val, 0);
}

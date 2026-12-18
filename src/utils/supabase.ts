import { createClient, type User } from '@supabase/supabase-js';
import { HubPreferences, PlayerProgress } from '../types';
import { DEFAULT_PREFERENCES, DEFAULT_PROGRESS } from './storage';
import { sanitizeGameFolders, sanitizePlaylists } from './collections';

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://pzjpbdvzwtridfqvpnyd.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'sb_publishable_AvcpJZkRlEnaPTw8lk1SSA_st1s0bX4';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export type AuthMode = 'sign-in' | 'sign-up';

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}

export async function signInWithEmail(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return Boolean(data.session);
}

export async function signUpWithEmail(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return Boolean(data.session);
}

export async function signOutAccount(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

function clampString(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function clampStringList(list: unknown, maxItems: number): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 128)
    .slice(0, maxItems);
}

function clampNumberRecord(record: unknown, maxKeys: number): Record<string, number> {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return {};
  const entries = Object.entries(record as Record<string, unknown>)
    .filter(([, value]) => typeof value === 'number' && Number.isFinite(value) && value >= 0)
    .sort((a, b) => (b[1] as number) - (a[1] as number))
    .slice(0, maxKeys);
  return Object.fromEntries(entries) as Record<string, number>;
}

export function sanitizePreferencesForCloud(prefs: HubPreferences): HubPreferences {
  const validThemes = new Set(['velodock', 'midnight', 'obsidian', 'slate', 'mocha', 'abyss', 'carbon', 'dusk']);
  const validSurfaces = new Set(['matte', 'glass', 'crisp']);
  const validCorners = new Set(['sharp', 'rounded', 'soft']);
  const validBackdrops = new Set(['aurora', 'grid', 'spotlight', 'clean']);
  const validSpeeds = new Set(['smooth', 'snappy', 'minimal']);
  const validCloaks = new Set(['none', 'classroom', 'drive', 'desmos', 'canvas', 'wikipedia', 'custom']);
  const validViews = new Set(['home', 'catalog', 'music']);
  const hex = /^#[0-9a-fA-F]{6}$/.test(prefs.accentHex) ? prefs.accentHex : DEFAULT_PREFERENCES.accentHex;

  return {
    themeId: validThemes.has(prefs.themeId) ? prefs.themeId : DEFAULT_PREFERENCES.themeId,
    accentHex: hex.slice(0, 16),
    surfaceStyle: validSurfaces.has(prefs.surfaceStyle) ? prefs.surfaceStyle : DEFAULT_PREFERENCES.surfaceStyle,
    cornerStyle: validCorners.has(prefs.cornerStyle) ? prefs.cornerStyle : DEFAULT_PREFERENCES.cornerStyle,
    backdropStyle: validBackdrops.has(prefs.backdropStyle) ? prefs.backdropStyle : DEFAULT_PREFERENCES.backdropStyle,
    animationSpeed: validSpeeds.has(prefs.animationSpeed) ? prefs.animationSpeed : DEFAULT_PREFERENCES.animationSpeed,
    cloakPreset: validCloaks.has(prefs.cloakPreset) ? prefs.cloakPreset : DEFAULT_PREFERENCES.cloakPreset,
    customCloakTitle: clampString(prefs.customCloakTitle, DEFAULT_PREFERENCES.customCloakTitle, 120),
    panicKey: clampString(prefs.panicKey, 'Escape', 24) || 'Escape',
    soundEnabled: Boolean(prefs.soundEnabled),
    autoLevelAudio: Boolean(prefs.autoLevelAudio),
    cardDensity: prefs.cardDensity === 'compact' ? 'compact' : 'comfortable',
    showQuickDock: Boolean(prefs.showQuickDock),
    clock24Hour: Boolean(prefs.clock24Hour),
    reduceMotion: Boolean(prefs.reduceMotion),
    autoSwitchMirrors: Boolean(prefs.autoSwitchMirrors),
    defaultView: validViews.has(prefs.defaultView) ? prefs.defaultView : 'home',
  };
}

export function sanitizeProgressForCloud(progress: PlayerProgress): PlayerProgress {
  return {
    favorites: clampStringList(progress.favorites, 250),
    recentIds: clampStringList(progress.recentIds, 60),
    playtimeByGame: clampNumberRecord(progress.playtimeByGame, 450),
    highScores: clampNumberRecord(progress.highScores, 450),
    playCounts: clampNumberRecord(progress.playCounts, 450),
    favoriteTracks: clampStringList(progress.favoriteTracks ?? [], 250),
    favoriteMovies: clampStringList(progress.favoriteMovies ?? [], 250),
    recentMovieIds: clampStringList(progress.recentMovieIds ?? [], 60),
    playlists: sanitizePlaylists(progress.playlists ?? []),
    gameFolders: sanitizeGameFolders(progress.gameFolders ?? []),
  };
}

export interface CloudUserState {
  preferences: HubPreferences;
  progress: PlayerProgress;
  existed: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export async function loadCloudUserState(user: User): Promise<CloudUserState> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, favorites, playtime, preferences, updated_at')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    return {
      preferences: { ...DEFAULT_PREFERENCES },
      progress: { ...DEFAULT_PROGRESS },
      existed: false,
    };
  }

  const storedPreferences = isRecord(data.preferences) ? data.preferences : {};
  const storedVeloHubData = isRecord(storedPreferences.__velohub)
    ? storedPreferences.__velohub
    : {};
  const storedProgress = isRecord(storedVeloHubData.progress) ? storedVeloHubData.progress : {};
  const legacyFavorites = isRecord(data.favorites) ? data.favorites : {};
  const progress: PlayerProgress = {
    ...DEFAULT_PROGRESS,
    favorites: clampStringList(
      Array.isArray(data.favorites) ? data.favorites : legacyFavorites.games,
      250
    ),
    recentIds: clampStringList(storedProgress.recentIds, 60),
    playtimeByGame: clampNumberRecord(data.playtime, 450),
    highScores: clampNumberRecord(storedProgress.highScores, 450),
    playCounts: clampNumberRecord(storedProgress.playCounts, 450),
    favoriteMovies: clampStringList(storedProgress.favoriteMovies ?? legacyFavorites.movies, 250),
    favoriteTracks: clampStringList(storedProgress.favoriteTracks ?? legacyFavorites.tracks, 250),
    recentMovieIds: clampStringList(storedProgress.recentMovieIds, 60),
    playlists: sanitizePlaylists(storedProgress.playlists),
    gameFolders: sanitizeGameFolders(storedProgress.gameFolders),
  };
  const preferences = { ...DEFAULT_PREFERENCES, ...storedPreferences } as HubPreferences;

  return {
    preferences: sanitizePreferencesForCloud(preferences),
    progress: sanitizeProgressForCloud(progress),
    existed: true,
  };
}

export async function saveCloudUserState(
  user: User,
  preferences: HubPreferences,
  progress: PlayerProgress
): Promise<void> {
  const cleanPrefs = sanitizePreferencesForCloud(preferences);
  const cleanProg = sanitizeProgressForCloud(progress);
  const { error } = await supabase.from('user_profiles').upsert(
    {
      id: user.id,
      favorites: cleanProg.favorites,
      playtime: cleanProg.playtimeByGame,
      preferences: {
        ...cleanPrefs,
        __velohub: {
          progress: {
            recentIds: cleanProg.recentIds,
            highScores: cleanProg.highScores,
            playCounts: cleanProg.playCounts,
            favoriteTracks: cleanProg.favoriteTracks ?? [],
            favoriteMovies: cleanProg.favoriteMovies ?? [],
            recentMovieIds: cleanProg.recentMovieIds ?? [],
            playlists: cleanProg.playlists ?? [],
            gameFolders: cleanProg.gameFolders ?? [],
          },
        },
      },
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) throw error;
}

export function getUserDisplayName(user: User): string {
  const metadataName = user.user_metadata.full_name ?? user.user_metadata.name;
  return typeof metadataName === 'string' && metadataName ? metadataName : user.email ?? 'VeloHub Account';
}

export function getUserAvatar(user: User): string | null {
  const avatar = user.user_metadata.avatar_url ?? user.user_metadata.picture;
  return typeof avatar === 'string' ? avatar : null;
}

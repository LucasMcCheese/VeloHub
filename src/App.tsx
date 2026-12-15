import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { GameItem, Genre, HubPreferences, HubView, MovieItem, MusicTrack, PlayerProgress } from './types';
import { GAME_CATALOG } from './data/catalog';
import { MOVIE_CATALOG } from './data/movieCatalog';
import { MUSIC_CATALOG, pickNextTrack } from './data/musicCatalog';
import { applyThemeToDocument } from './data/themes';
import { applyTabCloak } from './utils/cloak';
import {
  DEFAULT_PROGRESS,
  loadPreferences,
  loadProgress,
  recordGameLaunch,
  recordMovieWatch,
  recordPlaytimeSeconds,
  savePreferences,
  saveProgress,
  toggleFavoriteId,
  toggleFavoriteMovieId,
  toggleFavoriteTrackId,
} from './utils/storage';
import {
  loadCloudUserState,
  saveCloudUserState,
  signInWithEmail,
  signOutAccount,
  subscribeToAuth,
  signUpWithEmail,
  type AuthMode,
} from './utils/supabase';
import { AuthModal } from './components/AuthModal';
import { TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { MoviesView } from './components/MoviesView';
import { MovieStage } from './components/MovieStage';
import { MusicView } from './components/MusicView';
import { MusicPlayerBar } from './components/MusicPlayerBar';
import { LibraryView } from './components/LibraryView';
import { PlayStage } from './components/PlayStage';
import { SettingsView } from './components/SettingsView';
import { PanicDecoy } from './components/PanicDecoy';

const CUSTOM_TRACKS_KEY = 'vertex.hub.customTracks.v1';

function loadSavedCustomTracks(): MusicTrack[] {
  try {
    const raw = window.localStorage?.getItem(CUSTOM_TRACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MusicTrack[];
    return Array.isArray(parsed)
      ? parsed.filter((t) => t && t.url && !t.url.startsWith('blob:'))
      : [];
  } catch {
    return [];
  }
}

function mergeUniqueLists(primary: string[], secondary: string[], limit: number): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const id of [...primary, ...secondary]) {
    if (typeof id === 'string' && id && !seen.has(id)) {
      seen.add(id);
      merged.push(id);
      if (merged.length >= limit) break;
    }
  }
  return merged;
}

function mergeMaxRecords(
  a: Record<string, number>,
  b: Record<string, number>,
  limit: number
): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.max(out[k] ?? 0, v);
    }
  }
  const topEntries = Object.entries(out)
    .sort((x, y) => y[1] - x[1])
    .slice(0, limit);
  return Object.fromEntries(topEntries);
}

function getErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return String(error);
}

function mergeCloudAndLocalProgress(cloud: PlayerProgress, local: PlayerProgress): PlayerProgress {
  return {
    favorites: mergeUniqueLists(cloud.favorites, local.favorites, 250),
    recentIds: mergeUniqueLists(local.recentIds, cloud.recentIds, 60),
    playtimeByGame: mergeMaxRecords(cloud.playtimeByGame, local.playtimeByGame, 450),
    highScores: mergeMaxRecords(cloud.highScores, local.highScores, 450),
    playCounts: mergeMaxRecords(cloud.playCounts, local.playCounts, 450),
    favoriteTracks: mergeUniqueLists(cloud.favoriteTracks ?? [], local.favoriteTracks ?? [], 250),
    favoriteMovies: mergeUniqueLists(cloud.favoriteMovies ?? [], local.favoriteMovies ?? [], 250),
    recentMovieIds: mergeUniqueLists(local.recentMovieIds ?? [], cloud.recentMovieIds ?? [], 60),
  };
}

export default function App() {
  const [preferences, setPreferences] = useState<HubPreferences>(() => loadPreferences());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());

  const initialView: HubView = preferences.defaultView || 'home';
  const [history, setHistory] = useState<HubView[]>([initialView]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const activeView = history[historyIdx] ?? 'home';

  const [dockOpen, setDockOpen] = useState<boolean>(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [catalogGenre, setCatalogGenre] = useState<Genre | 'All'>('All');
  const [activeGame, setActiveGame] = useState<GameItem | null>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return GAME_CATALOG.find((g) => g.title.toLowerCase() === 'slope') ?? GAME_CATALOG[0] ?? null;
    }
    return null;
  });
  const [activeMovie, setActiveMovie] = useState<MovieItem | null>(null);
  const [isPanicked, setIsPanicked] = useState(false);

  // Supabase Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [importantSyncTick, setImportantSyncTick] = useState(0);
  const [playtimeDirty, setPlaytimeDirty] = useState(false);
  const cloudHydratedRef = useRef(false);
  const latestStateRef = useRef({ user, preferences, progress });

  latestStateRef.current = { user, preferences, progress };

  // Persistent Music State across views & games
  const [customTracks, setCustomTracks] = useState<MusicTrack[]>(() => loadSavedCustomTracks());
  const allTracks = useMemo(() => [...customTracks, ...MUSIC_CATALOG], [customTracks]);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [shuffleMusic, setShuffleMusic] = useState(false);
  const [repeatOne, setRepeatOne] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.55);

  const flushCloudSync = useCallback(async () => {
    const { user: curUser, preferences: curPrefs, progress: curProg } = latestStateRef.current;
    if (!curUser || !cloudHydratedRef.current) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      await saveCloudUserState(curUser, curPrefs, curProg);
      setPlaytimeDirty(false);
      setSyncStatus('synced');
    } catch (error) {
      setSyncError(getErrorMessage(error));
      setSyncStatus('error');
    }
  }, []);

  // Subscribe to the current Supabase session and hydrate the user's profile.
  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        cloudHydratedRef.current = false;
        setSyncError(null);
        setSyncStatus('idle');
        return;
      }

      setAuthModalOpen(false);
      setSyncStatus('syncing');
      setSyncError(null);
      loadCloudUserState(nextUser)
        .then(async (cloud) => {
          const { preferences: localPrefs, progress: localProg } = latestStateRef.current;
          if (!cloud.existed) {
            await saveCloudUserState(nextUser, localPrefs, localProg);
            cloudHydratedRef.current = true;
            setSyncStatus('synced');
          } else {
            const mergedProgress = mergeCloudAndLocalProgress(cloud.progress, localProg);
            setPreferences(cloud.preferences);
            setProgress(mergedProgress);
            await saveCloudUserState(nextUser, cloud.preferences, mergedProgress);
            cloudHydratedRef.current = true;
            setSyncStatus('synced');
          }
        })
        .catch((error: unknown) => {
          cloudHydratedRef.current = true;
          setSyncError(getErrorMessage(error));
          setSyncStatus('error');
        });
    });
    return unsubscribe;
  }, []);

  // Debounce important changes (preferences, favorites, game/movie launches)
  useEffect(() => {
    if (!user || !cloudHydratedRef.current || importantSyncTick === 0) return;
    const timer = setTimeout(() => {
      void flushCloudSync();
    }, 1500);
    return () => clearTimeout(timer);
  }, [user, importantSyncTick, flushCloudSync]);

  // Throttle playtime tick writes (at most once per 20s) + flush on page hide
  useEffect(() => {
    if (!user || !cloudHydratedRef.current || !playtimeDirty) return;
    const timer = setTimeout(() => {
      void flushCloudSync();
    }, 20000);
    return () => clearTimeout(timer);
  }, [user, playtimeDirty, flushCloudSync]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && playtimeDirty) {
        void flushCloudSync();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [playtimeDirty, flushCloudSync]);

  useEffect(() => {
    try {
      const persistable = customTracks.filter((t) => !t.url.startsWith('blob:'));
      window.localStorage?.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [customTracks]);

  // Sync theme, reduced motion, and preferences whenever preferences change
  useEffect(() => {
    applyThemeToDocument(preferences.themeId, preferences.accentHex);
    document.documentElement.dataset.reduceMotion = preferences.reduceMotion ? 'true' : 'false';
    savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    applyTabCloak(preferences.cloakPreset, preferences.customCloakTitle, isPanicked);
  }, [preferences.cloakPreset, preferences.customCloakTitle, isPanicked]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Global panic key shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.key === preferences.panicKey) {
        if (inInput && preferences.panicKey !== 'Escape') return;
        e.preventDefault();
        setIsPanicked((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preferences.panicKey]);

  const navigateToView = useCallback(
    (view: HubView) => {
      setActiveGame(null);
      setActiveMovie(null);
      if (!preferences.showQuickDock) {
        setDockOpen(false);
      }
      setHistory((prev) => {
        const current = prev[historyIdx];
        if (current === view) return prev;
        const truncated = prev.slice(0, historyIdx + 1);
        truncated.push(view);
        setHistoryIdx(truncated.length - 1);
        return truncated;
      });
    },
    [historyIdx, preferences.showQuickDock]
  );

  const handleBack = useCallback(() => {
    if (activeGame || activeMovie) {
      setActiveGame(null);
      setActiveMovie(null);
      if (playtimeDirty) void flushCloudSync();
      return;
    }
    if (historyIdx > 0) {
      setHistoryIdx((idx) => Math.max(0, idx - 1));
    }
  }, [activeGame, activeMovie, historyIdx, playtimeDirty, flushCloudSync]);

  const handleForward = useCallback(() => {
    if (historyIdx < history.length - 1) {
      setActiveGame(null);
      setActiveMovie(null);
      setHistoryIdx((idx) => Math.min(history.length - 1, idx + 1));
    }
  }, [historyIdx, history.length]);

  const handleRefresh = useCallback(() => {
    setRefreshNonce((n) => n + 1);
  }, []);

  const handleBrowseCatalog = useCallback(
    (genre: Genre | 'All' = 'All') => {
      setCatalogGenre(genre);
      navigateToView('catalog');
    },
    [navigateToView]
  );

  const handlePlayGame = useCallback((game: GameItem) => {
    setActiveMovie(null);
    setActiveGame(game);
    setProgress((prev) => recordGameLaunch(prev, game.id));
    setImportantSyncTick((t) => t + 1);
  }, []);

  const handleWatchMovie = useCallback((movie: MovieItem) => {
    setActiveGame(null);
    setActiveMovie(movie);
    setIsMusicPlaying(false);
    setProgress((prev) => recordMovieWatch(prev, movie.id));
    setImportantSyncTick((t) => t + 1);
  }, []);

  const handleToggleFavorite = useCallback((gameId: string) => {
    setProgress((prev) => toggleFavoriteId(prev, gameId));
    setImportantSyncTick((t) => t + 1);
  }, []);

  const handleToggleFavoriteMovie = useCallback((movieId: string) => {
    setProgress((prev) => toggleFavoriteMovieId(prev, movieId));
    setImportantSyncTick((t) => t + 1);
  }, []);

  const handleToggleFavoriteTrack = useCallback((trackId: string) => {
    setProgress((prev) => toggleFavoriteTrackId(prev, trackId));
    setImportantSyncTick((t) => t + 1);
  }, []);

  const handleTickSecond = useCallback((gameId: string) => {
    setProgress((prev) => recordPlaytimeSeconds(prev, gameId, 1));
    setPlaytimeDirty(true);
  }, []);

  const handleUpdatePreferences = useCallback((patch: Partial<HubPreferences>) => {
    if (typeof patch.showQuickDock === 'boolean') {
      setDockOpen(patch.showQuickDock);
    }
    setPreferences((prev) => ({ ...prev, ...patch }));
    setImportantSyncTick((t) => t + 1);
  }, []);

  const handlePlayTrack = useCallback((track: MusicTrack) => {
    setCurrentTrack((prev) => {
      if (prev?.id === track.id) {
        setIsMusicPlaying((playing) => !playing);
        return prev;
      }
      setIsMusicPlaying(true);
      return track;
    });
  }, []);

  const handleStepTrack = useCallback(
    (direction: 1 | -1) => {
      const next = pickNextTrack(allTracks, currentTrack?.id ?? null, direction, shuffleMusic);
      if (next) {
        setCurrentTrack(next);
        setIsMusicPlaying(true);
      }
    },
    [allTracks, currentTrack?.id, shuffleMusic]
  );

  const handleAddCustomTrack = useCallback((track: MusicTrack) => {
    setCustomTracks((prev) => [track, ...prev]);
  }, []);

  const handleSignIn = useCallback(() => {
    setAuthError(null);
    setAuthModalOpen(true);
  }, []);

  const handleEmailAuth = useCallback(async (
    email: string,
    password: string,
    mode: AuthMode
  ): Promise<boolean> => {
    setAuthLoading(true);
    try {
      return mode === 'sign-in'
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    if (playtimeDirty) {
      await flushCloudSync();
    }
    try {
      await signOutAccount();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  }, [playtimeDirty, flushCloudSync]);

  if (isPanicked) {
    return (
      <PanicDecoy
        panicKeyLabel={preferences.panicKey}
        onRestore={() => setIsPanicked(false)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <AuthModal
        isOpen={authModalOpen}
        isLoading={authLoading}
        onClose={() => setAuthModalOpen(false)}
        onEmailAuth={handleEmailAuth}
      />
      <TopBar
        activeView={activeView}
        canGoBack={Boolean(activeGame || activeMovie) || historyIdx > 0}
        canGoForward={!activeGame && !activeMovie && historyIdx < history.length - 1}
        clock24Hour={preferences.clock24Hour}
        dockOpen={dockOpen}
        user={user}
        authLoading={authLoading}
        games={GAME_CATALOG}
        movies={MOVIE_CATALOG}
        tracks={allTracks}
        onBack={handleBack}
        onForward={handleForward}
        onRefresh={handleRefresh}
        onToggleDock={() => setDockOpen((o) => !o)}
        onNavigate={navigateToView}
        onQuickPlayGame={handlePlayGame}
        onQuickWatchMovie={handleWatchMovie}
        onQuickPlayTrack={handlePlayTrack}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onTriggerPanic={() => {
          setIsMusicPlaying(false);
          setIsPanicked(true);
        }}
      />

      <main key={refreshNonce} className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {activeGame ? (
          <PlayStage
            game={activeGame}
            isFavorite={progress.favorites.includes(activeGame.id)}
            totalGamePlaytime={progress.playtimeByGame[activeGame.id] ?? 0}
            externalPaused={isPanicked}
            autoSwitchMirrors={preferences.autoSwitchMirrors}
            onExit={() => {
              setActiveGame(null);
              if (playtimeDirty) void flushCloudSync();
            }}
            onToggleFavorite={handleToggleFavorite}
            onTickSecond={handleTickSecond}
          />
        ) : activeMovie ? (
          <MovieStage
            movie={activeMovie}
            isFavorite={(progress.favoriteMovies ?? []).includes(activeMovie.id)}
            externalPaused={isPanicked}
            onExit={() => setActiveMovie(null)}
            onToggleFavorite={handleToggleFavoriteMovie}
          />
        ) : activeView === 'home' ? (
          <HomeView
            catalog={GAME_CATALOG}
            movies={MOVIE_CATALOG}
            musicCount={allTracks.length}
            progress={progress}
            cardDensity={preferences.cardDensity}
            onPlay={handlePlayGame}
            onToggleFavorite={handleToggleFavorite}
            onWatchMovie={handleWatchMovie}
            onToggleFavoriteMovie={handleToggleFavoriteMovie}
            onBrowseCatalog={handleBrowseCatalog}
            onBrowseMovies={() => navigateToView('movies')}
          />
        ) : activeView === 'catalog' ? (
          <CatalogView
            catalog={GAME_CATALOG}
            progress={progress}
            initialGenre={catalogGenre}
            cardDensity={preferences.cardDensity}
            onPlay={handlePlayGame}
            onToggleFavorite={handleToggleFavorite}
          />
        ) : activeView === 'movies' ? (
          <MoviesView
            movies={MOVIE_CATALOG}
            progress={progress}
            cardDensity={preferences.cardDensity}
            onWatchMovie={handleWatchMovie}
            onToggleFavoriteMovie={handleToggleFavoriteMovie}
          />
        ) : activeView === 'music' ? (
          <MusicView
            tracks={allTracks}
            currentTrackId={currentTrack?.id ?? null}
            isPlaying={isMusicPlaying}
            favoriteTrackIds={progress.favoriteTracks ?? []}
            onPlayTrack={handlePlayTrack}
            onToggleFavoriteTrack={handleToggleFavoriteTrack}
            onAddCustomTrack={handleAddCustomTrack}
          />
        ) : activeView === 'library' ? (
          <LibraryView
            progress={progress}
            musicTracks={allTracks}
            currentTrackId={currentTrack?.id ?? null}
            isMusicPlaying={isMusicPlaying}
            cardDensity={preferences.cardDensity}
            onPlay={handlePlayGame}
            onToggleFavorite={handleToggleFavorite}
            onWatchMovie={handleWatchMovie}
            onToggleFavoriteMovie={handleToggleFavoriteMovie}
            onPlayTrack={handlePlayTrack}
            onBrowseCatalog={() => handleBrowseCatalog('All')}
            onBrowseMovies={() => navigateToView('movies')}
            onBrowseMusic={() => navigateToView('music')}
          />
        ) : (
          <SettingsView
            preferences={preferences}
            progress={progress}
            user={user}
            authLoading={authLoading}
            authError={authError}
            syncStatus={syncStatus}
            syncError={syncError}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncNow={() => void flushCloudSync()}
            onUpdatePreferences={handleUpdatePreferences}
            onTriggerPanic={() => {
              setIsMusicPlaying(false);
              setIsPanicked(true);
            }}
            onImportProgress={(imported) => {
              setProgress(imported);
              setImportantSyncTick((t) => t + 1);
            }}
            onResetProgress={() => {
              setProgress({ ...DEFAULT_PROGRESS });
              setImportantSyncTick((t) => t + 1);
            }}
          />
        )}
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-6 px-6 text-center text-xs text-[var(--text-muted)]">
        VeloHub · {GAME_CATALOG.length.toLocaleString()} Games · {MOVIE_CATALOG.length.toLocaleString()} Movies · {MUSIC_CATALOG.length.toLocaleString()} Music Tracks
      </footer>

      <MusicPlayerBar
        track={currentTrack}
        isPlaying={isMusicPlaying}
        isFavorite={Boolean(currentTrack && (progress.favoriteTracks ?? []).includes(currentTrack.id))}
        shuffle={shuffleMusic}
        repeatOne={repeatOne}
        volume={musicVolume}
        autoLevelAudio={preferences.autoLevelAudio}
        pausedByPanic={isPanicked}
        onTogglePlay={() => setIsMusicPlaying((p) => !p)}
        onPrev={() => handleStepTrack(-1)}
        onNext={() => handleStepTrack(1)}
        onToggleShuffle={() => setShuffleMusic((s) => !s)}
        onToggleRepeat={() => setRepeatOne((r) => !r)}
        onToggleFavorite={handleToggleFavoriteTrack}
        onVolumeChange={setMusicVolume}
        onOpenMusicHub={() => navigateToView('music')}
        onClosePlayer={() => {
          setIsMusicPlaying(false);
          setCurrentTrack(null);
        }}
      />
    </div>
  );
}

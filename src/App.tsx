import { useCallback, useEffect, useMemo, useState } from 'react';
import { GameItem, Genre, HubPreferences, HubView, MusicTrack, PlayerProgress } from './types';
import { GAME_CATALOG } from './data/catalog';
import { MUSIC_CATALOG, pickNextTrack } from './data/musicCatalog';
import { applyThemeToDocument } from './data/themes';
import { applyTabCloak } from './utils/cloak';
import {
  DEFAULT_PROGRESS,
  loadPreferences,
  loadProgress,
  recordGameLaunch,
  recordPlaytimeSeconds,
  savePreferences,
  saveProgress,
  toggleFavoriteId,
  toggleFavoriteTrackId,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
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

export default function App() {
  const [preferences, setPreferences] = useState<HubPreferences>(() => loadPreferences());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [activeView, setActiveView] = useState<HubView>('home');
  const [catalogGenre, setCatalogGenre] = useState<Genre | 'All'>('All');
  const [activeGame, setActiveGame] = useState<GameItem | null>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return GAME_CATALOG.find((g) => g.title.toLowerCase() === 'slope') ?? GAME_CATALOG[0] ?? null;
    }
    return null;
  });
  const [isPanicked, setIsPanicked] = useState(false);

  // Persistent Music State across views & games
  const [customTracks, setCustomTracks] = useState<MusicTrack[]>(() => loadSavedCustomTracks());
  const allTracks = useMemo(() => [...customTracks, ...MUSIC_CATALOG], [customTracks]);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [shuffleMusic, setShuffleMusic] = useState(false);
  const [repeatOne, setRepeatOne] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.55);

  useEffect(() => {
    try {
      const persistable = customTracks.filter((t) => !t.url.startsWith('blob:'));
      window.localStorage?.setItem(CUSTOM_TRACKS_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [customTracks]);

  // Sync theme and tab cloak whenever preferences or panic mode change
  useEffect(() => {
    applyThemeToDocument(preferences.themeId, preferences.accentHex);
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

  const handleNavigate = (view: HubView) => {
    setActiveGame(null);
    setActiveView(view);
  };

  const handleBrowseCatalog = (genre: Genre | 'All' = 'All') => {
    setCatalogGenre(genre);
    setActiveGame(null);
    setActiveView('catalog');
  };

  const handlePlayGame = useCallback((game: GameItem) => {
    setActiveGame(game);
    setProgress((prev) => recordGameLaunch(prev, game.id));
  }, []);

  const handleToggleFavorite = useCallback((gameId: string) => {
    setProgress((prev) => toggleFavoriteId(prev, gameId));
  }, []);

  const handleToggleFavoriteTrack = useCallback((trackId: string) => {
    setProgress((prev) => toggleFavoriteTrackId(prev, trackId));
  }, []);

  const handleTickSecond = useCallback((gameId: string) => {
    setProgress((prev) => recordPlaytimeSeconds(prev, gameId, 1));
  }, []);

  const handleUpdatePreferences = useCallback((patch: Partial<HubPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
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
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        onTriggerPanic={() => {
          setIsMusicPlaying(false);
          setIsPanicked(true);
        }}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {activeGame ? (
          <PlayStage
            game={activeGame}
            isFavorite={progress.favorites.includes(activeGame.id)}
            totalGamePlaytime={progress.playtimeByGame[activeGame.id] ?? 0}
            externalPaused={isPanicked}
            onExit={() => setActiveGame(null)}
            onToggleFavorite={handleToggleFavorite}
            onTickSecond={handleTickSecond}
          />
        ) : activeView === 'home' ? (
          <HomeView
            catalog={GAME_CATALOG}
            progress={progress}
            onPlay={handlePlayGame}
            onToggleFavorite={handleToggleFavorite}
            onBrowseCatalog={handleBrowseCatalog}
          />
        ) : activeView === 'catalog' ? (
          <CatalogView
            catalog={GAME_CATALOG}
            progress={progress}
            initialGenre={catalogGenre}
            onPlay={handlePlayGame}
            onToggleFavorite={handleToggleFavorite}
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
            onPlay={handlePlayGame}
            onToggleFavorite={handleToggleFavorite}
            onPlayTrack={handlePlayTrack}
            onBrowseCatalog={() => handleBrowseCatalog('All')}
            onBrowseMusic={() => handleNavigate('music')}
          />
        ) : (
          <SettingsView
            preferences={preferences}
            progress={progress}
            onUpdatePreferences={handleUpdatePreferences}
            onTriggerPanic={() => {
              setIsMusicPlaying(false);
              setIsPanicked(true);
            }}
            onImportProgress={(imported) => setProgress(imported)}
            onResetProgress={() => setProgress({ ...DEFAULT_PROGRESS })}
          />
        )}
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-6 px-6 text-center text-xs text-[var(--text-muted)]">
        VeloHub · Static GitHub Pages Edition · {GAME_CATALOG.length.toLocaleString()} Online Games · {MUSIC_CATALOG.length.toLocaleString()} Music Tracks & Streams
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
        onOpenMusicHub={() => handleNavigate('music')}
        onClosePlayer={() => {
          setIsMusicPlaying(false);
          setCurrentTrack(null);
        }}
      />
    </div>
  );
}

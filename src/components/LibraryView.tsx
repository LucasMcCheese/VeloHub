import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Folder,
  FolderPlus,
  ListMusic,
  Pause,
  Play,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { CardDensity, GameFolder, GameItem, MusicPlaylist, MusicTrack, PlayerProgress } from '../types';
import { GAME_BY_ID } from '../data/catalog';
import { GameCard } from './GameCard';
import { formatPlaytime, getTotalPlaytime } from '../utils/storage';
import { FOLDER_COLORS } from '../utils/collections';

interface LibraryViewProps {
  progress: PlayerProgress;
  musicTracks: MusicTrack[];
  currentTrackId: string | null;
  isMusicPlaying: boolean;
  cardDensity: CardDensity;
  onPlay: (game: GameItem) => void;
  onToggleFavorite: (gameId: string) => void;
  onPlayTrack: (track: MusicTrack) => void;
  onPlayPlaylist: (playlist: MusicPlaylist) => void;
  onCreateGameFolder: (name: string, colorHex?: string, initialGameIds?: string[]) => GameFolder | null;
  onRenameGameFolder: (folderId: string, name: string, colorHex?: string) => void;
  onDeleteGameFolder: (folderId: string) => void;
  onToggleGameInFolder: (folderId: string, gameId: string) => void;
  onBrowseCatalog: () => void;
  onBrowseMusic: () => void;
}

type LibraryTab = 'favorites' | 'recent' | 'top';
type FolderSort = 'added' | 'most-played' | 'az';

export const LibraryView: React.FC<LibraryViewProps> = ({
  progress,
  musicTracks,
  currentTrackId,
  isMusicPlaying,
  cardDensity,
  onPlay,
  onToggleFavorite,
  onPlayTrack,
  onPlayPlaylist,
  onCreateGameFolder,
  onRenameGameFolder,
  onDeleteGameFolder,
  onToggleGameInFolder,
  onBrowseCatalog,
  onBrowseMusic,
}) => {
  const [tab, setTab] = useState<LibraryTab>('favorites');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [folderSort, setFolderSort] = useState<FolderSort>('added');

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<string>(FOLDER_COLORS[0]);

  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string>(FOLDER_COLORS[0]);

  const gameFolders = progress.gameFolders ?? [];
  const playlists = progress.playlists ?? [];

  const activeFolder = useMemo(
    () => (selectedFolderId ? gameFolders.find((f) => f.id === selectedFolderId) ?? null : null),
    [gameFolders, selectedFolderId]
  );

  const mostPlayedIds = useMemo(
    () =>
      Object.entries(progress.playtimeByGame)
        .filter(([, secs]) => secs > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([id]) => id),
    [progress.playtimeByGame]
  );

  const games = useMemo(() => {
    if (activeFolder) {
      const list = activeFolder.gameIds
        .map((id) => GAME_BY_ID[id])
        .filter((g): g is GameItem => Boolean(g));
      if (folderSort === 'most-played') {
        return [...list].sort(
          (a, b) => (progress.playtimeByGame[b.id] ?? 0) - (progress.playtimeByGame[a.id] ?? 0)
        );
      }
      if (folderSort === 'az') {
        return [...list].sort((a, b) => a.title.localeCompare(b.title));
      }
      return list;
    }

    const ids =
      tab === 'favorites'
        ? progress.favorites
        : tab === 'recent'
          ? progress.recentIds
          : mostPlayedIds;
    return ids.map((id) => GAME_BY_ID[id]).filter((g): g is GameItem => Boolean(g));
  }, [activeFolder, folderSort, tab, progress.favorites, progress.recentIds, mostPlayedIds, progress.playtimeByGame]);

  const activeFolderPlaytime = useMemo(() => {
    if (!activeFolder) return 0;
    return activeFolder.gameIds.reduce(
      (sum, id) => sum + (progress.playtimeByGame[id] ?? 0),
      0
    );
  }, [activeFolder, progress.playtimeByGame]);

  const favTrackIds = progress.favoriteTracks ?? [];
  const favTracks = favTrackIds
    .map((id) => musicTracks.find((t) => t.id === id))
    .filter((t): t is MusicTrack => Boolean(t));

  const totalSeconds = getTotalPlaytime(progress);
  const totalSessions = Object.values(progress.playCounts).reduce((a, b) => a + b, 0);

  const gridClass =
    cardDensity === 'compact'
      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'
      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4';

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const created = onCreateGameFolder(newFolderName, newFolderColor);
    if (created) {
      setNewFolderName('');
      setCreatingFolder(false);
      setSelectedFolderId(created.id);
    }
  };

  const handleEditFolderSubmit = (e: React.FormEvent, folderId: string) => {
    e.preventDefault();
    onRenameGameFolder(folderId, editName, editColor);
    setEditingFolderId(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Your Library
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] font-mono-num">
            {progress.favorites.length} favorites · {gameFolders.length} folders · {playlists.length} playlists · {formatPlaytime(totalSeconds)} logged · {totalSessions} sessions
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] self-start">
          <button
            type="button"
            onClick={() => {
              setSelectedFolderId(null);
              setTab('favorites');
            }}
            className={`vh-control px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              !activeFolder && tab === 'favorites'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            Favorites ({progress.favorites.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedFolderId(null);
              setTab('recent');
            }}
            className={`vh-control px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              !activeFolder && tab === 'recent'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            Recent ({progress.recentIds.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedFolderId(null);
              setTab('top');
            }}
            className={`vh-control px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              !activeFolder && tab === 'top'
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            Most Played ({mostPlayedIds.length})
          </button>
        </div>
      </div>

      {/* Custom Game Folders Bar */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Folder className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Game Folders & Collections
            </h2>
            <span className="text-xs font-mono-num text-[var(--text-muted)]">
              ({gameFolders.length})
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCreatingFolder((v) => !v)}
            className="vh-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <FolderPlus className="w-3.5 h-3.5 text-[var(--accent)]" />
            New Folder
          </button>
        </div>

        {creatingFolder && (
          <form onSubmit={handleCreateFolderSubmit} className="flex flex-wrap items-center gap-2.5 pt-1">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name (e.g. Speedruns, Car Games)"
              aria-label="New game folder name"
              autoFocus
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex items-center gap-1.5">
              {FOLDER_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setNewFolderColor(hex)}
                  aria-label={`Folder color ${hex}`}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    newFolderColor === hex ? 'border-white scale-110' : 'border-white/20 opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="vh-control px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingFolder(false);
                setNewFolderName('');
              }}
              className="vh-control px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
            >
              Cancel
            </button>
          </form>
        )}

        {gameFolders.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Create folders to organize games by mood, speedrun route, or local 2-player favorites. You can also tag games directly from any card.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {gameFolders.map((folder) => {
              const active = selectedFolderId === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setSelectedFolderId(active ? null : folder.id)}
                  className={`vh-control inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: folder.colorHex }}
                  />
                  <span>{folder.name}</span>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {folder.gameIds.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Folder Toolbar */}
      {activeFolder && (
        <section className="rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {editingFolderId === activeFolder.id ? (
            <form
              onSubmit={(e) => handleEditFolderSubmit(e, activeFolder.id)}
              className="flex flex-wrap items-center gap-2.5 flex-1"
            >
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                aria-label="Edit folder name"
                autoFocus
                className="px-3 py-1.5 rounded-lg text-sm bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <div className="flex items-center gap-1.5">
                {FOLDER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setEditColor(hex)}
                    aria-label={`Set folder color ${hex}`}
                    className={`w-5 h-5 rounded-full border ${
                      editColor === hex ? 'border-white scale-110' : 'border-white/20 opacity-75'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="vh-control px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingFolderId(null)}
                className="vh-control px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: activeFolder.colorHex }}
              />
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)] truncate">
                  {activeFolder.name}
                </h2>
                <p className="text-xs font-mono-num text-[var(--text-muted)]">
                  {games.length} games · {formatPlaytime(activeFolderPlaytime)} logged
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={folderSort}
              onChange={(e) => setFolderSort(e.target.value as FolderSort)}
              aria-label="Sort games in folder"
              className="px-2.5 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            >
              <option value="added">Sort: Date Added</option>
              <option value="most-played">Sort: Most Playtime</option>
              <option value="az">Sort: Title A–Z</option>
            </select>

            <button
              type="button"
              disabled={games.length === 0}
              onClick={() => {
                const pick = games[Math.floor(Math.random() * games.length)];
                if (pick) onPlay(pick);
              }}
              className="vh-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-40"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Random
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingFolderId(activeFolder.id);
                setEditName(activeFolder.name);
                setEditColor(activeFolder.colorHex);
              }}
              aria-label="Edit folder"
              className="vh-control p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const delId = activeFolder.id;
                setSelectedFolderId(null);
                onDeleteGameFolder(delId);
              }}
              aria-label="Delete folder"
              className="vh-control p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Games Section */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {activeFolder
              ? `${activeFolder.name} Games`
              : tab === 'favorites'
                ? 'Favorite Games'
                : tab === 'recent'
                  ? 'Recently Played Games'
                  : 'Most Played Games'}
          </h2>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
          >
            Explore Games
          </button>
        </div>

        {games.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-2.5">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {activeFolder
                ? `No games in "${activeFolder.name}" yet`
                : tab === 'favorites'
                  ? 'No favorite games yet'
                  : tab === 'recent'
                    ? 'No recently played games'
                    : 'No playtime recorded yet'}
            </p>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              {activeFolder
                ? 'Click the folder icon on any game card across Home, Catalog, or inside a game session to add titles here.'
                : tab === 'favorites'
                  ? 'Tap the heart icon on any game card or inside the play stage to pin titles here.'
                  : 'Launch any game from the catalog to automatically track your session history and playtime.'}
            </p>
          </div>
        ) : (
          <div className={gridClass}>
            {games.map((game, idx) => (
              <GameCard
                key={game.id}
                game={game}
                isFavorite={progress.favorites.includes(game.id)}
                playtimeSeconds={progress.playtimeByGame[game.id] ?? 0}
                cardDensity={cardDensity}
                staggerIndex={idx}
                folders={gameFolders}
                onPlay={onPlay}
                onToggleFavorite={onToggleFavorite}
                onToggleFolder={onToggleGameInFolder}
                onCreateFolder={onCreateGameFolder}
              />
            ))}
          </div>
        )}
      </section>

      {/* Saved Music Playlists & Tracks */}
      {!activeFolder && tab === 'favorites' && (
        <section className="space-y-5 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Saved Music & Playlists
            </h2>
            <button
              type="button"
              onClick={onBrowseMusic}
              className="vh-control text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
            >
              Open Music Studio
            </button>
          </div>

          {playlists.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onPlayPlaylist(pl)}
                  className="vh-surface-card vh-surface-card-interactive p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] text-left flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent)] shrink-0">
                      <ListMusic className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {pl.name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] font-mono-num">
                        {pl.trackIds.length} tracks · Playlist
                      </p>
                    </div>
                  </div>
                  <Play className="w-4 h-4 text-[var(--accent)] shrink-0" />
                </button>
              ))}
            </div>
          )}

          {favTracks.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Heart any radio station or song in Music Studio to save it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {favTracks.map((track) => {
                const active = currentTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onPlayTrack(track)}
                    className={`vh-surface-card vh-surface-card-interactive p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {track.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {track.artist} · {track.subgenre && track.subgenre !== track.category ? `${track.category} · ${track.subgenre}` : track.category}
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent)] shrink-0">
                      {active && isMusicPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

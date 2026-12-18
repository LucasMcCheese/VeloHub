export type Genre =
  | 'Action'
  | 'Platformer'
  | 'Shooter'
  | 'Racing'
  | 'Sports'
  | 'Puzzle'
  | 'Strategy'
  | 'Horror'
  | 'Retro';

export interface GameMirror {
  label: string;
  mode: 'iframe-src' | 'srcdoc-html';
  url: string;
  baseUrl?: string;
}

export interface GameItem {
  id: string;
  title: string;
  genre: Genre;
  coverUrl: string;
  featured: boolean;
  popularity: number;
  author: string;
  mirrors: GameMirror[];
}

export type MovieGenre =
  | 'Animation'
  | 'Sci-Fi & Horror'
  | 'Mystery & Noir'
  | 'Comedy'
  | 'Action & Adventure'
  | 'Classic Cinema';

export interface MovieMirror {
  label: string;
  mode: 'video-mp4' | 'iframe-src';
  url: string;
}

export interface MovieItem {
  id: string;
  title: string;
  year: number;
  genre: MovieGenre;
  director: string;
  runtimeMinutes: number;
  description: string;
  posterUrl: string;
  mirrors: MovieMirror[];
}

export type MusicCategory =
  | 'NCS'
  | 'Live Radio'
  | 'Lofi & Focus'
  | 'Indie & Hip-Hop'
  | 'Game OSTs'
  | 'Royalty-Free'
  | 'Custom';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  category: MusicCategory;
  subgenre?: string;
  url: string;
  isLive?: boolean;
}

export type ThemeId =
  | 'velodock'
  | 'midnight'
  | 'obsidian'
  | 'slate'
  | 'mocha'
  | 'abyss'
  | 'carbon'
  | 'dusk';

export type CloakPresetId =
  | 'none'
  | 'classroom'
  | 'drive'
  | 'desmos'
  | 'canvas'
  | 'wikipedia'
  | 'custom';

export type CardDensity = 'comfortable' | 'compact';
export type StartupView = 'home' | 'catalog' | 'music';
export type SurfaceStyle = 'matte' | 'glass' | 'crisp';
export type CornerStyle = 'sharp' | 'rounded' | 'soft';
export type BackdropStyle = 'aurora' | 'grid' | 'spotlight' | 'clean';
export type AnimationSpeed = 'smooth' | 'snappy' | 'minimal';

export interface HubPreferences {
  themeId: ThemeId;
  accentHex: string;
  surfaceStyle: SurfaceStyle;
  cornerStyle: CornerStyle;
  backdropStyle: BackdropStyle;
  animationSpeed: AnimationSpeed;
  cloakPreset: CloakPresetId;
  customCloakTitle: string;
  panicKey: string;
  soundEnabled: boolean;
  autoLevelAudio: boolean;
  cardDensity: CardDensity;
  showQuickDock: boolean;
  clock24Hour: boolean;
  reduceMotion: boolean;
  autoSwitchMirrors: boolean;
  defaultView: StartupView;
}

export type VisualizerMode = 'spectrum' | 'waveform' | 'mirror';

export interface MusicPlaylist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface GameFolder {
  id: string;
  name: string;
  colorHex: string;
  gameIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface PlayerProgress {
  favorites: string[];
  recentIds: string[];
  playtimeByGame: Record<string, number>;
  highScores: Record<string, number>;
  playCounts: Record<string, number>;
  favoriteTracks?: string[];
  favoriteMovies?: string[];
  recentMovieIds?: string[];
  playlists?: MusicPlaylist[];
  gameFolders?: GameFolder[];
}

export type HubView = 'home' | 'catalog' | 'music' | 'library' | 'settings';

export type CatalogSort = 'featured' | 'most-played' | 'az';

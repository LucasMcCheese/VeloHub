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

export type ThemeId = 'velodock' | 'midnight' | 'obsidian' | 'slate' | 'mocha';

export type CloakPresetId =
  | 'none'
  | 'classroom'
  | 'drive'
  | 'desmos'
  | 'canvas'
  | 'wikipedia'
  | 'custom';

export type CardDensity = 'comfortable' | 'compact';
export type StartupView = 'home' | 'catalog' | 'movies' | 'music';

export interface HubPreferences {
  themeId: ThemeId;
  accentHex: string;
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

export interface PlayerProgress {
  favorites: string[];
  recentIds: string[];
  playtimeByGame: Record<string, number>;
  highScores: Record<string, number>;
  playCounts: Record<string, number>;
  favoriteTracks?: string[];
  favoriteMovies?: string[];
  recentMovieIds?: string[];
}

export type HubView = 'home' | 'catalog' | 'movies' | 'music' | 'library' | 'settings';

export type CatalogSort = 'featured' | 'most-played' | 'az';

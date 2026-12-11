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

export type ThemeId = 'midnight' | 'obsidian' | 'slate' | 'mocha';

export type CloakPresetId =
  | 'none'
  | 'classroom'
  | 'drive'
  | 'desmos'
  | 'canvas'
  | 'wikipedia'
  | 'custom';

export interface HubPreferences {
  themeId: ThemeId;
  accentHex: string;
  cloakPreset: CloakPresetId;
  customCloakTitle: string;
  panicKey: string;
  soundEnabled: boolean;
  autoLevelAudio: boolean;
}

export interface PlayerProgress {
  favorites: string[];
  recentIds: string[];
  playtimeByGame: Record<string, number>;
  highScores: Record<string, number>;
  playCounts: Record<string, number>;
  favoriteTracks?: string[];
}

export type HubView = 'home' | 'catalog' | 'music' | 'library' | 'settings';

export type CatalogSort = 'featured' | 'most-played' | 'az';

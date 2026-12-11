import { ThemeId } from '../types';

export interface DarkThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  canvas: string;
  surface: string;
  surfaceHover: string;
  elevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
}

export const DARK_THEMES: Record<ThemeId, DarkThemeDefinition> = {
  velodock: {
    id: 'velodock',
    name: 'Velo Dock',
    description: 'Deep obsidian-indigo launcher glass with crisp periwinkle highlights',
    canvas: '#070A14',
    surface: '#0D1224',
    surfaceHover: '#131A33',
    elevated: '#121932',
    borderSubtle: 'rgba(148, 163, 224, 0.13)',
    borderStrong: 'rgba(148, 163, 224, 0.25)',
    textPrimary: '#F3F6FF',
    textSecondary: '#9AA7C7',
    textMuted: '#6A7799',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    description: 'Deep cool slate canvas with crisp charcoal elevation',
    canvas: '#0B0E14',
    surface: '#121722',
    surfaceHover: '#181F2E',
    elevated: '#171E2B',
    borderSubtle: 'rgba(255, 255, 255, 0.08)',
    borderStrong: 'rgba(255, 255, 255, 0.16)',
    textPrimary: '#F4F6FA',
    textSecondary: '#9CA6B8',
    textMuted: '#6C7689',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    description: 'Pure neutral carbon dark with razor-sharp contrast',
    canvas: '#09090B',
    surface: '#111114',
    surfaceHover: '#19191E',
    elevated: '#18181D',
    borderSubtle: 'rgba(255, 255, 255, 0.09)',
    borderStrong: 'rgba(255, 255, 255, 0.18)',
    textPrimary: '#FAFAFA',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
  },
  slate: {
    id: 'slate',
    name: 'Slate',
    description: 'Cool architectural navy-slate palette for extended play',
    canvas: '#0F172A',
    surface: '#162033',
    surfaceHover: '#1E293B',
    elevated: '#1B273D',
    borderSubtle: 'rgba(226, 232, 240, 0.1)',
    borderStrong: 'rgba(226, 232, 240, 0.2)',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
  },
  mocha: {
    id: 'mocha',
    name: 'Mocha',
    description: 'Warm espresso charcoal surface with low eye-strain contrast',
    canvas: '#12100E',
    surface: '#1A1714',
    surfaceHover: '#231F1B',
    elevated: '#211D19',
    borderSubtle: 'rgba(250, 245, 238, 0.09)',
    borderStrong: 'rgba(250, 245, 238, 0.18)',
    textPrimary: '#F6F2EC',
    textSecondary: '#B3AAA0',
    textMuted: '#7F776E',
  },
};

export interface AccentSwatch {
  id: string;
  name: string;
  hex: string;
}

export const ACCENT_SWATCHES: AccentSwatch[] = [
  { id: 'indigo', name: 'Indigo', hex: '#818CF8' },
  { id: 'amber', name: 'Amber', hex: '#F59E0B' },
  { id: 'emerald', name: 'Emerald', hex: '#10B981' },
  { id: 'cobalt', name: 'Cobalt', hex: '#3B82F6' },
  { id: 'crimson', name: 'Crimson', hex: '#EF4444' },
  { id: 'violet', name: 'Violet', hex: '#8B5CF6' },
  { id: 'cyan', name: 'Glacier', hex: '#06B6D4' },
];

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(129, 140, 248, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applyThemeToDocument(themeId: ThemeId, accentHex: string): void {
  if (typeof document === 'undefined') return;
  const theme = DARK_THEMES[themeId] ?? DARK_THEMES.velodock;
  const validHex = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#818CF8';
  const contrastText = getRelativeLuminance(validHex) > 0.42 ? '#070A14' : '#FFFFFF';
  const root = document.documentElement;

  root.style.setProperty('--bg-canvas', theme.canvas);
  root.style.setProperty('--bg-surface', theme.surface);
  root.style.setProperty('--bg-surface-hover', theme.surfaceHover);
  root.style.setProperty('--bg-elevated', theme.elevated);
  root.style.setProperty('--border-subtle', theme.borderSubtle);
  root.style.setProperty('--border-strong', theme.borderStrong);
  root.style.setProperty('--text-primary', theme.textPrimary);
  root.style.setProperty('--text-secondary', theme.textSecondary);
  root.style.setProperty('--text-muted', theme.textMuted);
  root.style.setProperty('--accent', validHex);
  root.style.setProperty('--accent-contrast', contrastText);
  root.style.setProperty('--accent-soft', hexToRgba(validHex, 0.16));
}

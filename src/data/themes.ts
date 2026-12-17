import {
  AnimationSpeed,
  BackdropStyle,
  CornerStyle,
  SurfaceStyle,
  ThemeId,
} from '../types';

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
  abyss: {
    id: 'abyss',
    name: 'Abyss',
    description: 'Deep oceanic trench black with crisp steel-blue framing',
    canvas: '#04080F',
    surface: '#09111E',
    surfaceHover: '#0E192D',
    elevated: '#0D1729',
    borderSubtle: 'rgba(125, 179, 240, 0.12)',
    borderStrong: 'rgba(125, 179, 240, 0.24)',
    textPrimary: '#F0F6FF',
    textSecondary: '#8CA3C4',
    textMuted: '#5C7294',
  },
  carbon: {
    id: 'carbon',
    name: 'Carbon',
    description: 'Tactile dark graphite tones with matte studio contrast',
    canvas: '#0C0D10',
    surface: '#14161B',
    surfaceHover: '#1C1F26',
    elevated: '#1A1D24',
    borderSubtle: 'rgba(255, 255, 255, 0.08)',
    borderStrong: 'rgba(255, 255, 255, 0.17)',
    textPrimary: '#F5F6F8',
    textSecondary: '#A3A8B4',
    textMuted: '#6D7380',
  },
  dusk: {
    id: 'dusk',
    name: 'Dusk',
    description: 'Muted twilight indigo surfaces balanced for night sessions',
    canvas: '#0D0B14',
    surface: '#151223',
    surfaceHover: '#1E1A31',
    elevated: '#1B172D',
    borderSubtle: 'rgba(196, 181, 253, 0.12)',
    borderStrong: 'rgba(196, 181, 253, 0.24)',
    textPrimary: '#F6F4FF',
    textSecondary: '#ABA3C8',
    textMuted: '#756D94',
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
  { id: 'coral', name: 'Coral', hex: '#FB7185' },
  { id: 'lime', name: 'Volt', hex: '#84CC16' },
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

export interface VisualCustomizationOptions {
  surfaceStyle?: SurfaceStyle;
  cornerStyle?: CornerStyle;
  backdropStyle?: BackdropStyle;
  animationSpeed?: AnimationSpeed;
}

export function applyThemeToDocument(
  themeId: ThemeId,
  accentHex: string,
  options: VisualCustomizationOptions = {}
): void {
  if (typeof document === 'undefined') return;
  const theme = DARK_THEMES[themeId] ?? DARK_THEMES.midnight;
  const validHex = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#F59E0B';
  const contrastText = getRelativeLuminance(validHex) > 0.42 ? '#070A14' : '#FFFFFF';
  const root = document.documentElement;

  const surfaceStyle = options.surfaceStyle ?? 'glass';
  const cornerStyle = options.cornerStyle ?? 'rounded';
  const backdropStyle = options.backdropStyle ?? 'grid';
  const animationSpeed = options.animationSpeed ?? 'smooth';

  const cardRadius = cornerStyle === 'sharp' ? '8px' : cornerStyle === 'soft' ? '20px' : '14px';
  const controlRadius = cornerStyle === 'sharp' ? '6px' : cornerStyle === 'soft' ? '12px' : '9px';

  const surfaceResolved =
    surfaceStyle === 'glass'
      ? hexToRgba(theme.surface, 0.76)
      : surfaceStyle === 'crisp'
        ? theme.canvas
        : theme.surface;

  const borderSubtleResolved =
    surfaceStyle === 'crisp' ? theme.borderStrong : theme.borderSubtle;

  const animDuration =
    animationSpeed === 'snappy' ? '150ms' : animationSpeed === 'minimal' ? '90ms' : '260ms';

  root.style.setProperty('--bg-canvas', theme.canvas);
  root.style.setProperty('--bg-surface', surfaceResolved);
  root.style.setProperty('--bg-surface-solid', theme.surface);
  root.style.setProperty('--bg-surface-hover', theme.surfaceHover);
  root.style.setProperty('--bg-elevated', theme.elevated);
  root.style.setProperty('--border-subtle', borderSubtleResolved);
  root.style.setProperty('--border-strong', theme.borderStrong);
  root.style.setProperty('--text-primary', theme.textPrimary);
  root.style.setProperty('--text-secondary', theme.textSecondary);
  root.style.setProperty('--text-muted', theme.textMuted);
  root.style.setProperty('--accent', validHex);
  root.style.setProperty('--accent-contrast', contrastText);
  root.style.setProperty('--accent-soft', hexToRgba(validHex, 0.16));
  root.style.setProperty('--accent-glow', hexToRgba(validHex, 0.28));
  root.style.setProperty('--radius-card', cardRadius);
  root.style.setProperty('--radius-control', controlRadius);
  root.style.setProperty('--surface-blur', surfaceStyle === 'glass' ? '14px' : '0px');
  root.style.setProperty('--motion-duration', animDuration);

  root.dataset.surfaceStyle = surfaceStyle;
  root.dataset.cornerStyle = cornerStyle;
  root.dataset.backdropStyle = backdropStyle;
  root.dataset.animationSpeed = animationSpeed;
}

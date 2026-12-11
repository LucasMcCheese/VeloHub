import { CloakPresetId } from '../types';

export interface CloakPreset {
  id: CloakPresetId;
  label: string;
  title: string;
  faviconColor: string;
  faviconGlyph: string;
}

export const CLOAK_PRESETS: Record<CloakPresetId, CloakPreset> = {
  none: {
    id: 'none',
    label: 'Default (VeloHub)',
    title: 'VeloHub — Minimalist Game & Utility Hub',
    faviconColor: '#F59E0B',
    faviconGlyph: 'V',
  },
  classroom: {
    id: 'classroom',
    label: 'Google Classroom',
    title: 'Home — Classroom',
    faviconColor: '#1E8E3E',
    faviconGlyph: 'C',
  },
  drive: {
    id: 'drive',
    label: 'Google Drive',
    title: 'My Drive — Google Drive',
    faviconColor: '#1A73E8',
    faviconGlyph: 'D',
  },
  desmos: {
    id: 'desmos',
    label: 'Desmos Graphing',
    title: 'Desmos | Graphing Calculator',
    faviconColor: '#2563EB',
    faviconGlyph: 'f',
  },
  canvas: {
    id: 'canvas',
    label: 'Canvas LMS',
    title: 'Dashboard — Canvas',
    faviconColor: '#E11D48',
    faviconGlyph: 'L',
  },
  wikipedia: {
    id: 'wikipedia',
    label: 'Wikipedia',
    title: 'Linear algebra — Wikipedia',
    faviconColor: '#334155',
    faviconGlyph: 'W',
  },
  custom: {
    id: 'custom',
    label: 'Custom Title',
    title: 'Study Notes',
    faviconColor: '#475569',
    faviconGlyph: 'N',
  },
};

function buildSvgFavicon(color: string, glyph: string): string {
  const safeGlyph = glyph.slice(0, 1).replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="${color}"/><text x="16" y="22" font-family="system-ui,sans-serif" font-size="18" font-weight="700" text-anchor="middle" fill="#ffffff">${safeGlyph}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function applyTabCloak(
  presetId: CloakPresetId,
  customTitle: string,
  isPanicked: boolean
): void {
  if (typeof document === 'undefined') return;

  if (isPanicked) {
    document.title = 'MATH 241 — Linear Algebra & Eigenvalues Notes';
    setFavicon(buildSvgFavicon('#1E8E3E', 'M'));
    return;
  }

  const preset = CLOAK_PRESETS[presetId] ?? CLOAK_PRESETS.none;
  const resolvedTitle =
    presetId === 'custom' && customTitle.trim() ? customTitle.trim() : preset.title;

  document.title = resolvedTitle;
  setFavicon(buildSvgFavicon(preset.faviconColor, preset.faviconGlyph));
}

function setFavicon(href: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

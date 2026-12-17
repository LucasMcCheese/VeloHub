import React from 'react';
import { Cloud, Gamepad2, LogIn, LogOut, Play, RefreshCw, RotateCcw } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import {
  AnimationSpeed,
  BackdropStyle,
  CardDensity,
  CloakPresetId,
  CornerStyle,
  HubPreferences,
  PlayerProgress,
  StartupView,
  SurfaceStyle,
  ThemeId,
} from '../types';
import { ACCENT_SWATCHES, DARK_THEMES } from '../data/themes';
import { CLOAK_PRESETS } from '../utils/cloak';
import { getUserAvatar, getUserDisplayName } from '../utils/supabase';

interface SettingsViewProps {
  preferences: HubPreferences;
  progress: PlayerProgress;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onUpdatePreferences: (patch: Partial<HubPreferences>) => void;
  onTriggerPanic: () => void;
  onImportProgress: (data: PlayerProgress) => void;
  onResetProgress: () => void;
}

const PANIC_KEY_OPTIONS = [
  { key: 'Escape', label: 'Escape (Esc)' },
  { key: '`', label: 'Backtick ( ` )' },
  { key: 'F9', label: 'F9 Key' },
  { key: 'F8', label: 'F8 Key' },
  { key: 'p', label: 'P Key' },
];

const STARTUP_VIEW_OPTIONS: { id: StartupView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'catalog', label: 'Games' },
  { id: 'music', label: 'Music' },
];

const SURFACE_STYLE_OPTIONS: { id: SurfaceStyle; label: string; note: string }[] = [
  { id: 'matte', label: 'Matte Solid', note: 'Clean opaque dark cards' },
  { id: 'glass', label: 'Frosted Glass', note: 'Translucent blur panels' },
  { id: 'crisp', label: 'Crisp Outline', note: 'Deep canvas with sharp borders' },
];

const CORNER_STYLE_OPTIONS: { id: CornerStyle; label: string }[] = [
  { id: 'sharp', label: 'Sharp' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'soft', label: 'Soft' },
];

const BACKDROP_STYLE_OPTIONS: { id: BackdropStyle; label: string; note: string }[] = [
  { id: 'aurora', label: 'Aurora Drift', note: 'Gentle accent ambient wash' },
  { id: 'spotlight', label: 'Spotlight', note: 'Focused radial top glow' },
  { id: 'grid', label: 'Studio Grid', note: 'Subtle architectural lines' },
  { id: 'clean', label: 'Clean Dark', note: 'Zero background texture' },
];

const ANIMATION_SPEED_OPTIONS: { id: AnimationSpeed; label: string }[] = [
  { id: 'smooth', label: 'Smooth' },
  { id: 'snappy', label: 'Snappy' },
  { id: 'minimal', label: 'Minimal' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  progress,
  user,
  authLoading,
  authError,
  syncStatus,
  syncError,
  onSignIn,
  onSignOut,
  onSyncNow,
  onUpdatePreferences,
  onTriggerPanic,
  onImportProgress,
  onResetProgress,
}) => {
  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ preferences, progress }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'velohub-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.progress) onImportProgress(parsed.progress);
        if (parsed.preferences) onUpdatePreferences(parsed.preferences);
      } catch {
        // Ignore malformed files
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-4xl space-y-10">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your cloud account, dark dock appearance, startup defaults, playback behavior, and privacy cloaking.
        </p>
      </div>

      {/* Account & Cloud Sync */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          {user ? (
            <>
              <div className="flex items-center gap-3.5 min-w-0">
                {getUserAvatar(user) ? (
                  <img
                    src={getUserAvatar(user) ?? undefined}
                    alt={`${getUserDisplayName(user)} account avatar`}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full border border-[var(--border-strong)] object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] font-bold flex items-center justify-center shrink-0">
                    {getUserDisplayName(user)[0]?.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {getUserDisplayName(user)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {user.email} ·{' '}
                    {syncStatus === 'syncing'
                      ? 'Syncing cloud profile...'
                      : syncStatus === 'synced'
                      ? 'Cloud sync active'
                      : syncStatus === 'error'
                      ? 'Cloud sync retry needed'
                      : 'Signed in'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncStatus === 'syncing'}
                  className="vh-control inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="vh-control inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--accent)] shrink-0">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Cloud Sync & Profile
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)] max-w-lg">
                    Sign in with email to sync your favorites, playtime, and preferences across devices.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="vh-control inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authLoading ? 'Opening sign-in...' : 'Sign In'}
              </button>
            </>
          )}
        </div>

        {syncError && (
          <p role="alert" className="text-xs text-rose-400 px-1">
            {syncError}
          </p>
        )}

        {authError && (
          <p className="text-xs text-rose-400 px-1">{authError}</p>
        )}
      </section>

      {/* Theme Studio */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Dark Base Theme
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Choose from 8 calibrated dark workspace palettes.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({
                themeId: 'midnight',
                accentHex: '#F59E0B',
                surfaceStyle: 'glass',
                cornerStyle: 'rounded',
                backdropStyle: 'grid',
                animationSpeed: 'smooth',
              })
            }
            className="vh-control inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Visuals
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(Object.keys(DARK_THEMES) as ThemeId[]).map((id) => {
            const theme = DARK_THEMES[id];
            const active = preferences.themeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onUpdatePreferences({ themeId: id })}
                aria-pressed={active}
                className={`vh-surface-card vh-control text-left p-4 border ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {theme.name}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/20"
                      style={{ backgroundColor: theme.canvas }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/20"
                      style={{ backgroundColor: theme.surface }}
                    />
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {theme.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Accent Color Picker */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Accent Color
        </h2>
        <div className="flex flex-wrap items-center gap-2.5">
          {ACCENT_SWATCHES.map((swatch) => {
            const active = preferences.accentHex.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => onUpdatePreferences({ accentHex: swatch.hex })}
                aria-label={`Set accent ${swatch.name}`}
                className={`vh-control inline-flex items-center gap-2 px-3.5 py-2 border text-xs font-medium ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full"
                  style={{ backgroundColor: swatch.hex }}
                />
                {swatch.name}
              </button>
            );
          })}

          <label className="vh-control inline-flex items-center gap-2 px-3 py-1.5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] cursor-pointer hover:border-[var(--border-strong)]">
            <span>Custom</span>
            <input
              type="color"
              value={preferences.accentHex}
              onChange={(e) => onUpdatePreferences({ accentHex: e.target.value })}
              aria-label="Custom accent color picker"
              className="w-6 h-6 bg-transparent border-0 cursor-pointer"
            />
          </label>
        </div>
      </section>

      {/* Surface, Corners, Backdrop & Animation Studio */}
      <section className="space-y-5 border-t border-[var(--border-subtle)] pt-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Surface, Backdrop & Motion
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Customize card finish, corner radius, ambient canvas style, and UI animation pacing.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Surface Finish</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {SURFACE_STYLE_OPTIONS.find((s) => s.id === preferences.surfaceStyle)?.note}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                {SURFACE_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ surfaceStyle: opt.id })}
                    className={`vh-control px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      preferences.surfaceStyle === opt.id
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Corner Geometry</p>
                <p className="text-xs text-[var(--text-muted)]">Adjust card and control border roundness</p>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                {CORNER_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ cornerStyle: opt.id })}
                    className={`vh-control px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      preferences.cornerStyle === opt.id
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Ambient Backdrop</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {BACKDROP_STYLE_OPTIONS.find((b) => b.id === preferences.backdropStyle)?.note}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                {BACKDROP_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ backdropStyle: opt.id })}
                    className={`vh-control px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      preferences.backdropStyle === opt.id
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Animation Pacing</p>
                <p className="text-xs text-[var(--text-muted)]">Tune view fades and staggered grid motion</p>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                {ANIMATION_SPEED_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ animationSpeed: opt.id })}
                    className={`vh-control px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      preferences.animationSpeed === opt.id
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Theme Card Preview */}
          <div className="lg:col-span-4 vh-surface-card vh-surface-card-interactive border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="aspect-[16/9] rounded-lg border border-white/10 bg-[#070A14] flex flex-col items-center justify-center gap-1.5" style={{ background: 'radial-gradient(circle at 25% 20%, var(--accent-soft), transparent 62%), var(--bg-elevated)' }}>
                <Gamepad2 className="w-5 h-5 text-[var(--accent)]" />
                <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Live Card Preview
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {DARK_THEMES[preferences.themeId]?.name} · {preferences.surfaceStyle}
                </p>
                <p className="text-xs text-[var(--text-muted)] font-mono-num">
                  {preferences.cornerStyle} · {preferences.backdropStyle} · {preferences.animationSpeed}
                </p>
              </div>
            </div>
            <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                <Play className="w-3.5 h-3.5" fill="currentColor" />
                Hover to test lift
              </span>
              <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: preferences.accentHex }} />
            </div>
          </div>
        </div>
      </section>

      {/* Layout, Dock & Startup */}
      <section className="space-y-5 border-t border-[var(--border-subtle)] pt-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Layout, Dock & Startup
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Tailor grid spacing, the quick-launch icon dock, top bar clock, and opening page.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Card Density</p>
              <p className="text-xs text-[var(--text-muted)]">Choose 4-column comfortable or 5-column compact grids</p>
            </div>
            <div className="inline-flex p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shrink-0">
              {(['comfortable', 'compact'] as CardDensity[]).map((density) => (
                <button
                  key={density}
                  type="button"
                  onClick={() => onUpdatePreferences({ cardDensity: density })}
                  className={`vh-control px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
                    preferences.cardDensity === density
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold hover:opacity-90'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  {density}
                </button>
              ))}
            </div>
          </div>

          <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Keep Dock Pinned</p>
              <p className="text-xs text-[var(--text-muted)]">Keep the "Go to" icon dock open after switching pages</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.showQuickDock}
              onClick={() => onUpdatePreferences({ showQuickDock: !preferences.showQuickDock })}
              className={`vh-control px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                preferences.showQuickDock
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              {preferences.showQuickDock ? 'Pinned' : 'Auto-hide'}
            </button>
          </div>

          <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Command Bar Clock</p>
              <p className="text-xs text-[var(--text-muted)]">Switch top bar time between 12-hour and 24-hour format</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.clock24Hour}
              onClick={() => onUpdatePreferences({ clock24Hour: !preferences.clock24Hour })}
              className={`vh-control px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                preferences.clock24Hour
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              {preferences.clock24Hour ? '24-Hour' : '12-Hour'}
            </button>
          </div>

          <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Default Startup View</p>
              <p className="text-xs text-[var(--text-muted)]">Select which section opens first when launching VeloHub</p>
            </div>
            <select
              value={preferences.defaultView}
              onChange={(e) => onUpdatePreferences({ defaultView: e.target.value as StartupView })}
              aria-label="Default startup view"
              className="vh-control px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              {STARTUP_VIEW_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Reduce Motion</p>
              <p className="text-xs text-[var(--text-muted)]">Minimize card hover lift and interface animations</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.reduceMotion}
              onClick={() => onUpdatePreferences({ reduceMotion: !preferences.reduceMotion })}
              className={`vh-control px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                preferences.reduceMotion
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              {preferences.reduceMotion ? 'On' : 'Off'}
            </button>
          </div>

          <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Auto-Switch Mirrors</p>
              <p className="text-xs text-[var(--text-muted)]">Automatically jump to backup CDN hosts when blocked</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.autoSwitchMirrors}
              onClick={() =>
                onUpdatePreferences({ autoSwitchMirrors: !preferences.autoSwitchMirrors })
              }
              className={`vh-control px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                preferences.autoSwitchMirrors
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              {preferences.autoSwitchMirrors ? 'Enabled' : 'Manual'}
            </button>
          </div>
        </div>
      </section>

      {/* Tab Cloaker */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Browser Tab Cloaker
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Disguises the browser tab title and icon instantly across every page.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(Object.keys(CLOAK_PRESETS) as CloakPresetId[]).map((pid) => {
            const preset = CLOAK_PRESETS[pid];
            const active = preferences.cloakPreset === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => onUpdatePreferences({ cloakPreset: pid })}
                className={`vh-control px-3.5 py-2 rounded-lg border text-xs font-medium ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-transparent font-semibold hover:opacity-90'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {preferences.cloakPreset === 'custom' && (
          <div className="max-w-sm">
            <label htmlFor="custom-cloak-title" className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Custom Tab Title
            </label>
            <input
              id="custom-cloak-title"
              type="text"
              value={preferences.customCloakTitle}
              onChange={(e) => onUpdatePreferences({ customCloakTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
            />
          </div>
        )}
      </section>

      {/* Panic Hotkey */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Instant Panic Decoy
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="panic-key-select" className="text-xs text-[var(--text-secondary)]">
              Panic Key:
            </label>
            <select
              id="panic-key-select"
              value={preferences.panicKey}
              onChange={(e) => onUpdatePreferences({ panicKey: e.target.value })}
              className="vh-control px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              {PANIC_KEY_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onTriggerPanic}
            className="vh-control px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            Test Study Mode Now
          </button>
        </div>
      </section>

      {/* Audio Loudness Leveler */}
      <section className="space-y-3 border-t border-[var(--border-subtle)] pt-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Audio Loudness Leveler
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Automatically evens out loud drops and quiet tracks with real-time compression and peak limiting.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.autoLevelAudio}
            aria-label="Auto-level audio"
            onClick={() => onUpdatePreferences({ autoLevelAudio: !preferences.autoLevelAudio })}
            className={`vh-control px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
              preferences.autoLevelAudio
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
            }`}
          >
            {preferences.autoLevelAudio ? 'On (Leveled)' : 'Off (Raw)'}
          </button>
        </div>
      </section>

      {/* Portable Save Backup */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Portable Save Data
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Export or import your favorites, recents, and playtime as JSON when moving between GitHub Pages mirrors.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="vh-control px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
          >
            Export Backup JSON
          </button>
          <label className="vh-control px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)]">
            Import Backup
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={onResetProgress}
            className="vh-control px-4 py-2 rounded-lg text-xs font-medium border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
          >
            Clear Saved Stats
          </button>
        </div>
      </section>
    </div>
  );
};

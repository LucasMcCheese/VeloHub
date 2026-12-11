import React from 'react';
import { CloakPresetId, HubPreferences, PlayerProgress, ThemeId } from '../types';
import { ACCENT_SWATCHES, DARK_THEMES } from '../data/themes';
import { CLOAK_PRESETS } from '../utils/cloak';

interface SettingsViewProps {
  preferences: HubPreferences;
  progress: PlayerProgress;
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

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  progress,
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
    a.download = 'vertex-backup.json';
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
          Customize your dark palette, accent color, browser tab disguise, and panic hotkey.
        </p>
      </div>

      {/* Theme Studio */}
      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Dark Base Theme
        </h2>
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
                className={`text-left p-4 rounded-xl border transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {theme.name}
                  </span>
                  <span
                    className="w-5 h-5 rounded-full border border-white/20"
                    style={{ backgroundColor: theme.canvas }}
                  />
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
        <div className="flex flex-wrap items-center gap-3">
          {ACCENT_SWATCHES.map((swatch) => {
            const active = preferences.accentHex.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => onUpdatePreferences({ accentHex: swatch.hex })}
                aria-label={`Set accent ${swatch.name}`}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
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

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] cursor-pointer">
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
                className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-transparent font-semibold'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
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
              className="px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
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
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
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
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              preferences.autoLevelAudio
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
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
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
          >
            Export Backup JSON
          </button>
          <label className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer hover:bg-[var(--bg-surface-hover)]">
            Import Backup
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={onResetProgress}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
          >
            Clear Saved Stats
          </button>
        </div>
      </section>
    </div>
  );
};

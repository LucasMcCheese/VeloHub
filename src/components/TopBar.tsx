import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Gamepad2,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  Monitor,
  Music2,
  RotateCw,
  Search,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { getUserAvatar, getUserDisplayName } from '../utils/supabase';
import { GameItem, HubView, MusicTrack } from '../types';

interface TopBarProps {
  activeView: HubView;
  canGoBack: boolean;
  canGoForward: boolean;
  clock24Hour: boolean;
  dockOpen: boolean;
  user: User | null;
  authLoading: boolean;
  games: GameItem[];
  tracks: MusicTrack[];
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  onToggleDock: () => void;
  onNavigate: (view: HubView) => void;
  onQuickPlayGame: (game: GameItem) => void;
  onQuickPlayTrack: (track: MusicTrack) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onLaunchVeloOs: () => void;
  onTriggerPanic: () => void;
}

const DOCK_ITEMS: {
  id: HubView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'catalog', label: 'Games', icon: Gamepad2 },
  { id: 'music', label: 'Music', icon: Music2 },
  { id: 'library', label: 'Library', icon: Bookmark },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  canGoBack,
  canGoForward,
  clock24Hour,
  dockOpen,
  user,
  authLoading,
  games,
  tracks,
  onBack,
  onForward,
  onRefresh,
  onToggleDock,
  onNavigate,
  onQuickPlayGame,
  onQuickPlayTrack,
  onSignIn,
  onSignOut,
  onLaunchVeloOs,
  onTriggerPanic,
}) => {
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const formattedClock = useMemo(() => {
    return now.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: !clock24Hour,
    });
  }, [now, clock24Hour]);

  const quickResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { games: [], tracks: [] };
    return {
      games: games.filter((g) => g.title.toLowerCase().includes(q)).slice(0, 5),
      tracks: tracks
        .filter((t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [query, games, tracks]);

  const hasQuickResults =
    quickResults.games.length > 0 || quickResults.tracks.length > 0;

  const activeDockLabel = DOCK_ITEMS.find((d) => d.id === activeView)?.label ?? 'Home';
  const ActiveTabIcon = DOCK_ITEMS.find((d) => d.id === activeView)?.icon ?? Home;

  return (
    <header className="sticky top-0 z-30 pt-2.5 px-3 sm:px-6 bg-[var(--bg-canvas)]/90 backdrop-blur-md">
      <div className="max-w-[1280px] mx-auto space-y-2">
        {/* Browser-Dock Command Bar */}
        <div className="vh-surface-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 sm:px-4 h-12 flex items-center justify-between gap-2 sm:gap-4 shadow-sm">
          {/* Left: History + Brand + Active Tab */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-0.5 text-[var(--text-secondary)]">
              <button
                type="button"
                onClick={onBack}
                disabled={!canGoBack}
                aria-label="Navigate back"
                className="vh-control p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onForward}
                disabled={!canGoForward}
                aria-label="Navigate forward"
                className="vh-control p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRefresh}
                aria-label="Refresh stage"
                className="vh-control p-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="hidden sm:block h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="vh-control font-display text-sm sm:text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 px-1.5 py-1 rounded-lg hover:text-[var(--accent)]"
            >
              VeloHub
            </button>

            <button
              type="button"
              onClick={onToggleDock}
              aria-label="Current tab"
              className="vh-control hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
            >
              <ActiveTabIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              {activeDockLabel}
            </button>
          </div>

          {/* Center: Unified Global Search */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-md min-w-0">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  if (quickResults.games[0]) {
                    onQuickPlayGame(quickResults.games[0]);
                  } else if (quickResults.tracks[0]) {
                    onQuickPlayTrack(quickResults.tracks[0]);
                  }
                  setSearchFocused(false);
                }
              }}
              placeholder="Search games, music..."
              aria-label="Global hub search"
              className="w-full h-8 pl-8 pr-7 rounded-xl text-xs bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear global search"
                className="vh-control absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {searchFocused && query.trim() && (
              <div className="vh-menu-pop absolute left-0 right-0 top-10 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] shadow-2xl p-2 z-50 max-h-80 overflow-y-auto space-y-2">
                {!hasQuickResults ? (
                  <p className="px-3 py-3 text-xs text-[var(--text-muted)]">
                    No matching games or tracks for "{query}".
                  </p>
                ) : (
                  <>
                    {quickResults.games.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                          Games
                        </p>
                        {quickResults.games.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              onQuickPlayGame(g);
                              setSearchFocused(false);
                              setQuery('');
                            }}
                            className="vh-control w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium">{g.title}</span>
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">{g.genre}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {quickResults.tracks.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                          Music
                        </p>
                        {quickResults.tracks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              onQuickPlayTrack(t);
                              setSearchFocused(false);
                              setQuery('');
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium">{t.title}</span>
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">{t.artist}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Launch VeloOS, Dock Toggle, Clock, Account Sign-In, Study Mode */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onLaunchVeloOs}
              className="vh-control hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
            >
              <Monitor className="w-3.5 h-3.5 text-[var(--accent)]" />
              Launch VeloOS
            </button>

            <button
              type="button"
              onClick={onToggleDock}
              aria-label="Toggle app launcher dock"
              aria-expanded={dockOpen}
              title="Go to dock"
              className={`vh-control p-1.5 rounded-lg border ${
                dockOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>

            <span className="hidden lg:inline-block text-xs font-semibold font-mono-num text-[var(--text-primary)] px-1 whitespace-nowrap">
              {formattedClock}
            </span>

            {user ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((o) => !o)}
                  aria-label="Account menu"
                  className="vh-control inline-flex items-center gap-2 px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] text-xs text-[var(--text-primary)] whitespace-nowrap shrink-0"
                >
                  {getUserAvatar(user) ? (
                    <img
                      src={getUserAvatar(user) ?? undefined}
                      alt={`${getUserDisplayName(user)} account avatar`}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] font-bold flex items-center justify-center text-[10px]">
                      {getUserDisplayName(user)[0]?.toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[96px] truncate font-medium">
                    {getUserDisplayName(user).split(' ')[0]}
                  </span>
                </button>

                {profileMenuOpen && (
                  <div className="vh-menu-pop absolute right-0 top-10 w-56 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] shadow-2xl p-2 z-50 space-y-1">
                    <div className="px-2.5 py-2 border-b border-[var(--border-subtle)]">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {getUserDisplayName(user)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {user.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigate('settings');
                      }}
                      className="vh-control w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Account Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onSignOut();
                      }}
                      className="vh-control w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="vh-control inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={onTriggerPanic}
              className="vh-control inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5 sm:hidden" />
              <span className="hidden sm:inline">Study Mode</span>
            </button>
          </div>
        </div>

        {/* Collapsible "Go to" Launcher Dock inspired by user's browser dock reference */}
        {dockOpen && (
          <nav
            aria-label="Quick app launcher"
            className="vh-surface-card vh-dock-enter border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-lg shadow-black/25"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[var(--text-muted)] whitespace-nowrap shrink-0">
                Go to
              </span>

              <div className="flex items-center justify-start sm:justify-center gap-3 sm:gap-5 overflow-x-auto pb-0.5 flex-1">
                {DOCK_ITEMS.map((item, idx) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={active ? 'page' : undefined}
                      style={{ '--stagger': idx } as React.CSSProperties}
                      className="vh-control vh-card-stagger group flex flex-col items-center gap-1.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] p-1"
                    >
                      <span
                        className={`vh-control w-11 h-11 border flex items-center justify-center transition-all duration-150 ${
                          active
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)] shadow-sm'
                            : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] group-hover:border-[var(--border-strong)] group-hover:text-[var(--text-primary)] group-hover:-translate-y-0.5'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <span
                        className={`text-[11px] font-medium whitespace-nowrap ${
                          active
                            ? 'text-[var(--text-primary)] font-semibold'
                            : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onLaunchVeloOs}
                  aria-label="Launch VeloOS"
                  style={{ '--stagger': DOCK_ITEMS.length } as React.CSSProperties}
                  className="vh-control vh-card-stagger group flex flex-col items-center gap-1.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] p-1"
                >
                  <span className="vh-control w-11 h-11 border flex items-center justify-center transition-all duration-150 bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--accent)] group-hover:border-[var(--accent)] group-hover:-translate-y-0.5">
                    <Monitor className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-medium whitespace-nowrap text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                    VeloOS
                  </span>
                </button>
              </div>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
};

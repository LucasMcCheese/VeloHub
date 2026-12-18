import React, { useEffect, useRef, useState } from 'react';
import { Check, Folder, FolderPlus } from 'lucide-react';
import { GameFolder } from '../types';

interface GameFolderPickerProps {
  gameId: string;
  gameTitle: string;
  folders: GameFolder[];
  align?: 'left' | 'right';
  buttonClassName?: string;
  onToggleFolder: (folderId: string, gameId: string) => void;
  onCreateFolder: (name: string, colorHex?: string, initialGameIds?: string[]) => void;
  onOpenChange?: (open: boolean) => void;
}

export const GameFolderPicker: React.FC<GameFolderPickerProps> = ({
  gameId,
  gameTitle,
  folders,
  align = 'right',
  buttonClassName,
  onToggleFolder,
  onCreateFolder,
  onOpenChange,
}) => {
  const [open, setOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  const memberCount = folders.filter((f) => f.gameIds.includes(gameId)).length;

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftName.trim();
    if (!clean) return;
    onCreateFolder(clean, undefined, [gameId]);
    setDraftName('');
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Manage folders for ${gameTitle}`}
        aria-expanded={open}
        title={memberCount > 0 ? `In ${memberCount} folder(s)` : 'Add to Folder'}
        className={
          buttonClassName ??
          `vh-control p-1.5 transition-colors ${
            memberCount > 0 || open
              ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`
        }
      >
        {memberCount > 0 ? <Folder className="w-4 h-4" /> : <FolderPlus className="w-4 h-4" />}
      </button>

      {open && (
        <div
          className={`vh-menu-pop absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } top-9 z-50 w-60 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] shadow-2xl p-2 space-y-1.5`}
        >
          <p className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
            Game Folders
          </p>

          {folders.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-[var(--text-muted)]">
              No custom folders yet. Create one below.
            </p>
          ) : (
            <div className="max-h-40 overflow-y-auto space-y-0.5">
              {folders.map((folder) => {
                const inside = folder.gameIds.includes(gameId);
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => onToggleFolder(folder.id, gameId)}
                    className="vh-control w-full px-2 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: folder.colorHex }}
                      />
                      <span className="truncate">{folder.name}</span>
                    </span>
                    {inside && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleCreate}
            className="pt-1.5 border-t border-[var(--border-subtle)] flex items-center gap-1.5"
          >
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="New folder..."
              aria-label={`New folder for ${gameTitle}`}
              className="flex-1 min-w-0 px-2 py-1 rounded-md text-xs bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="vh-control px-2 py-1 rounded-md text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]"
            >
              Add
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

import { useState, type FormEvent } from 'react';
import { Github, X } from 'lucide-react';
import type { AuthMode } from '../utils/supabase';

interface AuthModalProps {
  isOpen: boolean;
  isLoading: boolean;
  onClose: () => void;
  onEmailAuth: (email: string, password: string, mode: AuthMode) => Promise<boolean>;
  onGitHubAuth: () => Promise<void>;
}

export function AuthModal({
  isOpen,
  isLoading,
  onClose,
  onEmailAuth,
  onGitHubAuth,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const hasSession = await onEmailAuth(email, password, mode);
      if (hasSession) {
        onClose();
      } else {
        setNotice('Check your email for a confirmation link to finish creating your account.');
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Unable to authenticate.');
    }
  };

  const handleGitHub = async () => {
    setError(null);
    try {
      await onGitHubAuth();
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Unable to continue with GitHub.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isLoading) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="relative w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign-in dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 id="auth-modal-title" className="font-display text-xl font-semibold text-[var(--text-primary)]">
          {mode === 'sign-in' ? 'Sign in to VeloHub' : 'Create your VeloHub account'}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Sync your favorites, playtime, and preferences across devices.
        </p>

        <button
          type="button"
          onClick={() => void handleGitHub()}
          disabled={isLoading}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
        >
          <Github className="h-4 w-4" />
          Continue with GitHub
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <span className="h-px flex-1 bg-[var(--border-subtle)]" />
          or continue with email
          <span className="h-px flex-1 bg-[var(--border-subtle)]" />
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
          <label className="block space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            Password
            <input
              type="password"
              autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
              minLength={6}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </label>
          {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
          {notice && <p role="status" className="text-xs text-emerald-400">{notice}</p>}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
          >
            {isLoading ? 'Please wait...' : mode === 'sign-in' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-[var(--text-secondary)]">
          {mode === 'sign-in' ? "Don't have an account?" : 'Already have an account?'}{' '}
          <button
            type="button"
            onClick={() => {
              setMode((current) => current === 'sign-in' ? 'sign-up' : 'sign-in');
              setError(null);
              setNotice(null);
            }}
            className="font-semibold text-[var(--accent)] hover:underline"
          >
            {mode === 'sign-in' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </section>
    </div>
  );
}

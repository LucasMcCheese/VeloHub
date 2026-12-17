import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Pause, RefreshCw, Server } from 'lucide-react';
import { GameItem } from '../types';
import { isFilterRedirectUrl, isValidGameHtml, prepareGameSrcDoc } from '../utils/gameHtml';

interface OnlineGamePlayerProps {
  game: GameItem;
  mirrorIndex: number;
  reloadNonce: number;
  paused: boolean;
  autoSwitchMirrors?: boolean;
  onSwitchMirror: (nextIndex: number) => void;
  onRetry: () => void;
}

const FETCH_TIMEOUT_MS = 8000;
const IFRAME_READY_FALLBACK_MS = 5000;

export const OnlineGamePlayer: React.FC<OnlineGamePlayerProps> = ({
  game,
  mirrorIndex,
  reloadNonce,
  paused,
  autoSwitchMirrors = true,
  onSwitchMirror,
  onRetry,
}) => {
  const mirror = game.mirrors[mirrorIndex] ?? game.mirrors[0];
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [srcDocHtml, setSrcDocHtml] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [fallbackNote, setFallbackNote] = useState('');
  const failedMirrorsRef = useRef<{ gameId: string; failed: Set<number> }>({
    gameId: game.id,
    failed: new Set(),
  });

  if (failedMirrorsRef.current.gameId !== game.id) {
    failedMirrorsRef.current = { gameId: game.id, failed: new Set() };
  }

  useEffect(() => {
    if (reloadNonce > 0) {
      failedMirrorsRef.current.failed.delete(mirrorIndex);
    }
  }, [reloadNonce, mirrorIndex]);

  useEffect(() => {
    if (paused || !mirror) return;

    const controller = new AbortController();
    setStatus('loading');
    setErrorMsg('');
    setFallbackNote('');
    setSrcDocHtml(null);
    let isCleanedUp = false;
    let timedOut = false;

    const tryAutoFallback = (reason: string) => {
      if (isCleanedUp) return false;
      failedMirrorsRef.current.failed.add(mirrorIndex);
      if (autoSwitchMirrors) {
        const nextUntried = game.mirrors.findIndex(
          (_m, idx) => idx !== mirrorIndex && !failedMirrorsRef.current.failed.has(idx)
        );
        if (nextUntried !== -1) {
          setFallbackNote(
            `${mirror.label} blocked or slow — switching to ${game.mirrors[nextUntried].label}...`
          );
          onSwitchMirror(nextUntried);
          return true;
        }
      }
      setFallbackNote('');
      setErrorMsg(reason);
      setStatus('error');
      return false;
    };

    if (mirror.mode === 'iframe-src') {
      const readyTimer = setTimeout(() => {
        if (!isCleanedUp) {
          setStatus((prev) => (prev === 'loading' ? 'ready' : prev));
        }
      }, IFRAME_READY_FALLBACK_MS);

      return () => {
        isCleanedUp = true;
        clearTimeout(readyTimer);
      };
    }

    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, FETCH_TIMEOUT_MS);

    void (async () => {
      try {
        const response = await fetch(mirror.url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Mirror returned HTTP ${response.status}`);
        }
        const raw = await response.text();
        clearTimeout(timeoutId);
        if (isCleanedUp || controller.signal.aborted) return;
        if (isFilterRedirectUrl(response.url)) {
          throw new Error('Mirror redirected to a network filter block page.');
        }
        if (!isValidGameHtml(raw)) {
          throw new Error('Mirror returned a filter block page or invalid game HTML.');
        }

        const baseUrl = mirror.baseUrl ?? new URL('.', mirror.url).href;
        const prepared = prepareGameSrcDoc(raw, baseUrl, mirror.url);
        setFallbackNote('');
        setSrcDocHtml(prepared);
        setStatus('ready');
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        if (isCleanedUp) return;
        if (timedOut) {
          tryAutoFallback('Connection timed out (likely blocked on this network).');
          return;
        }
        if (controller.signal.aborted) return;
        tryAutoFallback(
          err instanceof Error ? err.message : 'Unable to reach this game mirror.'
        );
      }
    })();

    return () => {
      isCleanedUp = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, mirrorIndex, mirror?.url, mirror?.mode, mirror?.baseUrl, paused, reloadNonce, autoSwitchMirrors]);

  if (paused) {
    return (
      <div className="w-full h-full min-h-[480px] flex flex-col items-center justify-center gap-3 bg-[#07090d] text-center px-6">
        <div className="w-12 h-12 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--accent)]">
          <Pause className="w-5 h-5" />
        </div>
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          Session Paused
        </h2>
        <p className="text-xs text-[var(--text-secondary)] max-w-sm">
          Game frame and audio are suspended. Click Resume in the stage header to reload {game.title}.
        </p>
      </div>
    );
  }

  if (!mirror) {
    return (
      <div className="w-full h-full min-h-[480px] flex items-center justify-center bg-[#07090d] text-xs text-[var(--text-muted)]">
        No playable mirror configured for this title.
      </div>
    );
  }

  const hasAltMirror = game.mirrors.length > 1;
  const nextMirrorIndex = (mirrorIndex + 1) % game.mirrors.length;
  const isIframeSrc = mirror.mode === 'iframe-src';

  return (
    <div className="relative w-full h-full min-h-[520px] sm:min-h-[600px] bg-[#05070b] flex-1">
      {status === 'loading' && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#07090d]/95 text-center px-6"
          data-testid="game-loading"
        >
          <Loader2 className="w-7 h-7 animate-spin text-[var(--accent)]" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Loading {game.title}
            </p>
            <p className="text-xs text-[var(--text-muted)] font-mono-num">
              {fallbackNote || `Mirror: ${mirror.label}`}
            </p>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#07090d] text-center px-6">
          <AlertTriangle className="w-8 h-8 text-amber-400" />
          <div className="space-y-1 max-w-md">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Mirror unavailable ({mirror.label})
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {errorMsg || 'This CDN node could not be reached from your network.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {hasAltMirror && (
              <button
                type="button"
                onClick={() => onSwitchMirror(nextMirrorIndex)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90"
              >
                <Server className="w-3.5 h-3.5" />
                Try {game.mirrors[nextMirrorIndex].label}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                failedMirrorsRef.current.failed.clear();
                onRetry();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Mirror
            </button>
          </div>
        </div>
      )}

      {isIframeSrc && status !== 'error' && (
        <iframe
          key={`${game.id}-${mirrorIndex}-${reloadNonce}`}
          data-testid="game-frame"
          src={mirror.url}
          title={game.title}
          tabIndex={0}
          onLoad={() => setStatus('ready')}
          onError={() => {
            failedMirrorsRef.current.failed.add(mirrorIndex);
            if (autoSwitchMirrors) {
              const nextUntried = game.mirrors.findIndex(
                (_m, idx) => idx !== mirrorIndex && !failedMirrorsRef.current.failed.has(idx)
              );
              if (nextUntried !== -1) {
                onSwitchMirror(nextUntried);
                return;
              }
            }
            setErrorMsg('Embedded game frame failed to load.');
            setStatus('error');
          }}
          allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write"
          allowFullScreen
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
          className="block w-full h-full min-h-[520px] sm:min-h-[600px] border-0 bg-[#05070b]"
        />
      )}

      {!isIframeSrc && srcDocHtml && (
        <iframe
          key={`${game.id}-${mirrorIndex}-${reloadNonce}`}
          data-testid="game-frame"
          srcDoc={srcDocHtml}
          title={game.title}
          tabIndex={0}
          allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write"
          allowFullScreen
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
          className="block w-full h-full min-h-[520px] sm:min-h-[600px] border-0 bg-[#05070b]"
        />
      )}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Pause, RefreshCw, Server } from 'lucide-react';
import { GameItem } from '../types';
import { prepareGameSrcDoc } from '../utils/gameHtml';

interface OnlineGamePlayerProps {
  game: GameItem;
  mirrorIndex: number;
  reloadNonce: number;
  paused: boolean;
  autoSwitchMirrors?: boolean;
  onSwitchMirror: (nextIndex: number) => void;
  onRetry: () => void;
}

const FETCH_TIMEOUT_MS = 8500;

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

    if (mirror.mode === 'iframe-src') {
      setSrcDocHtml(null);
      setFallbackNote('');
      const timer = setTimeout(() => {
        setStatus((prev) => (prev === 'loading' ? 'ready' : prev));
      }, 3200);
      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }

    let isCleanedUp = false;
    let timedOut = false;

    setSrcDocHtml(null);
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, FETCH_TIMEOUT_MS);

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

    fetch(mirror.url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Mirror returned HTTP ${res.status}`);
        }
        return res.text();
      })
      .then((raw) => {
        clearTimeout(timeoutId);
        if (isCleanedUp || controller.signal.aborted) return;

        // If a gn-math file references defunct gn-math assets and a non-gn-math mirror exists, hop cleanly
        const hasDefunctGnAssets = /cdn\.jsdelivr\.net\/gh\/gn-math\/assets/i.test(raw);
        if (hasDefunctGnAssets && autoSwitchMirrors) {
          const nonGnIndex = game.mirrors.findIndex(
            (m, idx) =>
              idx !== mirrorIndex &&
              !failedMirrorsRef.current.failed.has(idx) &&
              !/^GN-Math/i.test(m.label)
          );
          if (nonGnIndex !== -1) {
            failedMirrorsRef.current.failed.add(mirrorIndex);
            onSwitchMirror(nonGnIndex);
            return;
          }
        }

        const prepared = prepareGameSrcDoc(raw, mirror.baseUrl, mirror.url);
        setFallbackNote('');
        setSrcDocHtml(prepared);
        setStatus('ready');
      })
      .catch((err: unknown) => {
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
      });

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

      {mirror.mode === 'iframe-src' ? (
        <iframe
          key={`${game.id}-${mirrorIndex}-${reloadNonce}`}
          data-testid="game-frame"
          src={mirror.url}
          title={game.title}
          onLoad={() => setStatus('ready')}
          onError={() => {
            setErrorMsg('Mirror refused iframe connection.');
            setStatus('error');
          }}
          allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-pointer-lock"
          className="block w-full h-full min-h-[520px] sm:min-h-[600px] border-0 bg-[#05070b]"
        />
      ) : (
        srcDocHtml && (
          <iframe
            key={`${game.id}-${mirrorIndex}-${reloadNonce}`}
            data-testid="game-frame"
            srcDoc={srcDocHtml}
            title={game.title}
            onLoad={() => setStatus('ready')}
            allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-pointer-lock"
            className="block w-full h-full min-h-[520px] sm:min-h-[600px] border-0 bg-[#05070b]"
          />
        )
      )}
    </div>
  );
};

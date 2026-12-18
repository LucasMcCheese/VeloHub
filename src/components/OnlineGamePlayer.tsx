import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Pause, RefreshCw, Server } from 'lucide-react';
import { GameItem } from '../types';
import { isFilterRedirectUrl, isValidGameHtml, prepareGameSrcDoc } from '../utils/gameHtml';
import {
  ingestIframeDiagMessage,
  recordDiagLog,
  recordNetworkEntry,
  updateGameDiagContext,
} from '../utils/diagnostics';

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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const failedMirrorsRef = useRef<{ gameId: string; failed: Set<number> }>({
    gameId: game.id,
    failed: new Set(),
  });

  if (failedMirrorsRef.current.gameId !== game.id) {
    failedMirrorsRef.current = { gameId: game.id, failed: new Set() };
  }

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current?.contentWindow || event.source !== iframeRef.current.contentWindow) {
        return;
      }
      ingestIframeDiagMessage(event.data);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (reloadNonce > 0) {
      failedMirrorsRef.current.failed.delete(mirrorIndex);
    }
  }, [reloadNonce, mirrorIndex]);

  useEffect(() => {
    if (paused || !mirror) {
      updateGameDiagContext({
        gameId: game.id,
        gameTitle: game.title,
        mirrorLabel: mirror?.label ?? null,
        mirrorUrl: mirror?.url ?? null,
        mirrorMode: mirror?.mode ?? null,
        loadingStatus: paused ? 'paused' : 'error',
        statusMessage: paused ? 'Paused by user or study mode' : 'No mirror configured',
      });
      return;
    }

    const controller = new AbortController();
    setStatus('loading');
    setErrorMsg('');
    setFallbackNote('');
    setSrcDocHtml(null);
    let isCleanedUp = false;
    let timedOut = false;

    updateGameDiagContext({
      gameId: game.id,
      gameTitle: game.title,
      mirrorLabel: mirror.label,
      mirrorUrl: mirror.url,
      mirrorMode: mirror.mode,
      loadingStatus: 'loading',
      statusMessage: `Loading via ${mirror.label} (${mirror.mode})`,
    });

    recordDiagLog(
      'info',
      'iframe',
      `Attempting mirror "${mirror.label}" (${mirror.mode}) for ${game.title}`,
      mirror.url,
      { gameId: game.id, gameTitle: game.title }
    );

    const tryAutoFallback = (reason: string) => {
      if (isCleanedUp) return false;
      failedMirrorsRef.current.failed.add(mirrorIndex);
      recordDiagLog(
        'warn',
        'player',
        `Mirror "${mirror.label}" failed: ${reason}`,
        mirror.url,
        { gameId: game.id, gameTitle: game.title }
      );
      if (autoSwitchMirrors) {
        const nextUntried = game.mirrors.findIndex(
          (_m, idx) => idx !== mirrorIndex && !failedMirrorsRef.current.failed.has(idx)
        );
        if (nextUntried !== -1) {
          recordDiagLog(
            'info',
            'player',
            `Auto-switching to backup mirror "${game.mirrors[nextUntried].label}"`,
            game.mirrors[nextUntried].url,
            { gameId: game.id, gameTitle: game.title }
          );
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
      updateGameDiagContext({
        loadingStatus: 'error',
        statusMessage: reason,
      });
      return false;
    };

    if (mirror.mode === 'iframe-src') {
      const attemptStart = performance.now();
      recordNetworkEntry({
        source: 'iframe-frame',
        kind: 'iframe',
        method: 'LOAD',
        url: mirror.url,
        status: null,
        ok: null,
        durationMs: null,
        failureReason: null,
        note: 'Direct cross-origin iframe load started (internals hidden by browser security)',
      });
      const readyTimer = setTimeout(() => {
        if (!isCleanedUp) {
          setStatus((prev) => {
            if (prev === 'loading') {
              const elapsed = Math.round(performance.now() - attemptStart);
              recordDiagLog(
                'warn',
                'iframe',
                `Direct iframe load event not observed within ${IFRAME_READY_FALLBACK_MS}ms (cause unknown — may be slow, cross-origin, or blocked)`,
                `Mirror: ${mirror.label} · Elapsed: ${elapsed}ms`,
                { gameId: game.id, gameTitle: game.title }
              );
              updateGameDiagContext({
                loadingStatus: 'ready',
                statusMessage: 'Frame revealed after timeout fallback (load event unconfirmed)',
              });
              return 'ready';
            }
            return prev;
          });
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
        updateGameDiagContext({
          loadingStatus: 'ready',
          statusMessage: `Loaded HTML via ${mirror.label}`,
        });
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        if (isCleanedUp) return;
        if (timedOut) {
          tryAutoFallback(`Connection timed out after ${FETCH_TIMEOUT_MS}ms (exact cause unknown — may be slow, unreachable, or filtered).`);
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
          ref={iframeRef}
          key={`${game.id}-${mirrorIndex}-${reloadNonce}`}
          data-testid="game-frame"
          src={mirror.url}
          title={game.title}
          tabIndex={0}
          onLoad={() => {
            setStatus('ready');
            recordDiagLog(
              'info',
              'iframe',
              `Iframe onLoad fired for "${mirror.label}" (cross-origin content remains unobservable)`,
              mirror.url,
              { gameId: game.id, gameTitle: game.title }
            );
            updateGameDiagContext({
              loadingStatus: 'ready',
              statusMessage: `Loaded via ${mirror.label} (cross-origin frame internals hidden)`,
            });
          }}
          onError={() => {
            failedMirrorsRef.current.failed.add(mirrorIndex);
            recordNetworkEntry({
              source: 'iframe-frame',
              kind: 'iframe',
              method: 'LOAD',
              url: mirror.url,
              status: null,
              ok: false,
              durationMs: null,
              failureReason: 'Iframe failed to load (exact HTTP status/cause hidden by browser)',
              note: `Mirror: ${mirror.label}`,
            });
            recordDiagLog(
              'error',
              'iframe',
              `Iframe onError fired for "${mirror.label}"`,
              mirror.url,
              { gameId: game.id, gameTitle: game.title }
            );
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
            updateGameDiagContext({
              loadingStatus: 'error',
              statusMessage: 'Embedded game frame failed to load.',
            });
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
          ref={iframeRef}
          key={`${game.id}-${mirrorIndex}-${reloadNonce}`}
          data-testid="game-frame"
          srcDoc={srcDocHtml}
          title={game.title}
          tabIndex={0}
          onLoad={() => {
            recordDiagLog(
              'info',
              'iframe',
              `Sandboxed srcDoc frame ready for "${mirror.label}"`,
              mirror.url,
              { gameId: game.id, gameTitle: game.title }
            );
          }}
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

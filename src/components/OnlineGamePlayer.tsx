import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Pause, RefreshCw, Server } from 'lucide-react';
import { GameItem } from '../types';
import { prepareGameSrcDoc } from '../utils/gameHtml';

interface OnlineGamePlayerProps {
  game: GameItem;
  mirrorIndex: number;
  reloadNonce: number;
  paused: boolean;
  onSwitchMirror: (nextIndex: number) => void;
  onRetry: () => void;
}

export const OnlineGamePlayer: React.FC<OnlineGamePlayerProps> = ({
  game,
  mirrorIndex,
  reloadNonce,
  paused,
  onSwitchMirror,
  onRetry,
}) => {
  const mirror = game.mirrors[mirrorIndex] ?? game.mirrors[0];
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [srcDocHtml, setSrcDocHtml] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (paused || !mirror) return;

    const controller = new AbortController();
    setStatus('loading');
    setErrorMsg('');

    if (mirror.mode === 'iframe-src') {
      setSrcDocHtml(null);
      const timer = setTimeout(() => {
        setStatus((prev) => (prev === 'loading' ? 'ready' : prev));
      }, 3500);
      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }

    setSrcDocHtml(null);
    fetch(mirror.url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Mirror returned HTTP ${res.status}`);
        }
        return res.text();
      })
      .then((raw) => {
        if (controller.signal.aborted) return;
        if (
          /cdn\.jsdelivr\.net\/gh\/gn-math\/assets/i.test(raw) &&
          game.mirrors.length > 1 &&
          mirrorIndex + 1 < game.mirrors.length
        ) {
          onSwitchMirror(mirrorIndex + 1);
          return;
        }
        const prepared = prepareGameSrcDoc(raw, mirror.baseUrl);
        setSrcDocHtml(prepared);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to reach this game mirror.'
        );
        setStatus('error');
      });

    return () => {
      controller.abort();
    };
  }, [game.id, mirror?.url, mirror?.mode, mirror?.baseUrl, paused, reloadNonce]);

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
              Mirror: {mirror.label}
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
              onClick={onRetry}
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
          className="w-full h-full min-h-[520px] sm:min-h-[600px] border-0 bg-[#05070b]"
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
            className="w-full h-full min-h-[520px] sm:min-h-[600px] border-0 bg-[#05070b]"
          />
        )
      )}
    </div>
  );
};

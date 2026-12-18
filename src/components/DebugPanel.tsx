import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Info,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildDiagnosticsReport,
  clearDiagnostics,
  filterNetworkEntries,
  formatDiagTimestamp,
  getDiagnosticsSnapshot,
  subscribeDiagnostics,
  type DiagnosticsSnapshot,
  type NetworkDiagEntry,
  type NetworkFilter,
} from '../utils/diagnostics';

interface DebugPanelProps {
  onClose: () => void;
}

type DebugTab = 'network' | 'logs' | 'environment';

const NETWORK_FILTERS: Array<{ id: NetworkFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'failed', label: 'Failed' },
  { id: 'http-errors', label: 'HTTP errors' },
  { id: 'assets', label: 'Assets' },
];

function statusToneClass(entry: NetworkDiagEntry): string {
  if (entry.status !== null && entry.status >= 500) return 'text-rose-400';
  if (entry.ok === false || (entry.status !== null && entry.status >= 400)) return 'text-amber-400';
  if (entry.ok === true) return 'text-emerald-400';
  return 'text-[var(--text-muted)]';
}

function statusLabel(entry: NetworkDiagEntry): string {
  if (entry.status !== null) return String(entry.status);
  if (entry.ok === false) return 'ERR';
  if (entry.ok === true) return 'OK';
  return '—';
}

function copyTextFallback(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const DebugPanel: React.FC<DebugPanelProps> = ({ onClose }) => {
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot>(() => getDiagnosticsSnapshot());
  const [tab, setTab] = useState<DebugTab>('network');
  const [networkFilter, setNetworkFilter] = useState<NetworkFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    const sync = () => setSnapshot(getDiagnosticsSnapshot());
    sync();
    return subscribeDiagnostics(sync);
  }, []);

  const filteredNetwork = useMemo(
    () => filterNetworkEntries(snapshot.network, networkFilter),
    [snapshot.network, networkFilter]
  );

  const counts = useMemo(
    () => ({
      all: snapshot.network.length,
      failed: filterNetworkEntries(snapshot.network, 'failed').length,
      'http-errors': filterNetworkEntries(snapshot.network, 'http-errors').length,
      assets: filterNetworkEntries(snapshot.network, 'assets').length,
      logs: snapshot.logs.length,
      logErrors: snapshot.logs.filter((l) => l.level === 'error').length,
    }),
    [snapshot.network, snapshot.logs]
  );

  const handleCopy = async () => {
    const report = buildDiagnosticsReport(getDiagnosticsSnapshot());
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(report);
        ok = true;
      } else {
        ok = copyTextFallback(report);
      }
    } catch {
      ok = copyTextFallback(report);
    }
    setCopyState(ok ? 'copied' : 'failed');
    setTimeout(() => setCopyState('idle'), 2000);
  };

  return (
    <section
      data-testid="debug-panel"
      aria-label="Diagnostics panel"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-primary)]"
    >
      {/* Panel Header */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'network', label: `Network (${counts.all})` },
              { id: 'logs', label: `Logs (${counts.logs})` },
              { id: 'environment', label: 'Environment' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setExpandedId(null);
              }}
              className={`vh-control px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                tab === item.id
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="vh-control inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            {copyState === 'copied' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copied
              </>
            ) : copyState === 'failed' ? (
              <>
                <Copy className="w-3.5 h-3.5 text-amber-400" />
                Copy failed
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Diagnostics
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setExpandedId(null);
              clearDiagnostics();
            }}
            aria-label="Clear diagnostics logs"
            className="vh-control inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close debug panel"
            className="vh-control p-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Network Tab */}
      {tab === 'network' && (
        <div className="px-4 sm:px-6 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {NETWORK_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setNetworkFilter(filter.id)}
                  className={`vh-control px-2 py-0.5 rounded border text-[11px] font-mono-num ${
                    networkFilter === filter.id
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface-hover)] text-[var(--text-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {filter.label} ({counts[filter.id]})
                </button>
              ))}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] truncate max-w-full">
              Mirror: {snapshot.game.mirrorLabel || 'None'}
              {snapshot.game.mirrorCdn ? ` · ${snapshot.game.mirrorCdn}` : ''}
            </span>
          </div>

          {snapshot.game.mirrorMode === 'iframe-src' && (
            <div className="flex items-start gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent)]" />
              <span>
                This mirror loads as a direct cross-origin iframe. Browser security prevents observing requests or console errors inside it — only top-level load attempts and accessible errors appear below.
              </span>
            </div>
          )}

          <div className="max-h-[260px] overflow-y-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
            {filteredNetwork.length === 0 ? (
              <div className="px-3 py-6 text-center text-[11px] text-[var(--text-muted)]">
                No matching network events recorded yet.
              </div>
            ) : (
              filteredNetwork.map((entry) => {
                const isExpanded = expandedId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    className="vh-control w-full text-left px-3 py-2 hover:bg-[var(--bg-surface-hover)] block"
                  >
                    <div className="grid grid-cols-[72px_52px_44px_48px_1fr] sm:grid-cols-[80px_58px_46px_54px_1fr_auto] gap-x-2 items-center font-mono-num text-[11px]">
                      <span className="text-[var(--text-muted)]">{formatDiagTimestamp(entry.timestamp)}</span>
                      <span className="text-[var(--text-secondary)] uppercase truncate">{entry.method}</span>
                      <span className={`font-semibold ${statusToneClass(entry)}`}>{statusLabel(entry)}</span>
                      <span className="text-[var(--text-muted)]">
                        {entry.durationMs !== null ? `${entry.durationMs}ms` : '—'}
                      </span>
                      <span className="text-[var(--text-primary)] truncate" title={entry.url}>
                        {entry.url}
                      </span>
                      <span className="hidden sm:inline text-[10px] uppercase text-[var(--text-muted)]">
                        {entry.source === 'iframe-srcdoc' ? `frame·${entry.kind}` : entry.kind}
                      </span>
                    </div>

                    {entry.failureReason && (
                      <p className="mt-0.5 text-[11px] text-amber-300/90 break-words">
                        {entry.failureReason}
                      </p>
                    )}

                    {isExpanded && (
                      <div className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)] space-y-0.5 text-[11px] text-[var(--text-secondary)] font-mono-num break-all">
                        <div>URL: {entry.url}</div>
                        <div>
                          Source: {entry.source} · Kind: {entry.kind}
                          {entry.cdn ? ` · CDN: ${entry.cdn}` : ''}
                        </div>
                        {(entry.gameTitle || entry.mirrorLabel) && (
                          <div>
                            Game: {entry.gameTitle || 'N/A'} · Mirror: {entry.mirrorLabel || 'N/A'}
                          </div>
                        )}
                        {entry.note && <div>Note: {entry.note}</div>}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Logs Tab */}
      {tab === 'logs' && (
        <div className="px-4 sm:px-6 py-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>JS exceptions, unhandled rejections, console errors, and player/iframe events</span>
            <span className="font-mono-num">{counts.logErrors} error(s)</span>
          </div>
          <div className="max-h-[260px] overflow-y-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
            {snapshot.logs.length === 0 ? (
              <div className="px-3 py-6 text-center text-[11px] text-[var(--text-muted)]">
                No runtime errors or events recorded yet.
              </div>
            ) : (
              snapshot.logs.map((entry) => {
                const isExpanded = expandedId === entry.id;
                const levelColor =
                  entry.level === 'error'
                    ? 'text-rose-400'
                    : entry.level === 'warn'
                      ? 'text-amber-400'
                      : 'text-sky-400';
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    className="vh-control w-full text-left px-3 py-2 hover:bg-[var(--bg-surface-hover)] block"
                  >
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11px]">
                      <span className="font-mono-num text-[var(--text-muted)]">
                        {formatDiagTimestamp(entry.timestamp)}
                      </span>
                      <span className={`font-mono-num font-semibold uppercase ${levelColor}`}>
                        {entry.level}
                      </span>
                      <span className="font-mono-num text-[var(--text-muted)]">{entry.source}</span>
                      {entry.gameTitle && (
                        <span className="text-[var(--text-secondary)]">[{entry.gameTitle}]</span>
                      )}
                      <span className="text-[var(--text-primary)] break-words">{entry.message}</span>
                    </div>
                    {isExpanded && entry.detail && (
                      <pre className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)] text-[10px] font-mono-num text-[var(--text-secondary)] whitespace-pre-wrap break-all">
                        {entry.detail}
                      </pre>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Environment Tab */}
      {tab === 'environment' && (
        <div className="px-4 sm:px-6 py-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="text-[var(--text-muted)]">Browser</div>
              <div className="font-mono-num text-[var(--text-primary)] mt-0.5">{snapshot.env.browser}</div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="text-[var(--text-muted)]">WebGL</div>
              <div className="font-mono-num text-[var(--text-primary)] mt-0.5">{snapshot.env.webgl}</div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="text-[var(--text-muted)]">Game Loading Status</div>
              <div className="font-mono-num text-[var(--text-primary)] mt-0.5 uppercase">
                {snapshot.game.loadingStatus}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="text-[var(--text-muted)]">Active Mirror & CDN</div>
              <div className="font-mono-num text-[var(--text-primary)] mt-0.5 break-words">
                {snapshot.game.mirrorLabel || 'None'}
                {snapshot.game.mirrorCdn ? ` · ${snapshot.game.mirrorCdn}` : ''}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="text-[var(--text-muted)]">Network Online / Secure Context</div>
              <div className="font-mono-num text-[var(--text-primary)] mt-0.5">
                {snapshot.env.online === null ? 'Unknown' : snapshot.env.online ? 'Online' : 'Offline'} ·{' '}
                {snapshot.env.secureContext === null ? 'Unknown' : snapshot.env.secureContext ? 'HTTPS/Secure' : 'Insecure'}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
              <div className="text-[var(--text-muted)]">Platform & Language</div>
              <div className="font-mono-num text-[var(--text-primary)] mt-0.5">
                {snapshot.env.platform} · {snapshot.env.language}
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px]">
            <div className="text-[var(--text-muted)]">User Agent</div>
            <div className="font-mono-num text-[var(--text-secondary)] mt-0.5 break-all">
              {snapshot.env.userAgent}
            </div>
          </div>

          {snapshot.game.statusMessage && (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px]">
              <div className="text-[var(--text-muted)]">Current Status Detail</div>
              <div className="font-mono-num text-[var(--text-secondary)] mt-0.5 break-words">
                {snapshot.game.statusMessage}
              </div>
            </div>
          )}

          <p className="text-[11px] text-[var(--text-muted)]">
            Browser security note: Failed network requests cannot distinguish CORS, DNS, TLS, or network filtering from JavaScript. Cross-origin iframe internals are also hidden. Copied logs automatically redact tokens, cookies, credentials, sensitive query parameters, and email addresses.
          </p>
        </div>
      )}
    </section>
  );
};

export type NetworkFilter = 'all' | 'failed' | 'http-errors' | 'assets';

export type NetworkKind =
  | 'fetch'
  | 'xhr'
  | 'img'
  | 'script'
  | 'stylesheet'
  | 'media'
  | 'font'
  | 'iframe'
  | 'resource';

export type NetworkSource = 'host' | 'iframe-srcdoc' | 'iframe-frame';

export type GameLoadingStatus = 'idle' | 'loading' | 'ready' | 'error' | 'paused';

export interface NetworkDiagEntry {
  id: string;
  timestamp: number;
  source: NetworkSource;
  kind: NetworkKind;
  method: string;
  url: string;
  cdn: string | null;
  gameId: string | null;
  gameTitle: string | null;
  mirrorLabel: string | null;
  status: number | null;
  ok: boolean | null;
  durationMs: number | null;
  failureReason: string | null;
  note: string | null;
}

export type RuntimeDiagLevel = 'error' | 'warn' | 'info';

export type RuntimeDiagSource =
  | 'host-js'
  | 'host-promise'
  | 'host-console'
  | 'iframe-js'
  | 'iframe-promise'
  | 'iframe-console'
  | 'player'
  | 'iframe';

export interface RuntimeDiagEntry {
  id: string;
  timestamp: number;
  level: RuntimeDiagLevel;
  source: RuntimeDiagSource;
  gameId: string | null;
  gameTitle: string | null;
  message: string;
  detail: string | null;
}

export interface ActiveGameDiagContext {
  gameId: string | null;
  gameTitle: string | null;
  mirrorLabel: string | null;
  mirrorUrl: string | null;
  mirrorMode: 'srcdoc-html' | 'iframe-src' | null;
  mirrorCdn: string | null;
  loadingStatus: GameLoadingStatus;
  statusMessage: string | null;
  updatedAt: number;
}

export interface EnvironmentDiagInfo {
  browser: string;
  userAgent: string;
  platform: string;
  language: string;
  online: boolean | null;
  secureContext: boolean | null;
  webgl: string;
}

export interface DiagnosticsSnapshot {
  network: NetworkDiagEntry[];
  logs: RuntimeDiagEntry[];
  game: ActiveGameDiagContext;
  env: EnvironmentDiagInfo;
}

const MAX_NETWORK_ENTRIES = 400;
const MAX_LOG_ENTRIES = 300;
const MAX_TEXT_LENGTH = 900;

const SENSITIVE_PARAM_RE =
  /^(?:access_?token|id_?token|refresh_?token|auth(?:_?token)?|authorization|api_?key|apikey|key|client_?secret|secret|pass(?:word|wd)?|pwd|session(?:_?id)?|sid|cookie|set-cookie|jwt|sig(?:nature)?|code|email|user(?:name)?|phone|ssn|csrf|xsrf|state|token|supabase.*key|bearer)$/i;

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+)?\b/g;
const AUTH_HEADER_RE = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const COOKIE_PAIR_RE = /(["']?\b(?:cookie|set-cookie|authorization)["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\r\n;,}]+)/gi;
const SENSITIVE_KV_RE =
  /(["']?\b(?:access_?token|id_?token|refresh_?token|api_?key|apikey|secret|password|passwd|session_?id|token|auth_?token|supabase_anon_key|client_?secret|authorization|cookie)["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^"'\s&,;}\]]+)/gi;

const HTTP_STATUS_LABELS: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  408: 'Request Timeout',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};

const CDN_HOST_LABELS: Array<[RegExp, string]> = [
  [/^cdn\.jsdelivr\.net$/i, 'jsDelivr CDN'],
  [/^fastly\.jsdelivr\.net$/i, 'Fastly jsDelivr'],
  [/^gcore\.jsdelivr\.net$/i, 'Gcore jsDelivr'],
  [/^cdn\.statically\.io$/i, 'Statically CDN'],
  [/^rawcdn\.githack\.com$/i, 'GitHack CDN'],
  [/^raw\.githubusercontent\.com$/i, 'GitHub Raw'],
  [/\.pages\.dev$/i, 'Cloudflare Pages'],
  [/\.github\.io$/i, 'GitHub Pages'],
  [/\.netlify\.app$/i, 'Netlify'],
  [/\.supabase\.co$/i, 'Supabase'],
];

const ASSET_KINDS = new Set<NetworkKind>(['img', 'script', 'stylesheet', 'media', 'font']);

let nextId = 1;
let monitorInstalled = false;
let cachedEnv: EnvironmentDiagInfo | null = null;
const listeners = new Set<() => void>();

const state: {
  network: NetworkDiagEntry[];
  logs: RuntimeDiagEntry[];
  game: ActiveGameDiagContext;
} = {
  network: [],
  logs: [],
  game: {
    gameId: null,
    gameTitle: null,
    mirrorLabel: null,
    mirrorUrl: null,
    mirrorMode: null,
    mirrorCdn: null,
    loadingStatus: 'idle',
    statusMessage: null,
    updatedAt: Date.now(),
  },
};

function makeId(prefix: string): string {
  nextId += 1;
  return `${prefix}-${nextId}`;
}

function truncate(value: string, maxLen = MAX_TEXT_LENGTH): string {
  return value.length > maxLen ? `${value.slice(0, maxLen)}…` : value;
}

export function redactText(input: unknown): string {
  const raw =
    typeof input === 'string'
      ? input
      : input instanceof Error
        ? `${input.name}: ${input.message}`
        : (() => {
            try {
              return JSON.stringify(input);
            } catch {
              return String(input);
            }
          })();

  const redacted = raw
    .replace(AUTH_HEADER_RE, '$1 [REDACTED]')
    .replace(COOKIE_PAIR_RE, '$1[REDACTED]')
    .replace(JWT_RE, '[REDACTED_JWT]')
    .replace(SENSITIVE_KV_RE, '$1[REDACTED]')
    .replace(EMAIL_RE, '[REDACTED_EMAIL]');

  return truncate(redacted);
}

export function redactUrl(rawUrl: string, baseUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '(empty URL)';
  if (/^data:/i.test(trimmed)) {
    const mimeMatch = trimmed.match(/^data:([^;,]+)/i);
    return `data:${mimeMatch?.[1] ?? 'unknown'};[INLINE_OMITTED]`;
  }
  if (/^blob:/i.test(trimmed)) {
    return truncate(trimmed.replace(EMAIL_RE, '[REDACTED_EMAIL]'), 160);
  }

  try {
    const base =
      baseUrl ||
      (typeof window !== 'undefined' && window.location?.href
        ? window.location.href
        : 'https://local.invalid/');
    const parsed = new URL(trimmed, base);
    if (parsed.username) parsed.username = '[REDACTED]';
    if (parsed.password) parsed.password = '[REDACTED]';

    const paramsToRedact: string[] = [];
    parsed.searchParams.forEach((value, key) => {
      if (
        SENSITIVE_PARAM_RE.test(key) ||
        JWT_RE.test(value) ||
        EMAIL_RE.test(value)
      ) {
        paramsToRedact.push(key);
      }
      // Reset sticky global regex indices
      JWT_RE.lastIndex = 0;
      EMAIL_RE.lastIndex = 0;
    });
    for (const key of paramsToRedact) {
      parsed.searchParams.set(key, '[REDACTED]');
    }

    if (parsed.hash && /(?:access_token|id_token|refresh_token|token=|code=|email=)/i.test(parsed.hash)) {
      parsed.hash = '#[REDACTED]';
    }

    const result =
      /^[a-z][a-z0-9+.-]*:/i.test(trimmed) || Boolean(baseUrl)
        ? parsed.toString()
        : `${parsed.pathname}${parsed.search}${parsed.hash}`;
    return truncate(redactText(result), 420);
  } catch {
    return truncate(redactText(trimmed), 420);
  }
}

export function detectCdnLabel(rawUrl: string | null | undefined, baseUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const base =
      baseUrl ||
      (typeof window !== 'undefined' && window.location?.href
        ? window.location.href
        : 'https://local.invalid/');
    const host = new URL(rawUrl, base).hostname.toLowerCase();
    for (const [pattern, label] of CDN_HOST_LABELS) {
      if (pattern.test(host)) return `${label} (${host})`;
    }
    return host || null;
  } catch {
    return null;
  }
}

export function formatHttpFailure(status: number, statusText?: string): string {
  const reason = statusText?.trim() || HTTP_STATUS_LABELS[status] || 'HTTP Error';
  return `HTTP ${status} ${reason}`;
}

export function classifyFetchError(err: unknown, online: boolean | null = getOnlineStatus()): string {
  const name = err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : '';
  const message =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: unknown }).message)
      : String(err || '');

  if (name === 'TimeoutError' || /timeout|timed out/i.test(message)) {
    return 'Timeout (request exceeded allowed duration)';
  }
  if (name === 'AbortError' || /\babort/i.test(message)) {
    return 'Aborted (cancelled by timeout, mirror switch, or navigation)';
  }
  if (online === false) {
    return 'Offline (browser reports no network connection)';
  }
  if (/cors|cross-origin/i.test(message)) {
    return 'CORS error (blocked by cross-origin policy or missing headers)';
  }
  if (name === 'TypeError' || /failed to fetch|load failed|networkerror/i.test(message)) {
    return 'Network or CORS failure (exact cause unknown — browser hides DNS, filter, TLS, and CORS details)';
  }
  return redactText(message || 'Unknown request failure');
}

export function parseBrowserLabel(userAgent: string): string {
  const matchers: Array<[RegExp, string]> = [
    [/EdgA?\/([\d.]+)/, 'Edge'],
    [/OPR\/([\d.]+)/, 'Opera'],
    [/CriOS\/([\d.]+)/, 'Chrome (iOS)'],
    [/Chrome\/([\d.]+)/, 'Chrome'],
    [/FxiOS\/([\d.]+)/, 'Firefox (iOS)'],
    [/Firefox\/([\d.]+)/, 'Firefox'],
    [/Version\/([\d.]+).*Safari/, 'Safari'],
  ];
  for (const [re, label] of matchers) {
    const m = userAgent.match(re);
    if (m) return `${label} ${m[1]}`;
  }
  return userAgent ? 'Unknown browser' : 'Unavailable';
}

function getOnlineStatus(): boolean | null {
  return typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
    ? navigator.onLine
    : null;
}

function detectWebGlSupport(): string {
  if (typeof document === 'undefined') return 'Unavailable (non-browser)';
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    if (gl2) {
      return 'WebGL 2 available';
    }
    const gl1 = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl1) {
      return 'WebGL 1 available';
    }
    return 'Unavailable';
  } catch {
    return 'Unavailable (context creation failed)';
  }
}

export function getEnvironmentInfo(): EnvironmentDiagInfo {
  if (!cachedEnv) {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    cachedEnv = {
      browser: parseBrowserLabel(ua),
      userAgent: ua || 'Unavailable',
      platform: typeof navigator !== 'undefined' ? navigator.platform || 'Unknown' : 'Unknown',
      language: typeof navigator !== 'undefined' ? navigator.language || 'Unknown' : 'Unknown',
      online: getOnlineStatus(),
      secureContext: typeof window !== 'undefined' && typeof window.isSecureContext === 'boolean'
        ? window.isSecureContext
        : null,
      webgl: detectWebGlSupport(),
    };
  }
  return {
    ...cachedEnv,
    online: getOnlineStatus(),
  };
}

function emit(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Never break caller due to UI subscriber error
    }
  }
}

export function subscribeDiagnostics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDiagnosticsSnapshot(): DiagnosticsSnapshot {
  return {
    network: state.network,
    logs: state.logs,
    game: state.game,
    env: getEnvironmentInfo(),
  };
}

export function recordNetworkEntry(
  partial: Omit<
    NetworkDiagEntry,
    'id' | 'timestamp' | 'url' | 'cdn' | 'gameId' | 'gameTitle' | 'mirrorLabel' | 'failureReason' | 'note'
  > & {
    url: string;
    timestamp?: number;
    cdn?: string | null;
    gameId?: string | null;
    gameTitle?: string | null;
    mirrorLabel?: string | null;
    failureReason?: string | null;
    note?: string | null;
  }
): void {
  const entry: NetworkDiagEntry = {
    id: makeId('net'),
    timestamp: partial.timestamp ?? Date.now(),
    source: partial.source,
    kind: partial.kind,
    method: (partial.method || 'GET').toUpperCase(),
    url: redactUrl(partial.url),
    cdn: partial.cdn ?? detectCdnLabel(partial.url),
    gameId: partial.gameId ?? state.game.gameId,
    gameTitle: partial.gameTitle ?? state.game.gameTitle,
    mirrorLabel: partial.mirrorLabel ?? state.game.mirrorLabel,
    status: partial.status ?? null,
    ok: partial.ok ?? null,
    durationMs: typeof partial.durationMs === 'number' && Number.isFinite(partial.durationMs)
      ? Math.max(0, Math.round(partial.durationMs))
      : null,
    failureReason: partial.failureReason ? redactText(partial.failureReason) : null,
    note: partial.note ? redactText(partial.note) : null,
  };

  state.network = [entry, ...state.network];
  if (state.network.length > MAX_NETWORK_ENTRIES) {
    state.network.length = MAX_NETWORK_ENTRIES;
  }
  emit();
}

export function recordDiagLog(
  level: RuntimeDiagLevel,
  source: RuntimeDiagSource,
  message: unknown,
  detail?: unknown,
  contextOverride?: { gameId?: string | null; gameTitle?: string | null }
): void {
  const entry: RuntimeDiagEntry = {
    id: makeId('log'),
    timestamp: Date.now(),
    level,
    source,
    gameId: contextOverride?.gameId ?? state.game.gameId,
    gameTitle: contextOverride?.gameTitle ?? state.game.gameTitle,
    message: redactText(message),
    detail: detail !== undefined && detail !== null && detail !== '' ? redactText(detail) : null,
  };

  state.logs = [entry, ...state.logs];
  if (state.logs.length > MAX_LOG_ENTRIES) {
    state.logs.length = MAX_LOG_ENTRIES;
  }
  emit();
}

export function updateGameDiagContext(
  patch: Partial<Omit<ActiveGameDiagContext, 'updatedAt' | 'mirrorCdn'>> & { mirrorCdn?: string | null }
): void {
  const nextMirrorUrl = patch.mirrorUrl !== undefined ? patch.mirrorUrl : state.game.mirrorUrl;
  state.game = {
    ...state.game,
    ...patch,
    mirrorUrl: nextMirrorUrl ? redactUrl(nextMirrorUrl) : null,
    mirrorCdn:
      patch.mirrorCdn !== undefined
        ? patch.mirrorCdn
        : patch.mirrorUrl !== undefined
          ? detectCdnLabel(patch.mirrorUrl)
          : state.game.mirrorCdn,
    updatedAt: Date.now(),
  };
  emit();
}

export function clearDiagnostics(): void {
  state.network = [];
  state.logs = [];
  emit();
}

export function filterNetworkEntries(
  entries: NetworkDiagEntry[],
  filter: NetworkFilter
): NetworkDiagEntry[] {
  if (filter === 'all') return entries;
  if (filter === 'failed') {
    return entries.filter((e) => e.ok === false || (e.status !== null && e.status >= 400));
  }
  if (filter === 'http-errors') {
    return entries.filter((e) => e.status !== null && e.status >= 400);
  }
  return entries.filter((e) => ASSET_KINDS.has(e.kind));
}

export function formatDiagTimestamp(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function buildDiagnosticsReport(snapshot: DiagnosticsSnapshot = getDiagnosticsSnapshot()): string {
  const payload = {
    generatedAt: new Date().toISOString(),
    limitations:
      'Browser security prevents observing cross-origin iframe internals and hides exact causes (CORS vs DNS vs network filter vs TLS) for opaque/TypeError failures.',
    environment: {
      browser: snapshot.env.browser,
      userAgent: redactText(snapshot.env.userAgent),
      platform: snapshot.env.platform,
      language: snapshot.env.language,
      online: snapshot.env.online,
      secureContext: snapshot.env.secureContext,
      webgl: snapshot.env.webgl,
    },
    activeGame: {
      id: snapshot.game.gameId,
      title: snapshot.game.gameTitle,
      loadingStatus: snapshot.game.loadingStatus,
      statusMessage: snapshot.game.statusMessage ? redactText(snapshot.game.statusMessage) : null,
      mirrorLabel: snapshot.game.mirrorLabel,
      mirrorMode: snapshot.game.mirrorMode,
      mirrorCdn: snapshot.game.mirrorCdn,
      mirrorUrl: snapshot.game.mirrorUrl ? redactUrl(snapshot.game.mirrorUrl) : null,
    },
    summary: {
      networkTotal: snapshot.network.length,
      networkFailed: filterNetworkEntries(snapshot.network, 'failed').length,
      httpErrors: filterNetworkEntries(snapshot.network, 'http-errors').length,
      assetEvents: filterNetworkEntries(snapshot.network, 'assets').length,
      logTotal: snapshot.logs.length,
      logErrors: snapshot.logs.filter((l) => l.level === 'error').length,
    },
    network: snapshot.network.map((n) => ({
      time: new Date(n.timestamp).toISOString(),
      source: n.source,
      kind: n.kind,
      method: n.method,
      status: n.status,
      ok: n.ok,
      durationMs: n.durationMs,
      url: redactUrl(n.url),
      cdn: n.cdn,
      game: n.gameTitle,
      mirror: n.mirrorLabel,
      failureReason: n.failureReason ? redactText(n.failureReason) : null,
      note: n.note ? redactText(n.note) : null,
    })),
    logs: snapshot.logs.map((l) => ({
      time: new Date(l.timestamp).toISOString(),
      level: l.level,
      source: l.source,
      game: l.gameTitle,
      message: redactText(l.message),
      detail: l.detail ? redactText(l.detail) : null,
    })),
  };

  return JSON.stringify(payload, null, 2);
}

function mapTagToKind(tagName: string, rel?: string): NetworkKind {
  const tag = tagName.toLowerCase();
  if (tag === 'img') return 'img';
  if (tag === 'script') return 'script';
  if (tag === 'link') {
    if (rel && /stylesheet/i.test(rel)) return 'stylesheet';
    if (rel && /font/i.test(rel)) return 'font';
    return 'resource';
  }
  if (tag === 'audio' || tag === 'video' || tag === 'source') return 'media';
  if (tag === 'iframe') return 'iframe';
  return 'resource';
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function ingestIframeDiagMessage(data: unknown): void {
  if (!data || typeof data !== 'object') return;
  const payload = data as Record<string, unknown>;
  if (payload.__velohubDiag !== true) return;

  if (payload.type === 'network') {
    const kind = (typeof payload.kind === 'string' ? payload.kind : 'resource') as NetworkKind;
    const rawUrl = typeof payload.url === 'string' ? payload.url : '(unknown)';
    const mirrorBase =
      state.game.mirrorUrl && /^https?:/i.test(state.game.mirrorUrl)
        ? state.game.mirrorUrl
        : null;
    const resolvedUrl =
      rawUrl !== '(unknown)' && !/^[a-z][a-z0-9+.-]*:/i.test(rawUrl) && mirrorBase
        ? redactUrl(rawUrl, mirrorBase)
        : rawUrl;
    recordNetworkEntry({
      source: 'iframe-srcdoc',
      kind,
      method: typeof payload.method === 'string' ? payload.method : 'GET',
      url: resolvedUrl,
      cdn: detectCdnLabel(resolvedUrl, mirrorBase),
      status: typeof payload.status === 'number' ? payload.status : null,
      ok: typeof payload.ok === 'boolean' ? payload.ok : null,
      durationMs: typeof payload.durationMs === 'number' ? payload.durationMs : null,
      failureReason: typeof payload.failureReason === 'string' ? payload.failureReason : null,
      note: typeof payload.note === 'string' ? payload.note : null,
    });
    return;
  }

  if (payload.type === 'log') {
    const level: RuntimeDiagLevel =
      payload.level === 'warn' || payload.level === 'info' ? payload.level : 'error';
    const source: RuntimeDiagSource =
      payload.source === 'iframe-promise' || payload.source === 'iframe-console'
        ? payload.source
        : 'iframe-js';
    const message = payload.message ?? 'Unknown error';
    const detail =
      !payload.detail && source === 'iframe-js' && String(message).trim() === 'Script error.'
        ? 'Cross-origin script exception — browser CORS policy hides the exact message, file, and line number.'
        : payload.detail;
    recordDiagLog(level, source, message, detail);
  }
}

/**
 * Passively instruments host fetch, XHR, resource errors, JS errors, unhandled
 * promise rejections, and console.error before any game or asset loads.
 */
export function installDiagnosticsMonitor(): void {
  if (monitorInstalled || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  monitorInstalled = true;

  // Fetch monitor (passive)
  try {
    if (typeof window.fetch === 'function') {
      const origFetch = window.fetch.bind(window);
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const start = nowMs();
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url;
        const method =
          init?.method ||
          (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') ||
          'GET';

        try {
          const response = await origFetch(input, init);
          const durationMs = nowMs() - start;
          const isOpaque = response.type === 'opaque';
          recordNetworkEntry({
            source: 'host',
            kind: 'fetch',
            method,
            url,
            status: isOpaque ? null : response.status,
            ok: isOpaque ? null : response.ok,
            durationMs,
            failureReason: isOpaque
              ? 'Opaque cross-origin response (status hidden by CORS)'
              : response.ok
                ? null
                : formatHttpFailure(response.status, response.statusText),
            note: isOpaque ? 'Browser does not expose status for no-cors opaque responses' : null,
          });
          return response;
        } catch (err) {
          const durationMs = nowMs() - start;
          recordNetworkEntry({
            source: 'host',
            kind: 'fetch',
            method,
            url,
            status: null,
            ok: false,
            durationMs,
            failureReason: classifyFetchError(err),
            note: null,
          });
          throw err;
        }
      };
    }
  } catch {
    // Keep app running if window.fetch is non-writable
  }

  // XMLHttpRequest monitor (passive)
  try {
    if (typeof XMLHttpRequest !== 'undefined') {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSend = XMLHttpRequest.prototype.send;
      const metaMap = new WeakMap<XMLHttpRequest, { method: string; url: string; start: number; settled: boolean }>();

      XMLHttpRequest.prototype.open = function (
        method: string,
        url: string | URL,
        async?: boolean,
        username?: string | null,
        password?: string | null
      ): void {
        metaMap.set(this, {
          method: String(method || 'GET'),
          url: String(url || ''),
          start: 0,
          settled: false,
        });
        return origOpen.call(this, method, url, async ?? true, username, password);
      };

      XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null): void {
        const meta = metaMap.get(this);
        if (meta) {
          meta.start = nowMs();
          meta.settled = false;

          const finalize = (forcedReason: string | null) => {
            if (meta.settled) return;
            meta.settled = true;
            const durationMs = nowMs() - meta.start;
            const status = this.status || null;
            const isHttpError = status !== null && status >= 400;
            const ok = forcedReason ? false : status !== null ? status < 400 : null;
            recordNetworkEntry({
              source: 'host',
              kind: 'xhr',
              method: meta.method,
              url: meta.url,
              status,
              ok,
              durationMs,
              failureReason: forcedReason || (isHttpError && status ? formatHttpFailure(status, this.statusText) : null),
              note: !forcedReason && status === null
                ? 'Status unavailable (cross-origin restriction or unobservable state)'
                : null,
            });
          };

          this.addEventListener('error', () => {
            const online = getOnlineStatus();
            finalize(
              online === false
                ? 'Offline (browser reports no network connection)'
                : 'Network or CORS failure (exact cause unknown — browser hides status 0 details)'
            );
          });
          this.addEventListener('timeout', () => {
            finalize('Timeout (XMLHttpRequest exceeded configured timeout)');
          });
          this.addEventListener('abort', () => {
            finalize('Aborted (cancelled by caller or navigation)');
          });
          this.addEventListener('loadend', () => {
            finalize(null);
          });
        }
        return origSend.call(this, body);
      };
    }
  } catch {
    // Ignore locked prototypes
  }

  // Capture-phase JS & resource load errors
  window.addEventListener(
    'error',
    (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target && target !== (window as unknown as HTMLElement) && target.tagName) {
        const tag = target.tagName.toLowerCase();
        if (tag === 'img' || tag === 'script' || tag === 'link' || tag === 'audio' || tag === 'video' || tag === 'source' || tag === 'iframe') {
          const url =
            target.getAttribute('src') ||
            target.getAttribute('href') ||
            (target as HTMLImageElement).currentSrc ||
            '(unknown resource)';
          const rel = target.getAttribute('rel') || undefined;
          recordNetworkEntry({
            source: tag === 'iframe' ? 'iframe-frame' : 'host',
            kind: mapTagToKind(tag, rel),
            method: 'LOAD',
            url,
            status: null,
            ok: false,
            durationMs: null,
            failureReason:
              'Resource load failed (exact HTTP status/cause hidden by browser — may be 404, 403, CORS, offline, or blocked)',
            note: tag === 'iframe' ? 'Cross-origin iframe internals are not observable' : null,
          });
          return;
        }
      }

      const errEvent = event as ErrorEvent;
      if (errEvent.message || errEvent.error) {
        const detailParts = [
          errEvent.filename ? redactUrl(errEvent.filename) : null,
          errEvent.lineno ? `line ${errEvent.lineno}` : null,
          errEvent.colno ? `col ${errEvent.colno}` : null,
          errEvent.error?.stack ? String(errEvent.error.stack) : null,
        ].filter(Boolean);
        recordDiagLog(
          'error',
          'host-js',
          errEvent.message || errEvent.error || 'Uncaught JavaScript error',
          detailParts.join(' · ')
        );
      }
    },
    true
  );

  // Unhandled promise rejections
  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const message =
      reason instanceof Error
        ? `${reason.name}: ${reason.message}`
        : reason ?? 'Unhandled promise rejection';
    const detail = reason instanceof Error ? reason.stack : undefined;
    recordDiagLog('error', 'host-promise', message, detail);
  });

  // Console error capture (strictly passive pass-through)
  try {
    const origConsoleError = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      try {
        const joined = args.map((a) => redactText(a)).join(' ');
        recordDiagLog('error', 'host-console', joined || 'console.error()');
      } catch {
        // Never disrupt console output
      }
      origConsoleError(...args);
    };
  } catch {
    // Ignore read-only console
  }
}

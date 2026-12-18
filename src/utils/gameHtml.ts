import { BLOCKED_AD_HOST_RE, BLOCKED_AD_PATH_RE, isAdOrTrackerUrl } from './adShield';

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const INLINE_AD_PAYLOAD_RE =
  /__gnGameAd|xa0f20fba|bellnewyork\.org|r2\.rev\.iq|ailogic_gn-math|effectivegatecpm|highperformanceformat|adsterra|monetag|alwingulla|acscdn|propellerads|popads|popcash|hilltopads|exoclick|juicyads|trafficjunky|pushalert|quizvana|serviceclic|atpnd\.com|pagead2\.googlesyndication\.com|securepubads\.g\.doubleclick\.net|adsbygoogle|cpmstarx|failCpmstarAPI|data\.3kh0\.net/i;

const GAME_SAFETY_STYLE = `<style data-velohub-safety>
ins.adsbygoogle, [class*="adsbygoogle"], [id^="google_ads_"], [id^="aswift_"], [data-ad-slot], [data-ad-client], .ad-banner, .ad-container {
  display: none !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
</style>`;

const CORS_WILDCARD_CDN_HOST_RE =
  /^(?:cdn\.jsdelivr\.net|fastly\.jsdelivr\.net|gcore\.jsdelivr\.net|cdn\.statically\.io|raw\.githubusercontent\.com)$/i;

const GAME_SAFETY_SCRIPT = `<script data-velohub-safety>
(() => {
  const HOST_RE = new RegExp(${JSON.stringify(BLOCKED_AD_HOST_RE.source)}, 'i');
  const PATH_RE = new RegExp(${JSON.stringify(BLOCKED_AD_PATH_RE.source)}, 'i');
  const INLINE_RE = new RegExp(${JSON.stringify(INLINE_AD_PAYLOAD_RE.source)}, 'i');
  const CORS_HOST_RE = new RegExp(${JSON.stringify(CORS_WILDCARD_CDN_HOST_RE.source)}, 'i');
  const isBlockedUrl = (u) => {
    const s = String(u || '').trim();
    return Boolean(s && (HOST_RE.test(s) || PATH_RE.test(s)));
  };
  const resolveDiagUrl = (raw) => {
    const s = String(raw || '').trim();
    if (!s || /^(?:data:|blob:|about:|javascript:)/i.test(s)) return s;
    try {
      return new URL(s, document.baseURI || window.location.href).toString();
    } catch {
      return s;
    }
  };
  const ensureImgCors = (img, rawUrl) => {
    try {
      if (!img || img.tagName !== 'IMG' || img.hasAttribute('crossorigin')) return;
      const resolved = resolveDiagUrl(rawUrl);
      if (!resolved || /^(?:data:|blob:|about:|javascript:)/i.test(resolved)) return;
      const u = new URL(resolved);
      if (CORS_HOST_RE.test(u.hostname)) {
        img.crossOrigin = 'anonymous';
      }
    } catch {}
  };
  const rewriteBlockedCdnUrl = (rawUrl) => {
    const s = String(rawUrl || '');
    return s.replace(
      /^https:\\/\\/(?:cdn|fastly|gcore)\\.jsdelivr\\.net\\/gh\\/genizy\\/ice-dodo(@[^/]+)?\\//i,
      (_, ref) => 'https://cdn.jsdelivr.net/gh/bubblfan/ice-dodo' + (ref || '') + '/'
    );
  };

  try {
    window.open = () => null;
    Object.defineProperty(window, 'open', {
      configurable: false,
      writable: false,
      value: () => null,
    });
  } catch {}

  try {
    window.localStorage?.setItem('adConsent', 'true');
  } catch {}

  try {
    if (!window.adsbygoogle) {
      const q = [];
      q.push = () => 0;
      window.adsbygoogle = q;
    }
    if (typeof window.adBreak !== 'function') {
      window.adBreak = (o) => {
        try {
          o?.beforeAd?.();
          o?.afterAd?.();
          o?.adBreakDone?.({ breakStatus: 'ignored' });
        } catch {}
      };
    }
    if (typeof window.adConfig !== 'function') {
      window.adConfig = () => {};
    }
    if (!window.cpmstarx) {
      window.cpmstarx = { api: () => {} };
    }
    if (!window.aiptag) {
      window.aiptag = {
        cmd: {
          display: { push: () => 0 },
          player: { push: () => 0 },
        },
      };
    }
    if (!window.dataLayer) window.dataLayer = [];
    if (typeof window.gtag !== 'function') window.gtag = () => {};
  } catch {}

  try {
    const addEventListener = window.addEventListener.bind(window);
    window.addEventListener = (type, listener, options) => {
      if (type === 'beforeunload') return;
      return addEventListener(type, listener, options);
    };
    Object.defineProperty(window, 'onbeforeunload', {
      configurable: false,
      get: () => null,
      set: () => {},
    });
  } catch {}

  const neutralizeScript = (el) => {
    try {
      el.removeAttribute('src');
      el.removeAttribute('onerror');
      el.onerror = null;
      el.type = 'text/plain';
      el.dataset.velohubBlocked = '1';
      if (typeof el.onload === 'function') {
        const cb = el.onload;
        queueMicrotask(() => {
          try { cb.call(el, new Event('load')); } catch {}
        });
      }
    } catch {}
  };

  const isBlockedNode = (node) => {
    if (!node || node.nodeType !== 1) return false;
    const tag = node.tagName;
    if (tag === 'SCRIPT') {
      if (node.dataset?.velohubSafety !== undefined) return false;
      if (node.hasAttribute('data-r') || node.hasAttribute('data-cfasync')) return true;
      const src = node.getAttribute('src') || '';
      if (isBlockedUrl(src)) return true;
      if (INLINE_RE.test(node.textContent || '')) return true;
    }
    if (tag === 'IFRAME') {
      const src = node.getAttribute('src') || '';
      if (isBlockedUrl(src)) return true;
    }
    if (tag === 'INS' && node.classList?.contains('adsbygoogle')) return true;
    return false;
  };

  try {
    const scriptSrcDesc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src');
    if (scriptSrcDesc?.set && scriptSrcDesc.configurable) {
      Object.defineProperty(HTMLScriptElement.prototype, 'src', {
        ...scriptSrcDesc,
        set(val) {
          if (isBlockedUrl(val)) {
            neutralizeScript(this);
            return;
          }
          scriptSrcDesc.set.call(this, rewriteBlockedCdnUrl(val));
        },
      });
    }

    const imgSrcDesc =
      typeof HTMLImageElement !== 'undefined'
        ? Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
        : null;
    if (imgSrcDesc?.set && imgSrcDesc.configurable) {
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        ...imgSrcDesc,
        set(val) {
          const next = rewriteBlockedCdnUrl(val);
          ensureImgCors(this, next);
          return imgSrcDesc.set.call(this, next);
        },
      });
    }

    const origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, val) {
      const lower = String(name).toLowerCase();
      if (lower === 'onerror' && this.tagName === 'SCRIPT') return;
      if ((this.tagName === 'SCRIPT' || this.tagName === 'IFRAME') && lower === 'src' && isBlockedUrl(val)) {
        if (this.tagName === 'SCRIPT') neutralizeScript(this);
        return;
      }
      if (this.tagName === 'SCRIPT' && lower === 'src') {
        return origSetAttr.call(this, name, rewriteBlockedCdnUrl(val));
      }
      if (this.tagName === 'IMG' && lower === 'src') {
        const next = rewriteBlockedCdnUrl(val);
        ensureImgCors(this, next);
        return origSetAttr.call(this, name, next);
      }
      return origSetAttr.call(this, name, val);
    };

    const origAppendChild = Node.prototype.appendChild;
    Node.prototype.appendChild = function (child) {
      if (isBlockedNode(child)) {
        if (child?.tagName === 'SCRIPT') neutralizeScript(child);
        return child;
      }
      return origAppendChild.call(this, child);
    };

    const origInsertBefore = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function (child, ref) {
      if (isBlockedNode(child)) {
        if (child?.tagName === 'SCRIPT') neutralizeScript(child);
        return child;
      }
      return origInsertBefore.call(this, child, ref);
    };

    const origReplaceChild = Node.prototype.replaceChild;
    Node.prototype.replaceChild = function (nextChild, oldChild) {
      if (isBlockedNode(nextChild)) {
        if (nextChild?.tagName === 'SCRIPT') neutralizeScript(nextChild);
        return oldChild;
      }
      return origReplaceChild.call(this, nextChild, oldChild);
    };

    const origWrite = document.write.bind(document);
    document.write = (...args) => {
      const joined = args.join('');
      if (isBlockedUrl(joined) || INLINE_RE.test(joined) || /data-r\\s*=|adsbygoogle/i.test(joined)) {
        return;
      }
      return origWrite(...args);
    };
    const origWriteln = document.writeln.bind(document);
    document.writeln = (...args) => {
      const joined = args.join('');
      if (isBlockedUrl(joined) || INLINE_RE.test(joined) || /data-r\\s*=|adsbygoogle/i.test(joined)) {
        return;
      }
      return origWriteln(...args);
    };
  } catch {}

  try {
    document.addEventListener(
      'click',
      (e) => {
        const anchor = e.target?.closest?.('a[href]');
        if (!anchor) return;
        const href = anchor.getAttribute('href') || '';
        if (isBlockedUrl(href)) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );
  } catch {}

  try {
    const emitDiag = (payload) => {
      try {
        if (window.parent && window.parent !== window) {
          const out =
            payload && payload.type === 'network' && payload.url
              ? { ...payload, url: resolveDiagUrl(payload.url) }
              : payload;
          window.parent.postMessage({ __velohubDiag: true, ...out }, '*');
        }
      } catch {}
    };
    const nowMs = () =>
      typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    const classifyErr = (err) => {
      const name = String(err?.name || '');
      const msg = String(err?.message || err || '');
      if (name === 'TimeoutError' || /timeout|timed out/i.test(msg)) return 'Timeout (request exceeded allowed duration)';
      if (name === 'AbortError' || /abort/i.test(msg)) return 'Aborted (cancelled by timeout or navigation)';
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'Offline (browser reports no network connection)';
      if (/cors|cross-origin/i.test(msg)) return 'CORS error (blocked by cross-origin policy)';
      if (name === 'TypeError' || /failed to fetch|load failed|networkerror/i.test(msg)) {
        return 'Network or CORS failure (exact cause unknown — browser hides details)';
      }
      return msg || 'Unknown request failure';
    };

    const defaultGhBranch = () => {
      try {
        const b = String(document.baseURI || '');
        const bm = b.match(/\\/gh\\/[^/]+\\/[^/@]+@([^/]+)\\//i);
        if (bm && bm[1]) return bm[1];
      } catch {}
      return 'main';
    };

    const toRawGhFallback = (urlStr) => {
      const s = String(urlStr || '');
      const m =
        s.match(
          /^https:\\/\\/(?:cdn|fastly|gcore)\\.jsdelivr\\.net\\/gh\\/([^/]+)\\/([^/@]+)(?:@([^/]+))?\\/(.+)$/i
        ) ||
        s.match(
          /^https:\\/\\/cdn\\.statically\\.io\\/gh\\/([^/]+)\\/([^/@]+)(?:@([^/]+))?\\/(.+)$/i
        );
      if (m) {
        return (
          'https://raw.githubusercontent.com/' +
          m[1] +
          '/' +
          m[2] +
          '/' +
          (m[3] || defaultGhBranch()) +
          '/' +
          m[4]
        );
      }
      const ghk = s.match(
        /^https:\\/\\/rawcdn\\.githack\\.com\\/([^/]+)\\/([^/]+)\\/([^/]+)\\/(.+)$/i
      );
      if (ghk) {
        return 'https://raw.githubusercontent.com/' + ghk[1] + '/' + ghk[2] + '/' + ghk[3] + '/' + ghk[4];
      }
      return null;
    };

    try {
      const imgOnErrDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onerror');
      if (imgOnErrDesc?.set && imgOnErrDesc.configurable && typeof HTMLImageElement !== 'undefined') {
        Object.defineProperty(HTMLImageElement.prototype, 'onerror', {
          configurable: true,
          enumerable: true,
          get() {
            return this.__vhOrigImgOnErr || null;
          },
          set(fn) {
            this.__vhOrigImgOnErr = fn;
            if (typeof fn !== 'function') {
              imgOnErrDesc.set.call(this, fn);
              return;
            }
            const wrapped = function (ev) {
              try {
                const curSrc = resolveDiagUrl(this.currentSrc || this.getAttribute('src') || this.src || '');
                const fb = !this.dataset?.vhImgRetried ? toRawGhFallback(curSrc) : null;
                if (fb && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
                  if (this.dataset) this.dataset.vhImgRetried = '1';
                  emitDiag({
                    type: 'log',
                    level: 'info',
                    source: 'iframe',
                    message: 'Retrying failed CDN image via raw.githubusercontent.com',
                    detail: curSrc + ' -> ' + fb,
                  });
                  this.src = fb;
                  return;
                }
              } catch {}
              return fn.call(this, ev);
            };
            imgOnErrDesc.set.call(this, wrapped);
          },
        });
      }
    } catch {}

    if (typeof window.fetch === 'function') {
      const origFetch = window.fetch.bind(window);
      window.fetch = async function (input, init) {
        const start = nowMs();
        const url = typeof input === 'string' ? input : input?.url || String(input || '');
        const resolved = resolveDiagUrl(url);
        const method = String(init?.method || input?.method || 'GET').toUpperCase();
        if (isBlockedUrl(resolved)) {
          emitDiag({
            type: 'network',
            kind: 'fetch',
            method,
            url: resolved,
            status: null,
            ok: null,
            durationMs: 0,
            failureReason: null,
            note: 'Skipped by VeloHub ad shield (ad/tracker URL)',
          });
          return new Response('', {
            status: 200,
            statusText: 'Skipped by VeloHub ad shield',
            headers: { 'Content-Type': 'text/plain' },
          });
        }

        const canRetry =
          (method === 'GET' || method === 'HEAD') &&
          !(typeof navigator !== 'undefined' && navigator.onLine === false);
        const fallbackUrl = canRetry ? toRawGhFallback(resolved) : null;

        const tryFallbackFetch = async (primaryReason, primaryStatus) => {
          if (!fallbackUrl || fallbackUrl === resolved) return null;
          emitDiag({
            type: 'network',
            kind: 'fetch',
            method,
            url: resolved,
            status: primaryStatus,
            ok: false,
            durationMs: nowMs() - start,
            failureReason: primaryReason,
            note: 'Retrying via raw.githubusercontent.com',
          });
          emitDiag({
            type: 'log',
            level: 'info',
            source: 'iframe',
            message: 'Retrying failed CDN fetch via raw.githubusercontent.com',
            detail: resolved + ' -> ' + fallbackUrl,
          });
          const fbStart = nowMs();
          const fbInput =
            typeof input === 'string' || typeof Request === 'undefined'
              ? fallbackUrl
              : new Request(fallbackUrl, {
                  method: input.method,
                  headers: input.headers,
                  cache: input.cache,
                  credentials: input.credentials,
                  mode: 'cors',
                  signal: init?.signal || input.signal,
                });
          const fbRes = await origFetch(fbInput, typeof input === 'string' ? init : undefined);
          const fbOpaque = fbRes.type === 'opaque';
          emitDiag({
            type: 'network',
            kind: 'fetch',
            method,
            url: fallbackUrl,
            status: fbOpaque ? null : fbRes.status,
            ok: fbOpaque ? null : fbRes.ok,
            durationMs: nowMs() - fbStart,
            failureReason: fbOpaque
              ? 'Opaque cross-origin response (status hidden by CORS)'
              : fbRes.ok
                ? null
                : 'HTTP ' + fbRes.status + (fbRes.statusText ? ' ' + fbRes.statusText : ''),
          });
          return fbRes;
        };

        try {
          const res = await origFetch(input, init);
          const opaque = res.type === 'opaque';
          const shouldRetry =
            fallbackUrl &&
            fallbackUrl !== resolved &&
            !opaque &&
            (res.status === 403 || res.status === 404 || res.status >= 500);
          if (shouldRetry) {
            try {
              const fbRes = await tryFallbackFetch(
                'HTTP ' + res.status + (res.statusText ? ' ' + res.statusText : ''),
                res.status
              );
              if (fbRes) return fbRes;
            } catch (fbErr) {
              emitDiag({
                type: 'network',
                kind: 'fetch',
                method,
                url: fallbackUrl,
                status: null,
                ok: false,
                durationMs: nowMs() - start,
                failureReason: classifyErr(fbErr),
              });
            }
          }
          emitDiag({
            type: 'network',
            kind: 'fetch',
            method,
            url: resolved,
            status: opaque ? null : res.status,
            ok: opaque ? null : res.ok,
            durationMs: nowMs() - start,
            failureReason: opaque
              ? 'Opaque cross-origin response (status hidden by CORS)'
              : res.ok
                ? null
                : 'HTTP ' + res.status + (res.statusText ? ' ' + res.statusText : ''),
          });
          return res;
        } catch (err) {
          const primaryReason = classifyErr(err);
          if (fallbackUrl && fallbackUrl !== resolved && err?.name !== 'AbortError') {
            try {
              const fbRes = await tryFallbackFetch(primaryReason, null);
              if (fbRes) return fbRes;
            } catch {}
          }
          emitDiag({
            type: 'network',
            kind: 'fetch',
            method,
            url: resolved,
            status: null,
            ok: false,
            durationMs: nowMs() - start,
            failureReason: primaryReason,
          });
          throw err;
        }
      };
    }

    if (typeof XMLHttpRequest !== 'undefined') {
      const OrigXHR = XMLHttpRequest;
      const XHR_ON_EVENTS = [
        'readystatechange',
        'loadstart',
        'progress',
        'abort',
        'error',
        'load',
        'timeout',
        'loadend',
      ];

      class VeloXMLHttpRequest extends EventTarget {
        constructor() {
          super();
          this._active = new OrigXHR();
          this._method = 'GET';
          this._rawUrl = '';
          this._resolvedUrl = '';
          this._async = true;
          this._headers = [];
          this._responseType = '';
          this._timeout = 0;
          this._withCredentials = false;
          this._overrideMime = null;
          this._body = undefined;
          this._adBlocked = false;
          this._fallbackUrl = null;
          this._retried = false;
          this._aborted = false;
          this._start = 0;
          this._diagDone = false;
          this._onHandlers = {};
        }

        get readyState() {
          return this._active.readyState;
        }
        get status() {
          return this._active.status;
        }
        get statusText() {
          return this._active.statusText;
        }
        get response() {
          return this._active.response;
        }
        get responseText() {
          return this._active.responseText;
        }
        get responseXML() {
          return this._active.responseXML;
        }
        get responseURL() {
          return this._active.responseURL;
        }
        get upload() {
          return this._active.upload;
        }
        get responseType() {
          return this._active.responseType;
        }
        set responseType(val) {
          this._responseType = val;
          this._active.responseType = val;
        }
        get timeout() {
          return this._active.timeout;
        }
        set timeout(val) {
          this._timeout = val;
          this._active.timeout = val;
        }
        get withCredentials() {
          return this._active.withCredentials;
        }
        set withCredentials(val) {
          this._withCredentials = Boolean(val);
          this._active.withCredentials = Boolean(val);
        }

        getAllResponseHeaders() {
          return this._active.getAllResponseHeaders();
        }
        getResponseHeader(name) {
          return this._active.getResponseHeader(name);
        }
        overrideMimeType(mime) {
          this._overrideMime = mime;
          return this._active.overrideMimeType(mime);
        }
        setRequestHeader(name, value) {
          this._headers.push([name, value]);
          return this._active.setRequestHeader(name, value);
        }

        open(method, url, asyncFlag) {
          this._method = String(method || 'GET');
          this._rawUrl = String(url || '');
          this._resolvedUrl = resolveDiagUrl(this._rawUrl);
          this._async = asyncFlag !== false;
          this._headers = [];
          this._retried = false;
          this._aborted = false;
          this._diagDone = false;

          if (isBlockedUrl(this._resolvedUrl)) {
            this._adBlocked = true;
            this._fallbackUrl = null;
            const args = Array.from(arguments);
            args[0] = 'GET';
            args[1] = 'data:text/plain;charset=utf-8,';
            if (args.length < 3) args[2] = this._async;
            return this._active.open.apply(this._active, args);
          }

          this._adBlocked = false;
          const upper = this._method.toUpperCase();
          if (this._async && (upper === 'GET' || upper === 'HEAD')) {
            const fb = toRawGhFallback(this._resolvedUrl);
            this._fallbackUrl = fb && fb !== this._resolvedUrl ? fb : null;
          } else {
            this._fallbackUrl = null;
          }
          return this._active.open.apply(this._active, arguments);
        }

        abort() {
          this._aborted = true;
          try {
            this._active.abort();
          } catch {}
        }

        _emitDiag(target, forced) {
          if (this._diagDone) return;
          this._diagDone = true;
          const status = target.status || null;
          const httpErr = status !== null && status >= 400;
          emitDiag({
            type: 'network',
            kind: 'xhr',
            method: this._method,
            url: this._resolvedUrl,
            status,
            ok: forced ? false : status !== null ? status < 400 : null,
            durationMs: nowMs() - this._start,
            failureReason:
              forced || (httpErr ? 'HTTP ' + status + (target.statusText ? ' ' + target.statusText : '') : null),
          });
        }

        _dispatchForwarded(type, srcEv) {
          if (type === 'readystatechange' || typeof ProgressEvent === 'undefined') {
            this.dispatchEvent(new Event(type));
            return;
          }
          this.dispatchEvent(
            new ProgressEvent(type, {
              lengthComputable: Boolean(srcEv?.lengthComputable),
              loaded: Number(srcEv?.loaded || 0),
              total: Number(srcEv?.total || 0),
            })
          );
        }

        _triggerRetry(failedXhr, reason) {
          if (this._retried || this._aborted || !this._fallbackUrl) return false;
          this._retried = true;
          failedXhr.__vhSuppressed = true;
          emitDiag({
            type: 'network',
            kind: 'xhr',
            method: this._method,
            url: this._resolvedUrl,
            status: failedXhr.status || null,
            ok: false,
            durationMs: nowMs() - this._start,
            failureReason: reason || null,
            note: 'Retrying via raw.githubusercontent.com',
          });
          emitDiag({
            type: 'log',
            level: 'info',
            source: 'iframe',
            message: 'Retrying failed CDN asset via raw.githubusercontent.com',
            detail: this._resolvedUrl + ' -> ' + this._fallbackUrl,
          });

          const retry = new OrigXHR();
          this._active = retry;
          this._resolvedUrl = this._fallbackUrl;
          this._start = nowMs();
          this._diagDone = false;
          retry.open(this._method, this._fallbackUrl, true);
          if (this._responseType) retry.responseType = this._responseType;
          if (this._timeout) retry.timeout = this._timeout;
          if (this._withCredentials) retry.withCredentials = true;
          if (this._overrideMime) retry.overrideMimeType(this._overrideMime);
          for (let i = 0; i < this._headers.length; i++) {
            try {
              retry.setRequestHeader(this._headers[i][0], this._headers[i][1]);
            } catch {}
          }
          this._attachListeners(retry, false);
          retry.send(this._body);
          return true;
        }

        _attachListeners(target, canRetry) {
          const isRetryableStatus = (st) => st === 0 || st === 403 || st === 404 || st >= 500;

          target.addEventListener('readystatechange', () => {
            if (target !== this._active || target.__vhSuppressed) return;
            const rs = target.readyState;
            const st = target.status || 0;
            if (rs < 4) {
              if (!canRetry || rs < 2 || !isRetryableStatus(st)) {
                this._dispatchForwarded('readystatechange', null);
              }
              return;
            }
            if (canRetry && !this._aborted && isRetryableStatus(st)) {
              const reason = st
                ? 'HTTP ' + st + (target.statusText ? ' ' + target.statusText : '')
                : typeof navigator !== 'undefined' && navigator.onLine === false
                  ? 'Offline (browser reports no network connection)'
                  : 'Network or CORS failure (exact cause unknown — status 0)';
              if (this._triggerRetry(target, reason)) return;
            }
            this._dispatchForwarded('readystatechange', null);
          });

          target.addEventListener('loadstart', (ev) => {
            if (target !== this._active || target.__vhSuppressed || this._retried) return;
            this._dispatchForwarded('loadstart', ev);
          });

          target.addEventListener('progress', (ev) => {
            if (target !== this._active || target.__vhSuppressed) return;
            const st = target.status || 0;
            if (canRetry && target.readyState >= 2 && isRetryableStatus(st)) return;
            this._dispatchForwarded('progress', ev);
          });

          target.addEventListener('load', (ev) => {
            if (target !== this._active || target.__vhSuppressed) return;
            const st = target.status || 0;
            if (canRetry && !this._aborted && isRetryableStatus(st)) {
              const reason = st ? 'HTTP ' + st + (target.statusText ? ' ' + target.statusText : '') : 'Network or CORS failure (status 0)';
              if (this._triggerRetry(target, reason)) return;
            }
            this._emitDiag(target, null);
            this._dispatchForwarded('load', ev);
          });

          target.addEventListener('error', (ev) => {
            if (target !== this._active || target.__vhSuppressed) return;
            const reason =
              typeof navigator !== 'undefined' && navigator.onLine === false
                ? 'Offline (browser reports no network connection)'
                : 'Network or CORS failure (exact cause unknown — status 0)';
            if (canRetry && !this._aborted && this._triggerRetry(target, reason)) return;
            this._emitDiag(target, reason);
            this._dispatchForwarded('error', ev);
          });

          target.addEventListener('timeout', (ev) => {
            if (target !== this._active || target.__vhSuppressed) return;
            const reason = 'Timeout (XMLHttpRequest timed out)';
            if (canRetry && !this._aborted && this._triggerRetry(target, reason)) return;
            this._emitDiag(target, reason);
            this._dispatchForwarded('timeout', ev);
          });

          target.addEventListener('abort', (ev) => {
            if (target !== this._active || target.__vhSuppressed) return;
            this._emitDiag(target, 'Aborted (cancelled by caller or navigation)');
            this._dispatchForwarded('abort', ev);
          });

          target.addEventListener('loadend', (ev) => {
            if (target !== this._active || target.__vhSuppressed) return;
            this._emitDiag(target, null);
            this._dispatchForwarded('loadend', ev);
          });
        }

        send(body) {
          this._body = body;
          this._start = nowMs();
          this._diagDone = false;
          if (this._adBlocked) {
            this._diagDone = true;
            emitDiag({
              type: 'network',
              kind: 'xhr',
              method: this._method,
              url: this._resolvedUrl,
              status: null,
              ok: null,
              durationMs: 0,
              failureReason: null,
              note: 'Skipped by VeloHub ad shield (ad/tracker URL)',
            });
            this._attachListeners(this._active, false);
            return this._active.send.apply(this._active, arguments);
          }
          const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
          const canRetry = Boolean(this._fallbackUrl && !this._retried && !offline);
          this._attachListeners(this._active, canRetry);
          return this._active.send.apply(this._active, arguments);
        }
      }

      for (let i = 0; i < XHR_ON_EVENTS.length; i++) {
        const evName = XHR_ON_EVENTS[i];
        Object.defineProperty(VeloXMLHttpRequest.prototype, 'on' + evName, {
          configurable: true,
          enumerable: true,
          get() {
            return this._onHandlers[evName] || null;
          },
          set(fn) {
            const prev = this._onHandlers[evName];
            if (prev) this.removeEventListener(evName, prev);
            this._onHandlers[evName] = typeof fn === 'function' ? fn : null;
            if (typeof fn === 'function') this.addEventListener(evName, fn);
          },
        });
      }

      VeloXMLHttpRequest.UNSENT = VeloXMLHttpRequest.prototype.UNSENT = 0;
      VeloXMLHttpRequest.OPENED = VeloXMLHttpRequest.prototype.OPENED = 1;
      VeloXMLHttpRequest.HEADERS_RECEIVED = VeloXMLHttpRequest.prototype.HEADERS_RECEIVED = 2;
      VeloXMLHttpRequest.LOADING = VeloXMLHttpRequest.prototype.LOADING = 3;
      VeloXMLHttpRequest.DONE = VeloXMLHttpRequest.prototype.DONE = 4;

      window.XMLHttpRequest = VeloXMLHttpRequest;
    }

    window.addEventListener(
      'error',
      (event) => {
        const t = event.target;
        if (t && t !== window && t.tagName) {
          if (t.dataset && t.dataset.velohubBlocked === '1') return;
          const tag = t.tagName.toLowerCase();
          if (tag === 'img') {
            const curSrc = resolveDiagUrl(t.currentSrc || t.getAttribute('src') || '');
            const fb = !t.dataset?.vhImgRetried ? toRawGhFallback(curSrc) : null;
            if (fb && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
              if (t.dataset) t.dataset.vhImgRetried = '1';
              event.stopPropagation();
              emitDiag({
                type: 'log',
                level: 'info',
                source: 'iframe',
                message: 'Retrying failed jsDelivr image via raw.githubusercontent.com',
                detail: curSrc + ' -> ' + fb,
              });
              t.src = fb;
              return;
            }
          }
          if (tag === 'img' || tag === 'script' || tag === 'link' || tag === 'audio' || tag === 'video' || tag === 'source' || tag === 'iframe') {
            const rel = t.getAttribute('rel') || '';
            const kind =
              tag === 'link'
                ? /stylesheet/i.test(rel)
                  ? 'stylesheet'
                  : /font/i.test(rel)
                    ? 'font'
                    : 'resource'
                : tag === 'audio' || tag === 'video' || tag === 'source'
                  ? 'media'
                  : tag;
            emitDiag({
              type: 'network',
              kind,
              method: 'LOAD',
              url: t.getAttribute('src') || t.getAttribute('href') || t.currentSrc || '(unknown)',
              status: null,
              ok: false,
              durationMs: null,
              failureReason: 'Resource load failed (exact status/cause hidden by browser)',
            });
            return;
          }
        }
        if (event.message || event.error) {
          emitDiag({
            type: 'log',
            level: 'error',
            source: 'iframe-js',
            message: event.message || String(event.error),
            detail: [event.filename, event.lineno ? 'line ' + event.lineno : '', event.error?.stack || '']
              .filter(Boolean)
              .join(' · '),
          });
        }
      },
      true
    );

    window.addEventListener('unhandledrejection', (event) => {
      const r = event.reason;
      emitDiag({
        type: 'log',
        level: 'error',
        source: 'iframe-promise',
        message: r instanceof Error ? r.name + ': ' + r.message : String(r ?? 'Unhandled promise rejection'),
        detail: r instanceof Error ? r.stack : null,
      });
    });

    const origErr = console.error.bind(console);
    console.error = function () {
      try {
        const msg = Array.from(arguments)
          .map((a) => (a instanceof Error ? a.name + ': ' + a.message : typeof a === 'string' ? a : String(a)))
          .join(' ');
        emitDiag({ type: 'log', level: 'error', source: 'iframe-console', message: msg });
      } catch {}
      return origErr.apply(console, arguments);
    };
  } catch {}
})();
</script>`;

export function isFilterRedirectUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return /securly|blocksi|goguardian|lightspeedsystems|linewize|contentkeeper|webfilter|filter/i.test(
      hostname
    );
  } catch {
    return false;
  }
}

export function isValidGameHtml(html: string): boolean {
  const visibleText = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();

  if (
    /securly|this site is blocked|site blocked|website blocked|blocked by (?:your|the) (?:school|organization|administrator)|access denied|web filter|content filtered|policy violation|not allowed to access/i.test(
      visibleText
    )
  ) {
    return false;
  }

  // Reject portal listing wrapper pages (e.g., broken GFiles "Opium Games" stubs with missing CSS/Masonry)
  if (
    /new\s+Masonry\s*\(/i.test(html) &&
    /\/css\/footer\.css|\/css\/header\.css|Opium Games/i.test(html) &&
    !/<canvas\b|<iframe\b|c2runtime|unityloader|unityinstance|ruffle/i.test(html)
  ) {
    return false;
  }

  return /<(?:script|canvas|iframe|object|embed)\b/i.test(html);
}

/**
 * Removes ad-network loaders, obfuscated scam-ad injectors (e.g. gn-math data-r scripts),
 * AdSense containers, meta-refresh redirects, and script onerror fallbacks from remote HTML.
 */
export function stripAdsAndHijacks(html: string): string {
  let out = html
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?(?:X-Frame-Options|refresh)["']?[^>]*>/gi, '')
    .replace(/<script\b[^>]*\bdata-r\s*=\s*["'][^"']*["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<ins\b[^>]*\bclass\s*=\s*["'][^"']*adsbygoogle[^"']*["'][^>]*>(?:[\s\S]*?<\/ins>)?/gi, '');

  // Strip external ad/tracker/hijack <script src="..."> tags
  out = out.replace(
    /<script\b([^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*)>[\s\S]*?<\/script>/gi,
    (full, _attrs: string, dSrc?: string, sSrc?: string, bSrc?: string) => {
      const src = dSrc ?? sSrc ?? bSrc ?? '';
      return isAdOrTrackerUrl(src) ? '' : full;
    }
  );

  // Strip inline ad-injector <script> blocks (without a src attribute)
  out = out.replace(
    /<script\b(?![^>]*\bsrc\s*=)([^>]*)>([\s\S]*?)<\/script>/gi,
    (full, _attrs: string, body: string) => {
      return INLINE_AD_PAYLOAD_RE.test(body) ? '' : full;
    }
  );

  // Strip ad <iframe> elements targeting blocked ad domains
  out = out.replace(
    /<iframe\b([^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*)>(?:[\s\S]*?<\/iframe>)?/gi,
    (full, _attrs: string, dSrc?: string, sSrc?: string, bSrc?: string) => {
      const src = dSrc ?? sSrc ?? bSrc ?? '';
      return isAdOrTrackerUrl(src) ? '' : full;
    }
  );

  // Strip onerror/onabort handlers on remaining <script> tags so school-blocked scripts cannot trigger fallback ads
  out = out.replace(
    /<script\b([^>]*?)\s+on(?:error|abort)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)([^>]*)>/gi,
    '<script$1$2>'
  );

  return out;
}

function getRepoRootUrl(baseUrl?: string): string | null {
  if (!baseUrl) return null;
  const cdnMatch = baseUrl.match(
    /^(https:\/\/(?:cdn\.jsdelivr\.net|fastly\.jsdelivr\.net|gcore\.jsdelivr\.net|cdn\.statically\.io)\/gh\/[^/]+\/[^/@]+(?:@[^/]+)?\/)/i
  );
  if (cdnMatch) return cdnMatch[1];

  const githackOrRawMatch = baseUrl.match(
    /^(https:\/\/(?:rawcdn\.githack\.com|raw\.githubusercontent\.com)\/[^/]+\/[^/]+\/[^/]+\/)/i
  );
  if (githackOrRawMatch) return githackOrRawMatch[1];

  return null;
}

function rewriteRootRelativeUrls(html: string, baseUrl?: string): string {
  const existingBaseMatch = html.match(/<base\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/i);
  const effectiveBase = existingBaseMatch?.[1] || baseUrl;
  const repoRoot = getRepoRootUrl(effectiveBase);
  if (!repoRoot) return html;

  return html.replace(
    /(\b(?:src|href|poster)\s*=\s*)(["'])\/(?!\/)([^"'\n<>]*)\2/gi,
    (_m, attr: string, quote: string, path: string) => `${attr}${quote}${repoRoot}${path}${quote}`
  );
}

function rewriteAssetCdnUrls(html: string, mirrorUrl?: string): string {
  let host = '';
  if (mirrorUrl) {
    try {
      host = new URL(mirrorUrl).hostname.toLowerCase();
    } catch {
      host = '';
    }
  }

  // Always repair known-blocked jsDelivr gn-math repo links using verified mirror repos/CDNs
  let out = html.replace(
    /https:\/\/cdn\.jsdelivr\.net\/gh\/gn-math\/html(?:@[^/"'\s<>]+)?\//gi,
    'https://cdn.statically.io/gh/gn-math/html@main/'
  );

  // jsDelivr blocks user "genizy" (403); route genizy/ice-dodo to the fast unblocked bubblfan/ice-dodo mirror
  out = out.replace(
    /https:\/\/(?:cdn|fastly|gcore)\.jsdelivr\.net\/gh\/genizy\/ice-dodo(@[^/"'\s<>]+)?\//gi,
    (_m, ref?: string) => `https://cdn.jsdelivr.net/gh/bubblfan/ice-dodo${ref || ''}/`
  );

  // cdn.jsdelivr.net/gh/gn-math/assets returns 403 globally; route unconditionally to working mirrors
  out = out.replace(
    /https:\/\/cdn\.jsdelivr\.net\/gh\/gn-math\/assets(?:@[^/"'\s<>]+)?\//gi,
    host === 'cdn.statically.io'
      ? 'https://cdn.statically.io/gh/gn-math/assets@main/'
      : 'https://fastly.jsdelivr.net/gh/freebuisness/assets@main/'
  );

  if (host === 'cdn.statically.io') {
    out = out.replace(
      /https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)(?:@([^/"'\s<>]+))?\//gi,
      (_m, owner: string, repo: string, ref?: string) =>
        `https://cdn.statically.io/gh/${owner}/${repo}@${ref || 'main'}/`
    );
    out = out.replace(
      /https:\/\/rawcdn\.githack\.com\/([^/]+)\/([^/]+)\/([^/"'\s<>]+)\//gi,
      (_m, owner: string, repo: string, ref: string) =>
        `https://cdn.statically.io/gh/${owner}/${repo}@${ref}/`
    );
  } else if (host === 'rawcdn.githack.com') {
    out = out.replace(
      /https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)(?:@([^/"'\s<>]+))?\//gi,
      (_m, owner: string, repo: string, ref?: string) =>
        `https://rawcdn.githack.com/${owner}/${repo}/${ref || 'main'}/`
    );
  } else if (host === 'fastly.jsdelivr.net' || host === 'cdn.jsdelivr.net' || host === 'gcore.jsdelivr.net') {
    if (host !== 'cdn.jsdelivr.net') {
      out = out.replace(
        /https:\/\/cdn\.jsdelivr\.net\/gh\//gi,
        `https://${host}/gh/`
      );
    }
    out = out.replace(
      /https:\/\/rawcdn\.githack\.com\/([^/]+)\/([^/]+)\/([^/"'\s<>]+)\//gi,
      (_m, owner: string, repo: string, ref: string) =>
        `https://${host}/gh/${owner}/${repo}@${ref}/`
    );
  }

  return out;
}

/**
 * Adds crossorigin="anonymous" to <script src="..."> and <img src="..."> tags targeting
 * CORS-wildcard CDN hosts (jsDelivr, Statically, raw.githubusercontent.com) so Chrome
 * reveals real JS error details instead of "Script error." and WebGL texImage2D does
 * not throw SecurityError on tainted images inside sandboxed srcDoc iframes.
 */
function addCrossoriginToCdnElements(html: string, baseUrl?: string, mirrorUrl?: string): string {
  const existingBaseMatch = html.match(/<base\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
  const existingBase = existingBaseMatch ? (existingBaseMatch[1] ?? existingBaseMatch[2] ?? existingBaseMatch[3] ?? '').trim() : '';
  const effectiveBase = existingBase || baseUrl || mirrorUrl || '';

  return html.replace(/<(script|img)\b([^>]*)>/gi, (full, tag: string, attrs: string) => {
    if (/\bcrossorigin(?:\s|=|$)/i.test(attrs)) return full;
    const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
    if (!srcMatch) return full;
    const rawSrc = (srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '').trim();
    if (!rawSrc || /^(?:data|blob|javascript):/i.test(rawSrc)) return full;

    try {
      const normalized = rawSrc.startsWith('//') ? `https:${rawSrc}` : rawSrc;
      const resolved = effectiveBase ? new URL(normalized, effectiveBase) : new URL(normalized);
      if (!CORS_WILDCARD_CDN_HOST_RE.test(resolved.hostname)) return full;
    } catch {
      return full;
    }

    if (/\/\s*$/.test(attrs)) {
      return `<${tag}${attrs.replace(/\/\s*$/, ' crossorigin="anonymous" /')}>`;
    }
    return `<${tag}${attrs} crossorigin="anonymous">`;
  });
}

/**
 * Cookie Clicker's stock main.js checks `if (top != self) Game.ErrorFrame()` on window.onload,
 * showing "Oops. Wrong address!" inside any iframe. Redirecting Game.ErrorFrame to Game.Load
 * immediately after main.js executes lets the game boot normally inside VeloHub.
 */
function patchCookieClickerFrameGuard(html: string): string {
  if (!/\bCookie Clicker\b/i.test(html) || !/\b(?:dashnet|orteil|javascriptError)\b/i.test(html)) {
    return html;
  }
  const compatScript =
    `<script data-velohub-compat>(()=>{try{if(window.Game&&typeof window.Game.Load==='function'){window.Game.ErrorFrame=function(){if(!window.Game.ready)window.Game.Load();};}}catch{}})();</script>`;
  const mainScriptRe = /(<script\b[^>]*\bsrc\s*=\s*(?:"[^"]*main\.js[^"]*"|'[^']*main\.js[^']*'|[^\s>]*main\.js[^\s>]*)[^>]*>\s*<\/script>)/i;
  if (mainScriptRe.test(html)) {
    return html.replace(mainScriptRe, `$1\n${compatScript}`);
  }
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${compatScript}\n</body>`);
  }
  return `${html}\n${compatScript}`;
}

/**
 * Prepares fetched remote game HTML for safe, ad-free playback inside a sandboxed srcDoc:
 * 1. Strips scam-ad loaders, AdSense/tracker scripts, meta-refresh/X-Frame-Options, and script onerror fallbacks.
 * 2. Installs runtime popup, script-injection, redirect, and beforeunload guards before game scripts execute.
 * 3. Rewrites blocked/stale CDN asset references (e.g. gn-math/assets, GitHack, jsDelivr) to match working CDNs.
 * 4. Resolves repo root-relative src/href attributes against the repository root for CDN-hosted archives.
 * 5. Adds crossorigin="anonymous" to CORS-capable CDN scripts and images so exception details aren't masked
 *    as "Script error." and WebGL textures aren't tainted inside srcDoc.
 * 6. Patches Cookie Clicker's `top != self` frame check so it boots cleanly inside VeloHub's iframe.
 * 7. Injects <base href="..."> inside <head> when baseUrl is provided and no <base> tag exists,
 *    ensuring relative JS, CSS, WASM, Unity, and image assets resolve against the upstream CDN.
 */
export function prepareGameSrcDoc(html: string, baseUrl?: string, mirrorUrl?: string): string {
  let cleaned = stripAdsAndHijacks(html);
  cleaned = rewriteAssetCdnUrls(cleaned, mirrorUrl);
  cleaned = rewriteRootRelativeUrls(cleaned, baseUrl);
  cleaned = addCrossoriginToCdnElements(cleaned, baseUrl, mirrorUrl);
  cleaned = patchCookieClickerFrameGuard(cleaned);

  const safetyHeadBlock = `${GAME_SAFETY_STYLE}\n${GAME_SAFETY_SCRIPT}`;

  if (/<head\b[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(
      /<head\b[^>]*>/i,
      (match) => `${match}\n${safetyHeadBlock}`
    );
  } else if (/<html\b[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(
      /<html\b[^>]*>/i,
      (match) => `${match}\n<head>${safetyHeadBlock}</head>`
    );
  } else {
    cleaned = `<head>${safetyHeadBlock}</head>\n${cleaned}`;
  }

  if (baseUrl && !/<base\b/i.test(cleaned)) {
    const baseTag = `<base href="${escapeAttr(baseUrl)}" />`;
    if (/<head\b[^>]*>/i.test(cleaned)) {
      cleaned = cleaned.replace(/<head\b[^>]*>/i, (match) => `${match}\n${baseTag}`);
    } else if (/<html\b[^>]*>/i.test(cleaned)) {
      cleaned = cleaned.replace(/<html\b[^>]*>/i, (match) => `${match}\n<head>${baseTag}</head>`);
    } else {
      cleaned = `<head>${baseTag}</head>\n${cleaned}`;
    }
  }

  return cleaned;
}

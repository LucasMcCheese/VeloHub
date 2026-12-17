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

const GAME_SAFETY_SCRIPT = `<script data-velohub-safety>
(() => {
  const HOST_RE = new RegExp(${JSON.stringify(BLOCKED_AD_HOST_RE.source)}, 'i');
  const PATH_RE = new RegExp(${JSON.stringify(BLOCKED_AD_PATH_RE.source)}, 'i');
  const INLINE_RE = new RegExp(${JSON.stringify(INLINE_AD_PAYLOAD_RE.source)}, 'i');
  const isBlockedUrl = (u) => {
    const s = String(u || '').trim();
    return Boolean(s && (HOST_RE.test(s) || PATH_RE.test(s)));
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
          scriptSrcDesc.set.call(this, val);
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
      if (isBlockedUrl(joined) || INLINE_RE.test(joined) || /data-r\s*=|adsbygoogle/i.test(joined)) {
        return;
      }
      return origWrite(...args);
    };
    const origWriteln = document.writeln.bind(document);
    document.writeln = (...args) => {
      const joined = args.join('');
      if (isBlockedUrl(joined) || INLINE_RE.test(joined) || /data-r\s*=|adsbygoogle/i.test(joined)) {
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
 * Prepares fetched remote game HTML for safe, ad-free playback inside a sandboxed srcDoc:
 * 1. Strips scam-ad loaders, AdSense/tracker scripts, meta-refresh/X-Frame-Options, and script onerror fallbacks.
 * 2. Installs runtime popup, script-injection, redirect, and beforeunload guards before game scripts execute.
 * 3. Rewrites blocked/stale CDN asset references (e.g. gn-math/assets, GitHack, jsDelivr) to match working CDNs.
 * 4. Resolves repo root-relative src/href attributes against the repository root for CDN-hosted archives.
 * 5. Injects <base href="..."> inside <head> when baseUrl is provided and no <base> tag exists,
 *    ensuring relative JS, CSS, WASM, Unity, and image assets resolve against the upstream CDN.
 */
export function prepareGameSrcDoc(html: string, baseUrl?: string, mirrorUrl?: string): string {
  let cleaned = stripAdsAndHijacks(html);
  cleaned = rewriteAssetCdnUrls(cleaned, mirrorUrl);
  cleaned = rewriteRootRelativeUrls(cleaned, baseUrl);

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

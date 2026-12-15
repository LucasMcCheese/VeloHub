function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const GAME_SAFETY_SCRIPT = `<script data-velohub-safety>
(() => {
  window.open = () => null;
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

function rewriteAssetCdnUrls(html: string, mirrorUrl?: string): string {
  // Always repair known-blocked jsDelivr gn-math repo links using verified mirror repos/CDNs
  let out = html.replace(
    /https:\/\/cdn\.jsdelivr\.net\/gh\/gn-math\/html(?:@[^/"'\s<>]+)?\//gi,
    'https://cdn.statically.io/gh/gn-math/html@main/'
  );

  if (!mirrorUrl) {
    return out;
  }

  let host = '';
  try {
    host = new URL(mirrorUrl).hostname.toLowerCase();
  } catch {
    return out;
  }

  if (host === 'cdn.statically.io') {
    out = out.replace(
      /https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)(?:@([^/"'\s<>]+))?\//gi,
      (_m, owner: string, repo: string, ref?: string) =>
        `https://cdn.statically.io/gh/${owner}/${repo}@${ref || 'main'}/`
    );
  } else if (host === 'rawcdn.githack.com') {
    out = out.replace(
      /https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)(?:@([^/"'\s<>]+))?\//gi,
      (_m, owner: string, repo: string, ref?: string) =>
        `https://rawcdn.githack.com/${owner}/${repo}/${ref || 'main'}/`
    );
  } else if (host === 'fastly.jsdelivr.net') {
    out = out.replace(
      /https:\/\/cdn\.jsdelivr\.net\/gh\/gn-math\/assets(?:@[^/"'\s<>]+)?\//gi,
      'https://fastly.jsdelivr.net/gh/freebuisness/assets@main/'
    );
    out = out.replace(
      /https:\/\/cdn\.jsdelivr\.net\/gh\//gi,
      'https://fastly.jsdelivr.net/gh/'
    );
  }

  return out;
}

/**
 * Prepares fetched remote game HTML for safe, working playback inside a sandboxed srcDoc:
 * 1. Strips <meta http-equiv="X-Frame-Options" ...> tags that block inline frames.
 * 2. Installs popup and beforeunload guards before game scripts execute.
 * 3. Rewrites hardcoded blocked jsDelivr links to match non-blocked CDN hosts when playing via Statically/GitHack/Fastly.
 * 4. Injects <base href="..."> inside <head> when baseUrl is provided and no <base> tag exists,
 *    ensuring relative JS, CSS, WASM, Unity, and image assets resolve against the upstream CDN.
 */
export function prepareGameSrcDoc(html: string, baseUrl?: string, mirrorUrl?: string): string {
  let cleaned = html.replace(
    /<meta\b[^>]*http-equiv\s*=\s*["']?X-Frame-Options["']?[^>]*>/gi,
    ''
  );

  cleaned = rewriteAssetCdnUrls(cleaned, mirrorUrl);

  if (/<head\b[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(
      /<head\b[^>]*>/i,
      (match) => `${match}\n${GAME_SAFETY_SCRIPT}`
    );
  } else if (/<html\b[^>]*>/i.test(cleaned)) {
    cleaned = cleaned.replace(
      /<html\b[^>]*>/i,
      (match) => `${match}\n<head>${GAME_SAFETY_SCRIPT}</head>`
    );
  } else {
    cleaned = `<head>${GAME_SAFETY_SCRIPT}</head>\n${cleaned}`;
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

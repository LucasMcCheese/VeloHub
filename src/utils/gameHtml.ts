function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Prepares fetched remote game HTML for safe, working playback inside <iframe srcDoc>:
 * 1. Strips <meta http-equiv="X-Frame-Options" ...> tags that block inline frames.
 * 2. Injects <base href="..."> inside <head> when baseUrl is provided and no <base> tag exists,
 *    ensuring relative JS, CSS, WASM, Unity, and image assets resolve against the upstream CDN.
 */
export function prepareGameSrcDoc(html: string, baseUrl?: string): string {
  let cleaned = html.replace(
    /<meta\b[^>]*http-equiv\s*=\s*["']?X-Frame-Options["']?[^>]*>/gi,
    ''
  );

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

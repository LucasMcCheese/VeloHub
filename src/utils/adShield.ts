export const BLOCKED_AD_HOST_RE =
  /(?:^|[./@])(?:googlesyndication\.com|doubleclick\.net|adservice\.google\.com|googletagmanager\.com|google-analytics\.com|imasdk\.googleapis\.com|bellnewyork\.org|rev\.iq|r9x\.in|serviceclic\.com|quizvana\.com|atpnd\.com|pushalert\.co|adsterra\.com|effectivegatecpm\.com|highperformanceformat\.com|monetag\.com|alwingulla\.com|acscdn\.com|propellerads\.com|popads\.net|popcash\.net|hilltopads\.net|adcash\.com|exoclick\.com|juicyads\.com|trafficjunky\.net|adinplay\.com|wgplayer\.com|lngtd\.com|arc\.io|cpmstar\.com|data\.3kh0\.net|connect\.facebook\.net|analytics\.tiktok\.com|gc\.zgo\.at|cloudflareinsights\.com|adnxs\.com|criteo\.com|pubmatic\.com|rubiconproject\.com|openx\.net|casalemedia\.com|taboola\.com|outbrain\.com|mgid\.com|revcontent\.com|clickadu\.com|tsyndicate\.com|realsrv\.com|magsrv\.com|bidgear\.com|onclkds\.com|onclickalgo\.com|gamemonetize\.com|gamedistribution\.com|crazygames\.com\/gameframe)(?:[/?#:&]|$)/i;

export const BLOCKED_AD_PATH_RE =
  /(?:^|\/)(?:adsbygoogle|show_ads_impl|showads\.js|gpt\.js|fbevents\.js|ailogic_gn-math|hb\.loader\.js|mobileRedirect\.js|js\/main\.js|js\/all\.js|storage\/js\/cloak\.js|popunder)(?:[?#&]|$)/i;

export function isAdOrTrackerUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return BLOCKED_AD_HOST_RE.test(trimmed) || BLOCKED_AD_PATH_RE.test(trimmed);
}

let hostShieldInstalled = false;

function isAllowedHostScriptSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return true;
  if (isAdOrTrackerUrl(trimmed)) return false;
  if (/^(?:\/(?!\/)|\.\/|\.\.\/|blob:)/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed, window.location.href);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}

function isBlockedHostIframeSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  return isAdOrTrackerUrl(trimmed);
}

function shouldBlockHostNode(node: Node | null | undefined): boolean {
  if (!node || node.nodeType !== 1) return false;
  const el = node as Element;
  const tag = el.tagName;

  if (tag === 'SCRIPT') {
    if (el.hasAttribute('data-r') || el.hasAttribute('data-cfasync')) return true;
    const src = el.getAttribute('src') || '';
    if (src && !isAllowedHostScriptSrc(src)) return true;
    const text = el.textContent || '';
    if (
      /__gnGameAd|xa0f20fba|bellnewyork\.org|r2\.rev\.iq|ailogic_gn-math|adsbygoogle|popunder/i.test(
        text
      )
    ) {
      return true;
    }
  }

  if (tag === 'IFRAME') {
    const src = el.getAttribute('src') || '';
    if (src && isBlockedHostIframeSrc(src)) return true;
  }

  if (tag === 'INS' && el.classList.contains('adsbygoogle')) {
    return true;
  }

  return false;
}

/**
 * Protects VeloHub's own top window from same-origin sandboxed game frames
 * attempting to walk `window.parent` / `window.top` and inject scam ad scripts
 * or overlays directly onto the host document.
 */
export function installHostAdShield(): void {
  if (hostShieldInstalled || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  hostShieldInstalled = true;

  try {
    const origAppendChild = Node.prototype.appendChild;
    Node.prototype.appendChild = function <T extends Node>(child: T): T {
      if (shouldBlockHostNode(child)) return child;
      return origAppendChild.call(this, child) as T;
    };

    const origInsertBefore = Node.prototype.insertBefore;
    Node.prototype.insertBefore = function <T extends Node>(child: T, ref: Node | null): T {
      if (shouldBlockHostNode(child)) return child;
      return origInsertBefore.call(this, child, ref) as T;
    };

    const origReplaceChild = Node.prototype.replaceChild;
    Node.prototype.replaceChild = function <T extends Node>(node: Node, child: T): T {
      if (shouldBlockHostNode(node)) return child;
      return origReplaceChild.call(this, node, child) as T;
    };

    const origElemAppend = Element.prototype.append;
    Element.prototype.append = function (...nodes: (Node | string)[]): void {
      const safeNodes = nodes.filter((n) => typeof n === 'string' || !shouldBlockHostNode(n));
      if (safeNodes.length) origElemAppend.call(this, ...safeNodes);
    };

    const origElemPrepend = Element.prototype.prepend;
    Element.prototype.prepend = function (...nodes: (Node | string)[]): void {
      const safeNodes = nodes.filter((n) => typeof n === 'string' || !shouldBlockHostNode(n));
      if (safeNodes.length) origElemPrepend.call(this, ...safeNodes);
    };
  } catch {
    // Ignore prototype-lock issues in restricted environments
  }

  try {
    const scriptSrcDesc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, 'src');
    if (scriptSrcDesc?.set && scriptSrcDesc.configurable) {
      Object.defineProperty(HTMLScriptElement.prototype, 'src', {
        ...scriptSrcDesc,
        set(value: string) {
          if (!isAllowedHostScriptSrc(String(value ?? ''))) {
            return;
          }
          scriptSrcDesc.set!.call(this, value);
        },
      });
    }

    const origSetAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name: string, value: string): void {
      const lower = String(name).toLowerCase();
      if (this.tagName === 'SCRIPT' && lower === 'src' && !isAllowedHostScriptSrc(String(value ?? ''))) {
        return;
      }
      if (this.tagName === 'IFRAME' && lower === 'src' && isBlockedHostIframeSrc(String(value ?? ''))) {
        return;
      }
      origSetAttribute.call(this, name, value);
    };
  } catch {
    // Ignore descriptor lock errors
  }

  try {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const added of mutation.addedNodes) {
          if (shouldBlockHostNode(added)) {
            (added as Element).remove();
          }
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  } catch {
    // Ignore observer issues
  }
}

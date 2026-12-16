import fs from 'node:fs';
import path from 'node:path';

const ACRONYMS = new Map([
  ['1v1', '1v1'],
  ['2d', '2D'],
  ['3d', '3D'],
  ['fnaf', 'FNAF'],
  ['fps', 'FPS'],
  ['gba', 'GBA'],
  ['gta', 'GTA'],
  ['lol', 'LOL'],
  ['nba', 'NBA'],
  ['nes', 'NES'],
  ['nfl', 'NFL'],
  ['n64', 'N64'],
  ['ovo', 'OvO'],
  ['rpg', 'RPG'],
  ['snes', 'SNES'],
  ['ultrakill', 'ULTRAKILL'],
  ['usa', 'USA'],
  ['vs', 'vs'],
  ['ww2', 'WW2'],
]);

function titleCase(str) {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => {
      const lower = word.toLowerCase();
      if (ACRONYMS.has(lower)) return ACRONYMS.get(lower);
      return lower.replace(/\b\w/g, (c) => c.toUpperCase());
    })
    .join(' ');
}

function slugToTitle(slug) {
  const spaced = slug
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([a-zA-Z])(\d+)/g, (m, a, d, offset, full) => {
      // Preserve patterns like 1v1, 2v2, FNAF2, CS1.6
      const prevChar = offset > 0 ? full[offset - 1] : '';
      if (/\d/.test(prevChar) && a.toLowerCase() === 'v') return a + d;
      return `${a} ${d}`;
    })
    .replace(/(\d+)([a-zA-Z])/g, (m, d, a) => {
      const low = a.toLowerCase();
      if (low === 'd' || low === 'v' || low === 'st' || low === 'nd' || low === 'rd' || low === 'th') {
        return d + a;
      }
      return `${d} ${a}`;
    });
  return titleCase(spaced);
}

function normalizeTitleKey(title) {
  return title.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const PRIORITY_TITLES = new Set([
  'slope',
  '1v1lol',
  'retrobowl',
  'ovo',
  'subwaysurfers',
  'bowmasters',
  'stickmanhook',
  'blockblast',
  'jetpackjoyride',
  'fridaynightfunkin',
  'templerun2',
  'minecraft1122',
  'eaglercraft',
  'drifthunters',
  'drivemad',
  'run3',
  'cookieclicker',
  'bitlife',
  'smashkarts',
  'basketrandom',
  'gladihoppers',
  'supermario64',
  'supermarioworld',
  'papaspizzaria',
]);

function inferGenre(title, rawTags = '') {
  const text = `${title} ${rawTags}`.toLowerCase();
  if (/(slope|drive|drift|moto|race|racing|car|rally|truck|kart|parking|bike|highway|traffic|rider)/.test(text)) {
    return 'Racing';
  }
  if (/(soccer|football|basket|baseball|golf|tennis|hockey|boxing|bowl|sport|fifa|nba|nfl|wrestl|volleyball)/.test(text)) {
    return 'Sports';
  }
  if (/(1v1|shooter|gun|sniper|fps|combat|war|battle|strike|halo|doom|quake|tank|bullet|pistol|rifle|ultrakill|half life|krunker|shell shock)/.test(text)) {
    return 'Shooter';
  }
  if (/(fnaf|freddy|horror|granny|scary|backrooms|slender|baldi|parenting|creepy|nightmare|terror|buckshot|bendy|neighbor)/.test(text)) {
    return 'Horror';
  }
  if (/(mario|sonic|ovo|run|parkour|platform|jump|stickman|temple|subway|flappy|doodle|dash|geometry|vex|fireboy|pizza tower|celeste)/.test(text)) {
    return 'Platformer';
  }
  if (/(tower|defense|bloons|btd|strategy|tycoon|idle|clicker|cookie|civilization|kingdom|age of war|empire|manager|mart|papas|papa's)/.test(text)) {
    return 'Strategy';
  }
  if (/(2048|sudoku|chess|checkers|tetris|puzzle|word|sort|merge|minesweeper|block blast|mahjong|solitaire|uno|connect|bloxorz|cut the rope|portal|water sort)/.test(text)) {
    return 'Puzzle';
  }
  if (/(pokemon|zelda|castlevania|gba|nes|snes|n64|arcade|pacman|galaga|retro|mega man|metroid|kirby|smash|street fighter)/.test(text)) {
    return 'Retro';
  }
  return 'Action';
}

function getHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

const HOST_PRIORITY = {
  '3kh0-lite.pages.dev': 1,
  'he1l.netlify.app': 2,
  'cdn.statically.io': 3,
  'rawcdn.githack.com': 4,
  'fastly.jsdelivr.net': 5,
  'gcore.jsdelivr.net': 6,
  'cdn.jsdelivr.net': 7,
  'iza165.github.io': 8,
  'gms.parcoil.com': 9,
  'raw.githubusercontent.com': 15,
};

function sortAndDiversifyMirrors(mirrors) {
  // Deduplicate exact URLs first
  const seenUrls = new Set();
  const deduped = [];
  for (const m of mirrors) {
    if (!m?.url || seenUrls.has(m.url)) continue;
    seenUrls.add(m.url);
    deduped.push(m);
  }

  // Separate non-raw CDNs/Pages from raw.githubusercontent.com so raw never jumps ahead of CDNs
  const nonRaw = deduped.filter((m) => (HOST_PRIORITY[getHostname(m.url)] ?? 10) < 15);
  const rawOnly = deduped.filter((m) => (HOST_PRIORITY[getHostname(m.url)] ?? 10) >= 15);

  const sortGroup = (group) =>
    group.sort((a, b) => {
      const ha = HOST_PRIORITY[getHostname(a.url)] ?? 10;
      const hb = HOST_PRIORITY[getHostname(b.url)] ?? 10;
      if (ha !== hb) return ha - hb;
      return a.label.localeCompare(b.label);
    });

  sortGroup(nonRaw);
  sortGroup(rawOnly);

  // Interleave nonRaw by unique hostname AND unique archive prefix so top slots maximize both domain and repo diversity
  const prioritized = [];
  const rest = [];
  const usedHosts = new Set();
  for (const m of nonRaw) {
    const h = getHostname(m.url);
    if (!usedHosts.has(h)) {
      usedHosts.add(h);
      prioritized.push(m);
    } else {
      rest.push(m);
    }
  }

  return [...prioritized, ...rest, ...rawOnly].slice(0, 12);
}

async function fetchJson(url, fallback = null) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'VeloHubCatalogSync' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

async function fetchText(url, fallback = '') {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'VeloHubCatalogSync' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return fallback;
    return await res.text();
  } catch {
    return fallback;
  }
}

function ghFileCdnMirrors(owner, repo, branch, filePath, archiveName, isDirIndex = false) {
  const cleanPath = filePath.replace(/^\/+/, '');
  const dirPart = cleanPath.includes('/') ? cleanPath.replace(/\/[^/]+$/, '/') : '';
  const mirrors = [
    {
      label: `${archiveName} (Statically CDN)`,
      mode: 'srcdoc-html',
      url: `https://cdn.statically.io/gh/${owner}/${repo}@${branch}/${cleanPath}`,
      ...(isDirIndex ? { baseUrl: `https://cdn.statically.io/gh/${owner}/${repo}@${branch}/${dirPart}` } : {}),
    },
    {
      label: `${archiveName} (GitHack CDN)`,
      mode: 'srcdoc-html',
      url: `https://rawcdn.githack.com/${owner}/${repo}/${branch}/${cleanPath}`,
      ...(isDirIndex ? { baseUrl: `https://rawcdn.githack.com/${owner}/${repo}/${branch}/${dirPart}` } : {}),
    },
    {
      label: `${archiveName} (Fastly CDN)`,
      mode: 'srcdoc-html',
      url: `https://fastly.jsdelivr.net/gh/${owner}/${repo}@${branch}/${cleanPath}`,
      ...(isDirIndex ? { baseUrl: `https://fastly.jsdelivr.net/gh/${owner}/${repo}@${branch}/${dirPart}` } : {}),
    },
    {
      label: `${archiveName} (jsDelivr CDN)`,
      mode: 'srcdoc-html',
      url: `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${cleanPath}`,
      ...(isDirIndex ? { baseUrl: `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${dirPart}` } : {}),
    },
  ];
  return mirrors;
}

async function main() {
  const [
    gnRes,
    trRes,
    selRes,
    natRes,
    serRes,
    khRes,
    mtRes,
    freebuisnessTree,
    galacticTree,
    hellTree,
    gfilesTree,
    monkeyTree,
    izaTree,
  ] = await Promise.all([
    fetchJson('https://raw.githubusercontent.com/gn-math/assets/main/zones.json', []),
    fetchJson('https://cdn.jsdelivr.net/gh/skidding-code/truffled-lib@main/zones.json', []),
    fetchJson('https://cdn.jsdelivr.net/gh/selenite-cc/selenite-old@main/games.json', []),
    fetchJson('https://cdn.jsdelivr.net/gh/parcoillegacy/nativelite@main/config/games.json', []),
    fetchText('https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/index.html', ''),
    fetchJson('https://cdn.jsdelivr.net/gh/3kh0/3kh0-lite@main/config/games.json', []),
    fetchJson('https://api.github.com/repos/mtreasur0133-tech/gnmath-html-games/contents/games', []),
    fetchJson('https://api.github.com/repos/freebuisness/html/git/trees/main', { tree: [] }),
    fetchJson('https://api.github.com/repos/GalacticNetwork/3kh0-assets/git/trees/main?recursive=1', { tree: [] }),
    fetchJson('https://api.github.com/repos/D3ch/hell/git/trees/main?recursive=1', { tree: [] }),
    fetchJson('https://api.github.com/repos/HTML5GameArchive/gfiles/git/trees/master?recursive=1', { tree: [] }),
    fetchJson('https://api.github.com/repos/MonkeyGG2/monkeygg2.github.io/git/trees/main?recursive=1', { tree: [] }),
    fetchJson('https://api.github.com/repos/IZA165/IbrahimGames/git/trees/main?recursive=1', { tree: [] }),
  ]);

  const freebuisnessFiles = new Set((freebuisnessTree?.tree || []).map((t) => t.path));
  const izaDirs = new Set(
    (izaTree?.tree || [])
      .filter((t) => t.path.startsWith('games/') && t.path.endsWith('/index.html'))
      .map((t) => t.path.slice('games/'.length, -'/index.html'.length))
  );

  const map = new Map();

  const BLOCKED_EXTERNAL_HOSTS = new Set([
    'bonk.io',
    'chess.com',
    'www.chess.com',
    'fister.fun',
    'geoguessr.com',
    'www.geoguessr.com',
  ]);

  const upsert = (rawTitle, entry) => {
    const cleanTitle = rawTitle.trim().replace(/\s+/g, ' ');
    if (
      !cleanTitle ||
      cleanTitle.startsWith('[!]') ||
      /chat bot|soundboard|suggest games|emulatorjs|flasharchive/i.test(cleanTitle)
    ) {
      return;
    }
    const key = normalizeTitleKey(cleanTitle);
    if (!key || key === 'buckshotroulette') return;

    const rawMirrors = Array.isArray(entry.mirrors) ? entry.mirrors : [entry.mirror];
    const incomingMirrors = rawMirrors.filter((m) => {
      if (!m?.url) return false;
      const host = getHostname(m.url).toLowerCase();
      if (BLOCKED_EXTERNAL_HOSTS.has(host)) return false;
      if (m.url.includes('/slap-the-monkey/')) return false;
      return true;
    });
    if (incomingMirrors.length === 0) return;

    const isPriority = PRIORITY_TITLES.has(key);
    const boost = isPriority ? 5000 : 0;

    const existing = map.get(key);
    if (existing) {
      for (const m of incomingMirrors) {
        if (!existing.mirrors.some((em) => em.url === m.url)) {
          existing.mirrors.push(m);
        }
      }
      if (!existing.coverUrl && entry.coverUrl) {
        existing.coverUrl = entry.coverUrl;
      }
      // Replace slug-derived title only when an explicit non-slug title arrives
      if (existing._fromSlug && !entry.fromSlug) {
        existing.title = cleanTitle;
        existing._fromSlug = false;
      }
      if (entry.featured || isPriority) existing.featured = true;
      existing.popularity = Math.max(existing.popularity, entry.popularity + boost);
      return;
    }

    map.set(key, {
      id: `gm-${key.slice(0, 26)}-${map.size + 1}`,
      title: cleanTitle,
      genre: entry.genre,
      coverUrl: entry.coverUrl,
      featured: Boolean(entry.featured) || isPriority,
      popularity: entry.popularity + boost,
      author: entry.author || '',
      mirrors: [...incomingMirrors],
      _fromSlug: Boolean(entry.fromSlug),
    });
  };

  // 1. GN-Math (+ freebuisness backup CDNs + Statically + GitHack)
  for (let i = 0; i < gnRes.length; i++) {
    const g = gnRes[i];
    if (g.id < 0 || !g.name || !g.url || g.url.includes('discord.gg')) continue;
    const coverUrl = String(g.cover || '').replace(
      '{COVER_URL}',
      'https://cdn.statically.io/gh/gn-math/covers@main'
    );
    const isDirect = g.url.startsWith('http');
    const mirrors = [];
    if (isDirect) {
      mirrors.push({
        label: 'GN-Math Direct',
        mode: 'iframe-src',
        url: g.url,
      });
    } else {
      const file = g.url.replace('{HTML_URL}/', '').replace(/^\/+/, '');
      mirrors.push(
        {
          label: 'GN-Math (Statically CDN)',
          mode: 'srcdoc-html',
          url: `https://cdn.statically.io/gh/gn-math/html@main/${file}`,
        },
        {
          label: 'GN-Math (GitHack CDN)',
          mode: 'srcdoc-html',
          url: `https://rawcdn.githack.com/gn-math/html/main/${file}`,
        }
      );
      if (freebuisnessFiles.has(file)) {
        mirrors.push(
          {
            label: 'GN-Math Mirror (Fastly CDN)',
            mode: 'srcdoc-html',
            url: `https://fastly.jsdelivr.net/gh/freebuisness/html@main/${file}`,
          },
          {
            label: 'GN-Math Mirror (jsDelivr CDN)',
            mode: 'srcdoc-html',
            url: `https://cdn.jsdelivr.net/gh/freebuisness/html@main/${file}`,
          }
        );
      }
      mirrors.push({
        label: 'GN-Math (GitHub Raw)',
        mode: 'srcdoc-html',
        url: `https://raw.githubusercontent.com/gn-math/html/main/${file}`,
      });
    }

    upsert(g.name, {
      genre: inferGenre(g.name, Array.isArray(g.special) ? g.special.join(' ') : ''),
      coverUrl,
      featured: Boolean(g.featured) || i < 20,
      popularity: (g.featured ? 9500 : 9000) - i,
      author: g.author || 'GN-Math Archive',
      mirrors,
    });
  }

  // 2. Seraph (+ Statically, GitHack, Fastly, jsDelivr, IZA165 GitHub Pages)
  const serMatches = [
    ...serRes.matchAll(
      /href="([^"]+\/index\.html)"[\s\S]{0,200}?background-image:\s*url\(['"]?([^'")]+)['"]?\)[\s\S]{0,120}?data-genre="([^"]*)"[\s\S]{0,80}?<h2>([^<]+)<\/h2>/gi
    ),
  ];
  for (let i = 0; i < serMatches.length; i++) {
    const [, href, thumb, rawGenre, rawName] = serMatches[i];
    const title = titleCase(rawName);
    const dir = href.replace(/\/index\.html$/i, '').replace(/^\/+/, '');
    const cleanThumb = thumb.replace(/^\.\.\//, '');
    const coverUrl = `https://cdn.statically.io/gh/a456pur/seraph@main/${cleanThumb}`;
    const mirrors = ghFileCdnMirrors('a456pur', 'seraph', 'main', `games/${dir}/index.html`, 'Seraph', true);
    if (izaDirs.has(dir)) {
      mirrors.push({
        label: 'Seraph (GitHub Pages)',
        mode: 'iframe-src',
        url: `https://iza165.github.io/IbrahimGames/games/${dir}/index.html`,
      });
    }
    upsert(title, {
      genre: inferGenre(title, rawGenre),
      coverUrl,
      featured: i < 16,
      popularity: 8800 - i,
      author: 'Seraph Archive',
      mirrors,
    });
  }

  // 3. Selenite-Old (+ Statically, GitHack, Fastly, jsDelivr)
  for (let i = 0; i < selRes.length; i++) {
    const g = selRes[i];
    if (!g.name || !g.directory) continue;
    const dir = g.directory.replace(/^\/+|\/+$/g, '');
    const coverUrl = g.image
      ? `https://cdn.statically.io/gh/selenite-cc/selenite-old@main/${dir}/${g.image}`
      : '';
    upsert(g.name, {
      genre: inferGenre(g.name),
      coverUrl,
      featured: g.recommended === '1',
      popularity: 8650 - i,
      author: 'Selenite Archive',
      mirrors: ghFileCdnMirrors('selenite-cc', 'selenite-old', 'main', `${dir}/index.html`, 'Selenite', true),
    });
  }

  // 4. Truffled (+ GitHack, Fastly, jsDelivr, GitHub Raw)
  for (let i = 0; i < trRes.length; i++) {
    const g = trRes[i];
    if (g.id < 0 || !g.name || !g.url) continue;
    const isDirect = g.url.startsWith('http');
    const mirrors = [];
    if (isDirect) {
      mirrors.push({
        label: 'Truffled Direct',
        mode: 'iframe-src',
        url: g.url,
      });
    } else {
      const file = g.url.replace('{HTML_URL}/', '').replace(/^\/+/, '');
      mirrors.push(
        {
          label: 'Truffled (GitHack CDN)',
          mode: 'srcdoc-html',
          url: `https://rawcdn.githack.com/skidding-code/truffled-lib/main/html/${file}`,
        },
        {
          label: 'Truffled (Fastly CDN)',
          mode: 'srcdoc-html',
          url: `https://fastly.jsdelivr.net/gh/skidding-code/truffled-lib@main/html/${file}`,
        },
        {
          label: 'Truffled (jsDelivr CDN)',
          mode: 'srcdoc-html',
          url: `https://cdn.jsdelivr.net/gh/skidding-code/truffled-lib@main/html/${file}`,
        },
        {
          label: 'Truffled (GitHub Raw)',
          mode: 'srcdoc-html',
          url: `https://raw.githubusercontent.com/skidding-code/truffled-lib/main/html/${file}`,
        }
      );
    }
    upsert(g.name, {
      genre: inferGenre(g.name, Array.isArray(g.special) ? g.special.join(' ') : ''),
      coverUrl: g.cover || '',
      featured: false,
      popularity: 8400 - i,
      author: 'Truffled Archive',
      mirrors,
    });
  }

  // 5. 3kh0-lite (+ Cloudflare Pages 3kh0-lite.pages.dev + Statically + GitHack + jsDelivr)
  for (let i = 0; i < khRes.length; i++) {
    const g = khRes[i];
    if (!g.title || !g.link) continue;
    const cleanLink = g.link.replace(/^\/+/, '');
    const coverUrl = g.imgSrc
      ? `https://cdn.statically.io/gh/3kh0/3kh0-lite@main/${g.imgSrc.replace(/^\/+/, '')}`
      : '';
    const mirrors = [
      {
        label: '3kh0 (Cloudflare Pages)',
        mode: 'iframe-src',
        url: `https://3kh0-lite.pages.dev/${cleanLink}`,
      },
      ...ghFileCdnMirrors('3kh0', '3kh0-lite', 'main', cleanLink, '3kh0', true),
    ];
    upsert(g.title, {
      genre: inferGenre(g.title),
      coverUrl,
      featured: false,
      popularity: 8300 - i,
      author: '3kh0 Archive',
      mirrors,
    });
  }

  // 6. NativeLite / Parcoil
  for (let i = 0; i < natRes.length; i++) {
    const g = natRes[i];
    if (!g.name || !g.url) continue;
    const slug = g.url.replace(/^\/+|\/+$/g, '');
    const coverUrl = g.image ? `https://gms.parcoil.com/${slug}/${g.image}` : '';
    upsert(titleCase(g.name), {
      genre: inferGenre(g.name),
      coverUrl,
      featured: i < 12,
      popularity: 8700 - i,
      author: 'Parcoil Mirror',
      mirror: {
        label: 'Parcoil Direct',
        mode: 'iframe-src',
        url: `https://gms.parcoil.com/${slug}/`,
      },
    });
  }

  // 7. GalacticNetwork 3kh0-Assets (411+ verified root folders)
  const galacticSlugs = (galacticTree?.tree || [])
    .filter((t) => /^[^/]+\/index\.html$/.test(t.path))
    .map((t) => t.path.slice(0, -'/index.html'.length));
  for (let i = 0; i < galacticSlugs.length; i++) {
    const slug = galacticSlugs[i];
    const title = slugToTitle(slug);
    upsert(title, {
      fromSlug: true,
      genre: inferGenre(title),
      coverUrl: '',
      featured: false,
      popularity: 8200 - i,
      author: '3kh0 Assets CDN',
      mirrors: ghFileCdnMirrors('GalacticNetwork', '3kh0-assets', 'main', `${slug}/index.html`, '3kh0 Assets', true),
    });
  }

  // 8. Hell Archive (D3ch/hell + he1l.netlify.app)
  const hellSlugs = (hellTree?.tree || [])
    .filter((t) => /^Games\/[^/]+\/index\.html$/.test(t.path))
    .map((t) => t.path.slice('Games/'.length, -'/index.html'.length));
  for (let i = 0; i < hellSlugs.length; i++) {
    const slug = hellSlugs[i];
    const title = slugToTitle(slug);
    const mirrors = [
      {
        label: 'Hell Archive (Netlify)',
        mode: 'iframe-src',
        url: `https://he1l.netlify.app/Games/${encodeURIComponent(slug)}/index.html`,
      },
      ...ghFileCdnMirrors('D3ch', 'hell', 'main', `Games/${slug}/index.html`, 'Hell Archive', true),
    ];
    upsert(title, {
      fromSlug: true,
      genre: inferGenre(title),
      coverUrl: '',
      featured: false,
      popularity: 8150 - i,
      author: 'Hell Archive',
      mirrors,
    });
  }

  // 9. HTML5GameArchive GFiles (150 verified games)
  const gfileSlugs = (gfilesTree?.tree || [])
    .filter((t) => /^games\/[^/]+\/index\.html$/.test(t.path))
    .map((t) => t.path.slice('games/'.length, -'/index.html'.length));
  for (let i = 0; i < gfileSlugs.length; i++) {
    const slug = gfileSlugs[i];
    const title = slugToTitle(slug);
    upsert(title, {
      fromSlug: true,
      genre: inferGenre(title),
      coverUrl: '',
      featured: false,
      popularity: 8050 - i,
      author: 'GFiles Archive',
      mirrors: ghFileCdnMirrors('HTML5GameArchive', 'gfiles', 'master', `games/${slug}/index.html`, 'GFiles', true),
    });
  }

  // 10. MonkeyGG2 (138 verified games)
  const monkeySlugs = (monkeyTree?.tree || [])
    .filter((t) => /^games\/[^/]+\/index\.html$/.test(t.path))
    .map((t) => t.path.slice('games/'.length, -'/index.html'.length));
  for (let i = 0; i < monkeySlugs.length; i++) {
    const slug = monkeySlugs[i];
    const title = slugToTitle(slug);
    upsert(title, {
      fromSlug: true,
      genre: inferGenre(title),
      coverUrl: '',
      featured: false,
      popularity: 8000 - i,
      author: 'MonkeyGG2 Archive',
      mirrors: ghFileCdnMirrors('MonkeyGG2', 'monkeygg2.github.io', 'main', `games/${slug}/index.html`, 'MonkeyGG2', true),
    });
  }

  // 11. GNMath HTML Mirror Extras (mtreasur0133-tech/gnmath-html-games)
  if (Array.isArray(mtRes)) {
    for (let i = 0; i < mtRes.length; i++) {
      const f = mtRes[i];
      if (!f.name || !f.name.endsWith('.html')) continue;
      const title = f.name.replace(/\.html$/i, '');
      upsert(title, {
        genre: inferGenre(title),
        coverUrl: '',
        featured: false,
        popularity: 7900 - i,
        author: 'HTML Archive',
        mirrors: ghFileCdnMirrors(
          'mtreasur0133-tech',
          'gnmath-html-games',
          'main',
          `games/${encodeURIComponent(f.name)}`,
          'HTML Archive',
          false
        ),
      });
    }
  }

  const list = [...map.values()]
    .map(({ _fromSlug, ...item }) => ({
      ...item,
      mirrors: sortAndDiversifyMirrors(item.mirrors),
    }))
    .sort((a, b) => b.popularity - a.popularity);

  const singleMirrorCount = list.filter((g) => g.mirrors.length === 1).length;
  const multiHostCount = list.filter((g) => new Set(g.mirrors.map((m) => getHostname(m.url))).size >= 2).length;
  const avgMirrors = (list.reduce((sum, g) => sum + g.mirrors.length, 0) / list.length).toFixed(2);

  const outPath = path.resolve('src/data/onlineGames.json');
  fs.writeFileSync(outPath, JSON.stringify(list));
  console.log(
    `Wrote ${list.length} unique games | avg ${avgMirrors} mirrors/game | ${multiHostCount}/${list.length} have >=2 distinct domains | ${singleMirrorCount} single-mirror games`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import fs from 'node:fs';
import path from 'node:path';

function titleCase(str) {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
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

async function main() {
  const [gnRes, trRes, selRes, natRes, serRes, khRes, mtRes] = await Promise.all([
    fetch('https://raw.githubusercontent.com/gn-math/assets/main/zones.json').then((r) => r.json()),
    fetch('https://raw.githubusercontent.com/skidding-code/truffled-lib/main/zones.json').then((r) => r.json()),
    fetch('https://cdn.jsdelivr.net/gh/selenite-cc/selenite-old@main/games.json').then((r) => r.json()),
    fetch('https://raw.githubusercontent.com/parcoillegacy/nativelite/main/config/games.json').then((r) => r.json()),
    fetch('https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/index.html').then((r) => r.text()),
    fetch('https://raw.githubusercontent.com/3kh0/3kh0-lite/main/config/games.json').then((r) => r.json()),
    fetch('https://api.github.com/repos/mtreasur0133-tech/gnmath-html-games/contents/games', {
      headers: { 'User-Agent': 'VertexCatalogSync' },
    })
      .then((r) => r.json())
      .catch(() => []),
  ]);

  const map = new Map();

  const upsert = (rawTitle, entry) => {
    const cleanTitle = rawTitle.trim().replace(/\s+/g, ' ');
    if (
      !cleanTitle ||
      cleanTitle.startsWith('[!]') ||
      /chat bot|soundboard|suggest games/i.test(cleanTitle)
    ) {
      return;
    }
    const key = normalizeTitleKey(cleanTitle);
    if (!key) return;

    const isPriority = PRIORITY_TITLES.has(key);
    const boost = isPriority ? 5000 : 0;

    const existing = map.get(key);
    if (existing) {
      if (!existing.mirrors.some((m) => m.url === entry.mirror.url)) {
        existing.mirrors.push(entry.mirror);
      }
      if (!existing.coverUrl && entry.coverUrl) {
        existing.coverUrl = entry.coverUrl;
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
      mirrors: [entry.mirror],
    });
  };

  // 1. GN-Math
  for (let i = 0; i < gnRes.length; i++) {
    const g = gnRes[i];
    if (g.id < 0 || !g.name || !g.url || g.url.includes('discord.gg')) continue;
    const coverUrl = String(g.cover || '').replace(
      '{COVER_URL}',
      'https://raw.githubusercontent.com/gn-math/covers/main'
    );
    const isDirect = g.url.startsWith('http');
    const url = g.url.replace('{HTML_URL}', 'https://raw.githubusercontent.com/gn-math/html/main');
    upsert(g.name, {
      genre: inferGenre(g.name, Array.isArray(g.special) ? g.special.join(' ') : ''),
      coverUrl,
      featured: Boolean(g.featured) || i < 20,
      popularity: (g.featured ? 9500 : 9000) - i,
      author: g.author || 'GN-Math Archive',
      mirror: {
        label: 'GN-Math',
        mode: isDirect ? 'iframe-src' : 'srcdoc-html',
        url,
      },
    });
  }

  // 2. Seraph
  const serMatches = [
    ...serRes.matchAll(
      /href="([^"]+\/index\.html)"[\s\S]{0,200}?background-image:\s*url\(['"]?([^'")]+)['"]?\)[\s\S]{0,120}?data-genre="([^"]*)"[\s\S]{0,80}?<h2>([^<]+)<\/h2>/gi
    ),
  ];
  for (let i = 0; i < serMatches.length; i++) {
    const [, href, thumb, rawGenre, rawName] = serMatches[i];
    const title = titleCase(rawName);
    const dir = href.replace(/\/index\.html$/i, '');
    const cleanThumb = thumb.replace(/^\.\.\//, '');
    const coverUrl = `https://cdn.jsdelivr.net/gh/a456pur/seraph@main/${cleanThumb}`;
    const baseUrl = `https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/${dir}/`;
    upsert(title, {
      genre: inferGenre(title, rawGenre),
      coverUrl,
      featured: i < 16,
      popularity: 8800 - i,
      author: 'Seraph Archive',
      mirror: {
        label: 'Seraph CDN',
        mode: 'srcdoc-html',
        url: `${baseUrl}index.html`,
        baseUrl,
      },
    });
  }

  // 3. Truffled
  for (let i = 0; i < trRes.length; i++) {
    const g = trRes[i];
    if (g.id < 0 || !g.name || !g.url) continue;
    const url = g.url.replace(
      '{HTML_URL}',
      'https://raw.githubusercontent.com/skidding-code/truffled-lib/main/html'
    );
    upsert(g.name, {
      genre: inferGenre(g.name, Array.isArray(g.special) ? g.special.join(' ') : ''),
      coverUrl: g.cover || '',
      featured: false,
      popularity: 8400 - i,
      author: 'Truffled Archive',
      mirror: {
        label: 'Truffled',
        mode:
          url.startsWith('http') && !url.includes('raw.githubusercontent.com')
            ? 'iframe-src'
            : 'srcdoc-html',
        url,
      },
    });
  }

  // 4. NativeLite / Parcoil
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

  // 5. Selenite-Old
  for (let i = 0; i < selRes.length; i++) {
    const g = selRes[i];
    if (!g.name || !g.directory) continue;
    const dir = g.directory.replace(/^\/+|\/+$/g, '');
    const baseUrl = `https://cdn.jsdelivr.net/gh/selenite-cc/selenite-old@main/${dir}/`;
    const coverUrl = g.image ? `${baseUrl}${g.image}` : '';
    upsert(g.name, {
      genre: inferGenre(g.name),
      coverUrl,
      featured: g.recommended === '1',
      popularity: 8500 - i,
      author: 'Selenite Archive',
      mirror: {
        label: 'Selenite CDN',
        mode: 'srcdoc-html',
        url: `${baseUrl}index.html`,
        baseUrl,
      },
    });
  }

  // 6. 3kh0-lite
  for (let i = 0; i < khRes.length; i++) {
    const g = khRes[i];
    if (!g.title || !g.link) continue;
    const cleanLink = g.link.replace(/^\/+/, '');
    const dir = cleanLink.replace(/\/[^/]+$/, '');
    const baseUrl = `https://raw.githubusercontent.com/3kh0/3kh0-lite/main/${dir}/`;
    const coverUrl = g.imgSrc
      ? `https://raw.githubusercontent.com/3kh0/3kh0-lite/main/${g.imgSrc.replace(/^\/+/, '')}`
      : '';
    upsert(g.title, {
      genre: inferGenre(g.title),
      coverUrl,
      featured: false,
      popularity: 8100 - i,
      author: '3kh0 Archive',
      mirror: {
        label: '3kh0 Mirror',
        mode: 'srcdoc-html',
        url: `https://raw.githubusercontent.com/3kh0/3kh0-lite/main/${cleanLink}`,
        baseUrl,
      },
    });
  }

  // 7. GNMath HTML Mirror Extras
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
        mirror: {
          label: 'GitHub HTML',
          mode: 'srcdoc-html',
          url: `https://raw.githubusercontent.com/mtreasur0133-tech/gnmath-html-games/main/games/${encodeURIComponent(f.name)}`,
        },
      });
    }
  }

  const MIRROR_PRIORITY = {
    'Seraph CDN': 1,
    'Selenite CDN': 2,
    'Truffled': 3,
    'GN-Math': 4,
    'Parcoil Direct': 5,
    '3kh0 Mirror': 6,
    'GitHub HTML': 7,
  };

  const list = [...map.values()]
    .map((item) => ({
      ...item,
      mirrors: [...item.mirrors].sort(
        (a, b) => (MIRROR_PRIORITY[a.label] ?? 99) - (MIRROR_PRIORITY[b.label] ?? 99)
      ),
    }))
    .sort((a, b) => b.popularity - a.popularity);

  const outPath = path.resolve('src/data/onlineGames.json');
  fs.writeFileSync(outPath, JSON.stringify(list));
  console.log(`Wrote ${list.length} unique real online games to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

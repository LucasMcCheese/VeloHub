import fs from 'node:fs';
import path from 'node:path';

const NSFW_BLOCK_RE =
  /\b(sex|sexual|erotic|nude|nudity|nudist|porn|xxx|burlesque|strip|playboy|lust|orgy|fetish|lingerie|ecstasy|madness.*1938)\b/i;

const CURATED_ARCHIVE_FILMS = [
  { id: 'Sintel', title: 'Sintel', year: 2010, genre: 'Animation', director: 'Blender Studio' },
  { id: 'Tears-of-Steel', title: 'Tears of Steel', year: 2012, genre: 'Sci-Fi & Horror', director: 'Blender Studio' },
  { id: 'BigBuckBunny_124', title: 'Big Buck Bunny', year: 2008, genre: 'Animation', director: 'Blender Studio' },
  { id: 'ElephantsDream', title: 'Elephants Dream', year: 2006, genre: 'Sci-Fi & Horror', director: 'Blender Studio' },
  { id: 'night_of_the_living_dead', title: 'Night of the Living Dead', year: 1968, genre: 'Sci-Fi & Horror', director: 'George A. Romero' },
  { id: 'Plan_9_from_Outer_Space_1959', title: 'Plan 9 from Outer Space', year: 1959, genre: 'Sci-Fi & Horror', director: 'Ed Wood' },
  { id: 'house_on_haunted_hill_ipod', title: 'House on Haunted Hill', year: 1959, genre: 'Sci-Fi & Horror', director: 'William Castle' },
  { id: 'CarnivalofSouls', title: 'Carnival of Souls', year: 1962, genre: 'Sci-Fi & Horror', director: 'Herk Harvey' },
  { id: 'TheBrainThatWouldntDie', title: "The Brain That Wouldn't Die", year: 1962, genre: 'Sci-Fi & Horror', director: 'Joseph Green' },
  { id: 'TheLittleShopOfHorrors1960', title: 'The Little Shop of Horrors', year: 1960, genre: 'Comedy', director: 'Roger Corman' },
  { id: 'Charade1963', title: 'Charade', year: 1963, genre: 'Mystery & Noir', director: 'Stanley Donen' },
  { id: 'his_girl_friday', title: 'His Girl Friday', year: 1940, genre: 'Comedy', director: 'Howard Hawks' },
  { id: 'DOA_1950', title: 'D.O.A.', year: 1950, genre: 'Mystery & Noir', director: 'Rudolph Maté' },
  { id: 'Detour_1945', title: 'Detour', year: 1945, genre: 'Mystery & Noir', director: 'Edgar G. Ulmer' },
  { id: 'the_stranger', title: 'The Stranger', year: 1946, genre: 'Mystery & Noir', director: 'Orson Welles' },
  { id: 'Nosferatu_most_complete_version_1922', title: 'Nosferatu', year: 1922, genre: 'Sci-Fi & Horror', director: 'F.W. Murnau' },
  { id: 'TheGeneral1926', title: 'The General', year: 1926, genre: 'Action & Adventure', director: 'Buster Keaton' },
  { id: 'SherlockJr1924', title: 'Sherlock Jr.', year: 1924, genre: 'Comedy', director: 'Buster Keaton' },
  { id: 'The_Phantom_of_the_Opera_1925', title: 'The Phantom of the Opera', year: 1925, genre: 'Sci-Fi & Horror', director: 'Rupert Julian' },
  { id: 'The39Steps', title: 'The 39 Steps', year: 1935, genre: 'Mystery & Noir', director: 'Alfred Hitchcock' },
  { id: 'suddenly_1954', title: 'Suddenly', year: 1954, genre: 'Mystery & Noir', director: 'Lewis Allen' },
  { id: 'ScarletStreet', title: 'Scarlet Street', year: 1945, genre: 'Mystery & Noir', director: 'Fritz Lang' },
  { id: 'LastManOnEarth_1964', title: 'The Last Man on Earth', year: 1964, genre: 'Sci-Fi & Horror', director: 'Ubaldo Ragona' },
  { id: 'Dementia13', title: 'Dementia 13', year: 1963, genre: 'Sci-Fi & Horror', director: 'Francis Ford Coppola' },
  { id: 'TheFastandtheFuriousJohnIreland1954goofyrip', title: 'The Fast and the Furious', year: 1954, genre: 'Action & Adventure', director: 'Edward Sampson' },
  { id: 'mclintock_ipod', title: 'McLintock!', year: 1963, genre: 'Action & Adventure', director: 'Andrew V. McLaglen' },
  { id: 'A_Trip_to_the_Moon_1902', title: 'A Trip to the Moon', year: 1902, genre: 'Sci-Fi & Horror', director: 'Georges Méliès' },
  { id: 'gullivers_travels1939', title: "Gulliver's Travels", year: 1939, genre: 'Animation', director: 'Dave Fleischer' },
  { id: 'Kansas_City_Confidential', title: 'Kansas City Confidential', year: 1952, genre: 'Mystery & Noir', director: 'Phil Karlson' },
  { id: 'Quicksando_1950', title: 'Quicksand', year: 1950, genre: 'Mystery & Noir', director: 'Irving Pichel' },
  { id: 'My_Man_Godfrey', title: 'My Man Godfrey', year: 1936, genre: 'Comedy', director: 'Gregory La Cava' },
  { id: 'the_kid_1921', title: 'The Kid', year: 1921, genre: 'Comedy', director: 'Charlie Chaplin' },
];

const OPEN_SOURCE_MOVIES = [];

function inferMovieGenre(title, collections = [], fallback = 'Classic Cinema') {
  const txt = `${title} ${collections.join(' ')}`.toLowerCase();
  if (/(cartoon|animation|superman|popeye|betty boop|felix|looney|merrie|gulliver|bugs|bunny)/.test(txt)) {
    return 'Animation';
  }
  if (/(sci|scifi|horror|zombie|living dead|outer space|nosferatu|dracula|frankenstein|haunted|ghost|alien|phantom|carnival of souls|brain|planet|robot|moon)/.test(txt)) {
    return 'Sci-Fi & Horror';
  }
  if (/(noir|detective|mystery|hitchcock|steps|charade|detour|doa|stranger|scarlet|sherlock)/.test(txt)) {
    return 'Mystery & Noir';
  }
  if (/(chaplin|keaton|comedy|laugh|girl friday|little shop|three stooges|laurel|hardy|godfrey)/.test(txt)) {
    return 'Comedy';
  }
  if (/(action|adventure|western|furious|suddenly|captain|robin hood|tarzan|mclintock|general|space|nasa|apollo)/.test(txt)) {
    return 'Action & Adventure';
  }
  return fallback;
}

function cleanDescription(desc) {
  if (!desc) return '';
  const text = Array.isArray(desc) ? desc[0] : String(desc);
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

async function fetchJson(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function hydrateArchiveItem(identifier, hint = {}) {
  const meta = await fetchJson(`https://archive.org/metadata/${identifier}`);
  if (!meta || !Array.isArray(meta.files)) return null;

  const title = (hint.title || meta.metadata?.title || identifier).trim();
  if (!title || NSFW_BLOCK_RE.test(title) || NSFW_BLOCK_RE.test(String(meta.metadata?.subject || ''))) {
    return null;
  }

  const mp4Files = meta.files.filter(
    (f) => /\.mp4$/i.test(f.name) && !/\.thumbs|_512kb/i.test(f.name) && Number(f.size || 0) > 1000000
  );
  const altMp4 = mp4Files.length === 0
    ? meta.files.filter((f) => /\.mp4$/i.test(f.name) && !/\.thumbs/i.test(f.name))
    : [];
  const candidates = [...mp4Files, ...altMp4].sort((a, b) => Number(a.size || 0) - Number(b.size || 0));

  const primaryMp4 = candidates[0];
  const secondaryMp4 = candidates.find((f) => f.name !== primaryMp4?.name);

  const mirrors = [];
  if (primaryMp4) {
    mirrors.push({
      label: 'Archive Direct (MP4)',
      mode: 'video-mp4',
      url: `https://archive.org/download/${identifier}/${encodeURIComponent(primaryMp4.name)}`,
    });
  }
  mirrors.push({
    label: 'Archive Player (Embed)',
    mode: 'iframe-src',
    url: `https://archive.org/embed/${identifier}`,
  });
  if (secondaryMp4) {
    mirrors.push({
      label: 'Archive HD (MP4)',
      mode: 'video-mp4',
      url: `https://archive.org/download/${identifier}/${encodeURIComponent(secondaryMp4.name)}`,
    });
  }

  const rawYear = parseInt(String(hint.year || meta.metadata?.year || ''), 10);
  const year = Number.isFinite(rawYear) && rawYear > 1890 && rawYear <= 2026 ? rawYear : 1950;
  const lengthSec = parseFloat(String(primaryMp4?.length || '0'));
  const runtimeMinutes = Number.isFinite(lengthSec) && lengthSec >= 60 ? Math.round(lengthSec / 60) : 75;
  const collections = Array.isArray(meta.metadata?.collection)
    ? meta.metadata.collection
    : meta.metadata?.collection
      ? [meta.metadata.collection]
      : [];

  return {
    id: `mov-ia-${identifier.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28)}`,
    title,
    year,
    genre: hint.genre || inferMovieGenre(title, collections),
    director: hint.director || (Array.isArray(meta.metadata?.creator) ? meta.metadata.creator[0] : meta.metadata?.creator) || 'Public Domain Archive',
    runtimeMinutes,
    description: cleanDescription(meta.metadata?.description) || `${title} (${year}) — full-length public domain screening.`,
    posterUrl: `https://archive.org/services/img/${identifier}`,
    mirrors,
  };
}

async function main() {
  const seenIds = new Set();
  const movies = [];

  for (const m of OPEN_SOURCE_MOVIES) {
    seenIds.add(m.title.toLowerCase());
    movies.push(m);
  }

  // Hydrate curated classics in parallel batches of 6
  for (let i = 0; i < CURATED_ARCHIVE_FILMS.length; i += 6) {
    const batch = CURATED_ARCHIVE_FILMS.slice(i, i + 6);
    const hydrated = await Promise.all(
      batch.map((c) => hydrateArchiveItem(c.id, c))
    );
    for (const item of hydrated) {
      if (!item) continue;
      const key = item.title.toLowerCase();
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      movies.push(item);
    }
  }

  // Query clean Internet Archive collections for SciFi, Cartoons, Film Noir, Comedy, Action
  const queries = [
    { q: 'collection:(SciFi_Horror) AND mediatype:movies', genre: 'Sci-Fi & Horror', rows: 40 },
    { q: 'collection:(classic_cartoons OR animationandcartoons) AND mediatype:movies', genre: 'Animation', rows: 45 },
    { q: 'collection:(film_noir) AND mediatype:movies', genre: 'Mystery & Noir', rows: 35 },
    { q: 'collection:(comedy_films) AND mediatype:movies', genre: 'Comedy', rows: 35 },
    { q: 'collection:(feature_films) AND mediatype:movies', genre: 'Classic Cinema', rows: 60 },
  ];

  for (const cfg of queries) {
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(cfg.q)}&fl[]=identifier&fl[]=title&fl[]=year&sort[]=downloads+desc&rows=${cfg.rows}&output=json`;
    const res = await fetchJson(searchUrl);
    const docs = res?.response?.docs || [];
    for (let i = 0; i < docs.length; i += 8) {
      const slice = docs.slice(i, i + 8).filter((d) => {
        if (!d?.identifier || !d?.title) return false;
        const t = (Array.isArray(d.title) ? d.title[0] : String(d.title)).trim();
        if (!t) return false;
        if (NSFW_BLOCK_RE.test(t) || NSFW_BLOCK_RE.test(d.identifier)) return false;
        if (seenIds.has(t.toLowerCase())) return false;
        return true;
      });
      const hydrated = await Promise.all(
        slice.map((d) => {
          const t = (Array.isArray(d.title) ? d.title[0] : String(d.title)).trim();
          return hydrateArchiveItem(d.identifier, {
            title: t,
            year: d.year,
            genre: inferMovieGenre(t, [], cfg.genre),
          });
        })
      );
      for (const item of hydrated) {
        if (!item) continue;
        const key = item.title.toLowerCase();
        if (seenIds.has(key)) continue;
        seenIds.add(key);
        movies.push(item);
      }
    }
  }

  // Ensure unique IDs
  const usedMovieIds = new Set();
  const deduped = movies.map((m, idx) => {
    let finalId = m.id;
    if (usedMovieIds.has(finalId)) {
      finalId = `${finalId}-${idx}`;
    }
    usedMovieIds.add(finalId);
    return { ...m, id: finalId };
  });

  const outPath = path.resolve('src/data/movies.json');
  fs.writeFileSync(outPath, JSON.stringify(deduped));
  console.log(`Wrote ${deduped.length} school-safe playable movies to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

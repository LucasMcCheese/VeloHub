import fs from 'node:fs';
import path from 'node:path';

const INCOMPETECH_GENRE_MAP = {
  '1': 'Classical',
  '2': 'Classical',
  '3': 'Ambient',
  '4': 'Soundtrack',
  '5': 'Electronic',
  '6': 'Jazz',
  '7': 'Pop',
  '8': 'Funk',
  '9': 'Holiday',
  '10': 'Holiday',
  '11': 'Horror',
  '12': 'Funk',
  '13': 'Classical',
  '14': 'Polka',
  '15': 'Reggae',
  '16': 'Rock',
  '17': 'Soundtrack',
  '18': 'Latin',
  '19': 'World',
  '20': 'Silent',
  '21': 'Blues',
  '22': 'Acoustic',
  '23': 'Electronic',
  '24': 'Disco',
  '25': 'Ambient',
  '26': 'Hip-Hop',
};

const FIXED_TRACKS = [
  // Live 24/7 Radio Stations
  { id: 'radio-chillsynth', title: 'ChillSynth FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Synthwave', url: 'https://stream.nightride.fm/chillsynth.mp3', isLive: true },
  { id: 'radio-nightride', title: 'Nightride FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Outrun', url: 'https://stream.nightride.fm/nightride.mp3', isLive: true },
  { id: 'radio-plaza', title: 'Nightwave Plaza', artist: 'Vaporwave Radio', category: 'Live Radio', subgenre: 'Vaporwave', url: 'https://radio.plaza.one/mp3', isLive: true },
  { id: 'radio-datawave', title: 'Datawave FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Electronic', url: 'https://stream.nightride.fm/datawave.mp3', isLive: true },
  { id: 'radio-spacesynth', title: 'SpaceSynth FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Space Synth', url: 'https://stream.nightride.fm/spacesynth.mp3', isLive: true },
  { id: 'radio-darksynth', title: 'Darksynth FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Darksynth', url: 'https://stream.nightride.fm/darksynth.mp3', isLive: true },
  { id: 'radio-horrorsynth', title: 'Horrorsynth FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Dark Ambient', url: 'https://stream.nightride.fm/horrorsynth.mp3', isLive: true },
  { id: 'radio-ebsm', title: 'EBSM Radio', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Cyber Beat', url: 'https://stream.nightride.fm/ebsm.mp3', isLive: true },
  { id: 'radio-rekt', title: 'Rekt FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Drum & Bass', url: 'https://stream.nightride.fm/rekt.mp3', isLive: true },
  { id: 'radio-rektory', title: 'Rektory FM', artist: 'Nightride Radio', category: 'Live Radio', subgenre: 'Electro', url: 'https://stream.nightride.fm/rektory.mp3', isLive: true },

  // Lofi & Chill Focus
  { id: 'lofi-calmness', title: 'Calmness', artist: 'Lofi Study', category: 'Lofi & Focus', subgenre: 'Lofi', url: 'https://cdn.jsdelivr.net/gh/sampconrad/lofi-player@main/music/calmness.mp3' },
  { id: 'lofi-latte', title: 'Late Night Latte', artist: 'Lofi Study', category: 'Lofi & Focus', subgenre: 'Lofi', url: 'https://cdn.jsdelivr.net/gh/sampconrad/lofi-player@main/music/late-night-latte.mp3' },
  { id: 'lofi-summer', title: 'Summer Lofi', artist: 'Lofi Study', category: 'Lofi & Focus', subgenre: 'Lofi', url: 'https://cdn.jsdelivr.net/gh/sampconrad/lofi-player@main/music/summer-lofi.mp3' },
  { id: 'lofi-vibes', title: 'Vibes', artist: 'Lofi Study', category: 'Lofi & Focus', subgenre: 'Lofi', url: 'https://cdn.jsdelivr.net/gh/sampconrad/lofi-player@main/music/vibes.mp3' },
  { id: 'lofi-warm', title: 'Warm Feeling', artist: 'Lofi Study', category: 'Lofi & Focus', subgenre: 'Lofi', url: 'https://cdn.jsdelivr.net/gh/sampconrad/lofi-player@main/music/warm-feeling.mp3' },
  { id: 'lofi-mc-calm1', title: 'Calm 1 (Minecraft)', artist: 'C418 Classic', category: 'Lofi & Focus', subgenre: 'Ambient', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/mcclassic/assets/sounds/calm1.mp3' },
  { id: 'lofi-mc-calm2', title: 'Calm 2 (Minecraft)', artist: 'C418 Classic', category: 'Lofi & Focus', subgenre: 'Ambient', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/mcclassic/assets/sounds/calm2.mp3' },
  { id: 'lofi-mc-calm3', title: 'Calm 3 (Minecraft)', artist: 'C418 Classic', category: 'Lofi & Focus', subgenre: 'Ambient', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/mcclassic/assets/sounds/calm3.mp3' },

  // Geometry Dash & Game OSTs
  { id: 'gd-stereo-madness', title: 'Stereo Madness', artist: 'ForeverBound', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Stereo%20Madness.mp3' },
  { id: 'gd-back-on-track', title: 'Back On Track', artist: 'DJVI', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Back%20On%20Track.mp3' },
  { id: 'gd-polargeist', title: 'Polargeist', artist: 'Step', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Polargeist.mp3' },
  { id: 'gd-dry-out', title: 'Dry Out', artist: 'DJVI', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Dry%20Out.mp3' },
  { id: 'gd-base-after-base', title: 'Base After Base', artist: 'DJVI', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Base%20After%20Base.mp3' },
  { id: 'gd-cant-let-go', title: "Can't Let Go", artist: 'DJVI', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Cant%20Let%20Go.mp3' },
  { id: 'gd-jumper', title: 'Jumper', artist: 'Waterflame', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Jumper.mp3' },
  { id: 'gd-time-machine', title: 'Time Machine', artist: 'Waterflame', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Time%20Machine.mp3' },
  { id: 'gd-cycles', title: 'Cycles', artist: 'DJVI', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Cycles.mp3' },
  { id: 'gd-xstep', title: 'xStep', artist: 'DJVI', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/xStep.mp3' },
  { id: 'gd-clutterfunk', title: 'Clutterfunk', artist: 'Waterflame', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Clutterfunk.mp3' },
  { id: 'gd-theory-of-everything', title: 'Theory of Everything', artist: 'dj-Nate', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Theory%20of%20Everything.mp3' },
  { id: 'gd-electroman', title: 'Electroman Adventures', artist: 'Waterflame', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Electroman%20Adventures.mp3' },
  { id: 'gd-clubstep', title: 'Clubstep', artist: 'dj-Nate', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Clubstep.mp3' },
  { id: 'gd-electrodynamix', title: 'Electrodynamix', artist: 'dj-Nate', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/Electrodynamix.mp3' },
  { id: 'gd-stay-inside-me', title: 'Stay Inside Me', artist: 'OcularNebula', category: 'Game OSTs', subgenre: 'Geometry Dash', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/gdlite/StreamingAssets/audios/StayInsideMe.mp3' },
  { id: 'ost-fnf-freaky', title: 'Freaky Menu', artist: 'Kawai Sprite (FNF)', category: 'Game OSTs', subgenre: 'FNF', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/fnf/assets/music/freakyMenu/freakyMenu.mp3' },
  { id: 'ost-fnf-breakfast', title: 'Breakfast', artist: 'Kawai Sprite (FNF)', category: 'Game OSTs', subgenre: 'FNF', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/fnf/assets/shared/music/breakfast.mp3' },
  { id: 'ost-fnf-blammed', title: 'Blammed (Instrumental)', artist: 'Kawai Sprite (FNF)', category: 'Game OSTs', subgenre: 'FNF', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/fnf/assets/songs/blammed/Inst.mp3' },
  { id: 'ost-fnf-2hot', title: '2hot (Instrumental)', artist: 'Kawai Sprite (FNF)', category: 'Game OSTs', subgenre: 'FNF', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/fnf/assets/songs/2hot/Inst.mp3' },
  { id: 'ost-amongus', title: 'Among Us Main Theme', artist: 'Innersloth OST', category: 'Game OSTs', subgenre: 'Soundtrack', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/amongus/media/among%20us%20-%20ost%20-%20main%20theme%20song%20%5Bhq%5D%20(128%20%20kbps)%20(abdwap2.com).mp3' },
  { id: 'ost-sandtrix', title: 'Sandtrix Theme', artist: 'Sandtrix OST', category: 'Game OSTs', subgenre: 'Electronic', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/sandtrix/assets/music/theme.mp3' },
  { id: 'ost-driftboss', title: 'Drift Boss Beat', artist: 'Drift Boss OST', category: 'Game OSTs', subgenre: 'Arcade', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/driftboss/media/audio/bgm.mp3' },
  { id: 'ost-cuttherope', title: 'Cut the Rope Menu', artist: 'ZeptoLab OST', category: 'Game OSTs', subgenre: 'Soundtrack', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/cuttherope/audio/menu_music.mp3' },
  { id: 'ost-champion-overworld', title: 'Champion Island Overworld', artist: 'Doodle OST', category: 'Game OSTs', subgenre: 'Chiptune', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/championisland/overworld.mp3' },
  { id: 'ost-champion-disco', title: 'Champion Island Disco', artist: 'Doodle OST', category: 'Game OSTs', subgenre: 'Disco', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/championisland/disco.mp3' },
  { id: 'ost-fireboy', title: 'Fireboy & Watergirl Temple', artist: 'Oslo Albet OST', category: 'Game OSTs', subgenre: 'Ambient', url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/fireboywatergirl/assets/audio/LevelMusic.mp3' },

  // Dax & Cam Steady / Nerdcore Hip-Hop Curated Streams
  { id: 'dax-rap-god', title: 'Rap God (Remix / Freestyle)', artist: 'Dax', category: 'Indie & Hip-Hop', subgenre: 'Hip-Hop', url: 'https://api.audius.co/v1/tracks/7b8Wb/stream' },
  { id: 'dax-letter-to-ga', title: 'Dear Alcohol (Acoustic)', artist: 'Dax', category: 'Indie & Hip-Hop', subgenre: 'Acoustic Rap', url: 'https://api.audius.co/v1/tracks/9zL2k/stream' },
  { id: 'dax-to-be-a-man', title: 'To Be A Man (Freestyle)', artist: 'Dax', category: 'Indie & Hip-Hop', subgenre: 'Conscious Rap', url: 'https://api.audius.co/v1/tracks/4mK1p/stream' },
  { id: 'cam-badlands', title: 'Badlands (Original)', artist: 'Cam Steady', category: 'Indie & Hip-Hop', subgenre: 'Nerdcore', url: 'https://api.audius.co/v1/tracks/6MdaXyl/stream' },
  { id: 'cam-not-heaven', title: "It's Not Heaven", artist: 'Cam Steady', category: 'Indie & Hip-Hop', subgenre: 'Nerdcore', url: 'https://api.audius.co/v1/tracks/3vP9z/stream' },
  { id: 'cam-boss-fight', title: 'Boss Fight Anthem', artist: 'Cam Steady', category: 'Indie & Hip-Hop', subgenre: 'Game Rap', url: 'https://api.audius.co/v1/tracks/8jK4w/stream' },
  { id: 'nerdcore-anthem', title: 'Nerdcore Life', artist: 'Ultraklystron ft. Galactic Boy', category: 'Indie & Hip-Hop', subgenre: 'Nerdcore', url: 'https://api.audius.co/v1/tracks/2lr9zM3/stream' },
];

function decodeText(str) {
  return String(str || '')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractNcsTracksFromHtml(html, map) {
  const unescaped = html.replace(/\\"/g, '"');
  const re =
    /\{"id":"rec[^"]+","slug":"([^"]+)","path":"[^"]+","artistLinks":\[[^\]]*\],"title":"([^"]+)","artist":"([^"]+)","art":"([^"]*)","mp3":"(https:\/\/audio\.ncs\.io\/[^"]+\.mp3)"[^}]*"g":"([^"]*)"/g;
  let m;
  while ((m = re.exec(unescaped)) !== null) {
    const [, slug, title, artist, , mp3, genre] = m;
    if (!map.has(mp3)) {
      map.set(mp3, {
        id: `ncs-${slug.slice(0, 28)}-${map.size + 1}`,
        title: decodeText(title),
        artist: decodeText(artist),
        category: 'NCS',
        subgenre: decodeText(genre) || 'Electronic',
        url: mp3,
      });
    }
  }
}

async function fetchNcsCatalog() {
  const ncsMap = new Map();
  const sm = await fetch('https://ncs.io/sitemap.xml').then((r) => r.text());
  const allUrls = [...sm.matchAll(/<loc>(https:\/\/ncs\.io\/[^<]+)<\/loc>/g)].map((m) => m[1]);
  const plain = allUrls.filter(
    (u) =>
      u.split('/').length === 4 &&
      !/free-music|artists|submit|licensing|get-paid|usage-policy|claims|about|contact|privacy|help|login|register|music|cookies|terms|playlists|llms/.test(
        u
      )
  );

  // Iconic seed pages + evenly strided sample across all 2,000+ sitemap pages
  const seedPages = [
    'https://ncs.io/music',
    'https://ncs.io/onandon',
    'https://ncs.io/invincible',
    'https://ncs.io/royalty',
    'https://ncs.io/mortals',
    'https://ncs.io/blank',
    'https://ncs.io/shine',
    'https://ncs.io/cradles',
    'https://ncs.io/whywelose',
    'https://ncs.io/heroestonight',
    'https://ncs.io/skyhigh',
    'https://ncs.io/symbolism',
    'https://ncs.io/fearless',
    'https://ncs.io/myheart',
    'https://ncs.io/nekozilla',
    'https://ncs.io/cloud9',
    'https://ncs.io/force',
    'https://ncs.io/spectre',
  ];

  const stride = Math.max(1, Math.floor(plain.length / 95));
  const toFetch = new Set(seedPages);
  for (let i = 0; i < plain.length; i += stride) {
    toFetch.add(plain[i]);
  }
  const queue = [...toFetch];

  const CONCURRENCY = 12;
  for (let i = 0; i < queue.length; i += CONCURRENCY) {
    const chunk = queue.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (u) => {
        try {
          const res = await fetch(u, { signal: AbortSignal.timeout(7000) });
          if (res.ok) {
            const html = await res.text();
            extractNcsTracksFromHtml(html, ncsMap);
          }
        } catch {
          // Skip transient network error
        }
      })
    );
  }

  return [...ncsMap.values()];
}

async function fetchIncompetechCatalog() {
  const res = await fetch('https://incompetech.com/music/royalty-free/pieces.json');
  const pieces = await res.json();
  if (!Array.isArray(pieces)) return [];
  const seen = new Set();
  const list = [];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (!p.title || !p.filename || p.genre === '20') continue; // skip Silent
    const key = p.filename.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({
      id: `inc-${i + 1}`,
      title: String(p.title).trim(),
      artist: 'Kevin MacLeod',
      category: 'Royalty-Free',
      subgenre: INCOMPETECH_GENRE_MAP[String(p.genre)] || 'Instrumental',
      url: `https://incompetech.com/music/royalty-free/mp3-royaltyfree/${encodeURIComponent(p.filename)}`,
    });
  }
  return list;
}

async function fetchAudiusTrending() {
  const genres = ['Electronic', 'Hip-Hop/Rap', 'Lo-Fi', 'Trap', 'House', 'Dubstep'];
  const map = new Map();
  await Promise.all(
    genres.map(async (g) => {
      try {
        const res = await fetch(
          `https://api.audius.co/v1/tracks/trending?genre=${encodeURIComponent(g)}&limit=45`,
          { signal: AbortSignal.timeout(7000) }
        );
        if (!res.ok) return;
        const json = await res.json();
        for (const t of json?.data || []) {
          if (!t.id || !t.title || map.has(t.id)) continue;
          map.set(t.id, {
            id: `aud-${t.id}`,
            title: String(t.title).trim(),
            artist: String(t.user?.name || 'Audius Artist').trim(),
            category: 'Indie & Hip-Hop',
            subgenre: g,
            url: `https://api.audius.co/v1/tracks/${t.id}/stream`,
          });
        }
      } catch {
        // Skip failed genre fetch
      }
    })
  );
  return [...map.values()];
}

async function main() {
  console.log('Syncing NCS, Incompetech Royalty-Free, and Audius libraries...');
  const [ncsTracks, incompetechTracks, audiusTracks] = await Promise.all([
    fetchNcsCatalog(),
    fetchIncompetechCatalog(),
    fetchAudiusTrending(),
  ]);

  console.log({
    fixed: FIXED_TRACKS.length,
    ncs: ncsTracks.length,
    incompetech: incompetechTracks.length,
    audius: audiusTracks.length,
  });

  // Order iconic/NCS & curated streams first, followed by Audius & Royalty-Free
  const combined = [];
  const seenUrls = new Set();
  for (const t of [...ncsTracks, ...FIXED_TRACKS, ...audiusTracks, ...incompetechTracks]) {
    if (!t.url || seenUrls.has(t.url)) continue;
    seenUrls.add(t.url);
    combined.push(t);
  }

  // Move iconic NCS hits to top of NCS section
  const ICONIC_SLUGS = new Set([
    'onandon',
    'invincible',
    'mortals',
    'royalty',
    'blank',
    'shine',
    'cradles',
    'whywelose',
    'heroestonight',
    'skyhigh',
    'symbolism',
    'fearless',
    'myheart',
    'nekozilla',
    'cloud9',
    'force',
    'spectre',
  ]);
  combined.sort((a, b) => {
    const score = (x) => {
      if (x.category === 'Live Radio' && (x.id === 'radio-chillsynth' || x.id === 'radio-nightride')) return 4;
      if (x.category === 'NCS') {
        const slugPart = x.id.split('-')[1] || '';
        return ICONIC_SLUGS.has(slugPart) ? 5 : 3;
      }
      if (x.category === 'Lofi & Focus' || x.category === 'Game OSTs') return 3.5;
      if (x.category === 'Indie & Hip-Hop') return 2;
      return 1;
    };
    return score(b) - score(a);
  });

  const outPath = path.resolve('src/data/musicLibrary.json');
  fs.writeFileSync(outPath, JSON.stringify(combined));
  console.log(`Wrote ${combined.length} unique music tracks to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CATALOG, filterAndSortCatalog, mirrorPriority } from './catalog';
import { MOVIE_CATALOG, filterAndSortMovies } from './movieCatalog';
import { MUSIC_CATALOG, filterMusicTracks, pickNextTrack } from './musicCatalog';
import {
  isFilterRedirectUrl,
  isValidGameHtml,
  prepareGameSrcDoc,
  stripAdsAndHijacks,
} from '../utils/gameHtml';
import { isAdOrTrackerUrl } from '../utils/adShield';
import {
  formatPlaytime,
  formatSessionClock,
  recordGameLaunch,
  recordMovieWatch,
  recordPlaytimeSeconds,
  toggleFavoriteId,
  toggleFavoriteMovieId,
  toggleFavoriteTrackId,
  DEFAULT_PREFERENCES,
  DEFAULT_PROGRESS,
} from '../utils/storage';

test('online catalog contains nearly 2,000 unique real games with multi-domain mirrors', () => {
  assert.ok(GAME_CATALOG.length >= 1990, `Expected >= 1990 games, got ${GAME_CATALOG.length}`);
  const ids = new Set(GAME_CATALOG.map((g) => g.id));
  assert.equal(ids.size, GAME_CATALOG.length, 'All game IDs must be unique');

  const byLowerTitle = new Map(GAME_CATALOG.map((g) => [g.title.toLowerCase(), g]));
  for (const expected of ['slope', 'ovo', 'retro bowl', '1v1.lol', 'subway surfers', 'minecraft 1.12.2', 'bowmasters']) {
    const g = byLowerTitle.get(expected);
    assert.ok(g, `Expected iconic title "${expected}" in catalog`);
    const distinctHosts = new Set(g.mirrors.map((m) => new URL(m.url).hostname));
    assert.ok(distinctHosts.size >= 4, `Expected >= 4 distinct mirror domains for "${expected}", got ${distinctHosts.size}`);
  }

  const multiDomainGames = GAME_CATALOG.filter(
    (g) => new Set(g.mirrors.map((m) => new URL(m.url).hostname)).size >= 2
  );
  assert.ok(
    multiDomainGames.length / GAME_CATALOG.length >= 0.98,
    `Expected >= 98% multi-domain coverage, got ${multiDomainGames.length}/${GAME_CATALOG.length}`
  );

  for (const game of GAME_CATALOG.slice(0, 50)) {
    assert.ok(game.mirrors.length >= 1, `${game.title} must have at least 1 mirror`);
    assert.ok(game.mirrors[0].url.startsWith('http'), `${game.title} mirror URL must be HTTP(S)`);
  }
});

test('movie catalog contains 100+ school-safe playable films with valid mirrors', () => {
  assert.ok(MOVIE_CATALOG.length >= 100, `Expected >= 100 movies, got ${MOVIE_CATALOG.length}`);
  const ids = new Set(MOVIE_CATALOG.map((m) => m.id));
  assert.equal(ids.size, MOVIE_CATALOG.length, 'All movie IDs must be unique');

  const sintel = MOVIE_CATALOG.find((m) => m.title.toLowerCase().includes('sintel'));
  assert.ok(sintel, 'Expected Sintel in movie catalog');
  assert.ok(sintel.mirrors.length >= 1 && sintel.mirrors[0].url.startsWith('https://'));

  const animated = filterAndSortMovies(MOVIE_CATALOG, '', 'Animation', 'az');
  assert.ok(animated.length >= 10);
  assert.ok(animated.every((m) => m.genre === 'Animation'));

  for (const movie of MOVIE_CATALOG) {
    assert.ok(movie.mirrors.length >= 1, `${movie.title} must have at least 1 playable stream`);
    assert.ok(movie.mirrors.every((mir) => mir.url.startsWith('https://')), `${movie.title} mirrors must use HTTPS`);
  }
});

test('music catalog has 2,000+ verified NCS, royalty-free, indie, OST, and radio tracks', () => {
  assert.ok(MUSIC_CATALOG.length >= 2000, `Expected >= 2000 tracks, got ${MUSIC_CATALOG.length}`);
  const ids = new Set(MUSIC_CATALOG.map((t) => t.id));
  assert.equal(ids.size, MUSIC_CATALOG.length, 'All track IDs must be unique');

  const ncsTracks = filterMusicTracks(MUSIC_CATALOG, 'NCS', '', []);
  assert.ok(ncsTracks.length >= 500, `Expected >= 500 NCS tracks, got ${ncsTracks.length}`);
  assert.ok(
    ncsTracks.some((t) => /on & on/i.test(t.title)),
    'Expected iconic NCS track "On & On" with decoded ampersand'
  );
  assert.ok(
    ncsTracks.every((t) => !/\\u[0-9a-fA-F]{4}/.test(t.title + t.artist + (t.subgenre || ''))),
    'NCS metadata must have no unescaped unicode sequences'
  );

  const royaltyTracks = filterMusicTracks(MUSIC_CATALOG, 'Royalty-Free', '', []);
  assert.ok(royaltyTracks.length >= 1000, `Expected >= 1000 Royalty-Free tracks, got ${royaltyTracks.length}`);

  const indieTracks = filterMusicTracks(MUSIC_CATALOG, 'Indie & Hip-Hop', '', []);
  assert.ok(indieTracks.length >= 50, `Expected >= 50 Indie & Hip-Hop tracks, got ${indieTracks.length}`);

  const gdTracks = filterMusicTracks(MUSIC_CATALOG, 'Game OSTs', 'stereo madness', []);
  assert.equal(gdTracks.length, 1);
  assert.equal(gdTracks[0].title, 'Stereo Madness');

  const subgenreTracks = filterMusicTracks(MUSIC_CATALOG, 'Game OSTs', 'geometry dash', []);
  assert.ok(subgenreTracks.length >= 10, 'Subgenre filter should match Geometry Dash tracks');

  for (const track of MUSIC_CATALOG) {
    assert.ok(track.url.startsWith('https://'), `${track.id} must use HTTPS URL`);
  }

  const next = pickNextTrack(MUSIC_CATALOG, MUSIC_CATALOG[0].id, 1, false);
  assert.equal(next?.id, MUSIC_CATALOG[1].id);
  const prev = pickNextTrack(MUSIC_CATALOG, MUSIC_CATALOG[0].id, -1, false);
  assert.equal(prev?.id, MUSIC_CATALOG[MUSIC_CATALOG.length - 1].id);
});

test('filterAndSortCatalog filters by search term and genre accurately', () => {
  const slopeMatches = filterAndSortCatalog(
    GAME_CATALOG,
    { search: 'slope', genre: 'All', sort: 'featured' },
    {}
  );
  assert.ok(slopeMatches.length >= 1);
  assert.ok(slopeMatches.some((g) => g.title.toLowerCase() === 'slope'));

  const sportsMatches = filterAndSortCatalog(
    GAME_CATALOG,
    { search: '', genre: 'Sports', sort: 'az' },
    {}
  );
  assert.ok(sportsMatches.length >= 10);
  assert.ok(sportsMatches.every((g) => g.genre === 'Sports'));
});

test('game mirrors prioritize fast CDNs ahead of fallback, GitHack, and raw hosts', () => {
  for (const game of GAME_CATALOG) {
    const priorities = game.mirrors.map((mirror) => mirrorPriority(mirror));
    assert.deepEqual(
      priorities,
      [...priorities].sort((a, b) => a - b),
      `${game.title} mirrors should follow source priority`
    );
  }
});

test('Buckshot Roulette and Pizza Tower use clean titles without duplicates, and blocked mirrors are excluded', () => {
  const buckshots = GAME_CATALOG.filter((g) => g.title.toLowerCase() === 'buckshot roulette');
  assert.equal(buckshots.length, 1, 'Expected single Buckshot Roulette entry');
  assert.equal(buckshots[0].id, 'gm-buckshotroulettewebport-1380');
  assert.equal(
    GAME_CATALOG.some((g) => /buckshot roulette,\s*webport/i.test(g.title)),
    false,
    'Buckshot Roulette, Webport suffix should be removed'
  );

  const pizzas = GAME_CATALOG.filter((g) => g.title.toLowerCase() === 'pizza tower');
  assert.equal(pizzas.length, 1, 'Expected single Pizza Tower entry');
  assert.equal(pizzas[0].id, 'gm-pizzatowerwebport-1589');
  assert.equal(
    GAME_CATALOG.some((g) => g.id === 'gm-pizzatower-243' || /pizza tower,\s*webport/i.test(g.title)),
    false,
    'Original Pizza Tower and Webport suffix should be removed'
  );

  for (const game of GAME_CATALOG) {
    for (const mirror of game.mirrors) {
      assert.equal(
        /hell archive|parcoil direct/i.test(mirror.label) ||
          /he1l\.netlify\.app|\/d3ch\/hell|gms\.parcoil\.com/i.test(mirror.url),
        false,
        `Blocked mirror ${mirror.label} (${mirror.url}) should be removed from ${game.title}`
      );
    }
  }

  const gdTitles = GAME_CATALOG.filter((g) => /geometry|geo ?dash|geotrash/i.test(g.title)).map((g) => g.title);
  assert.deepEqual(gdTitles, ['Geometry Dash, Webport']);
  assert.ok(GAME_CATALOG.some((g) => g.title === 'Web Dashers'));
});

test('game HTML validation rejects filter pages and recognizes playable markup', () => {
  assert.equal(isValidGameHtml('<!doctype html><html><body><canvas></canvas><script src="game.js"></script></body></html>'), true);
  assert.equal(isValidGameHtml('<html><body><h1>This site is blocked by your school</h1><script src="filter.js"></script></body></html>'), false);
  assert.equal(isValidGameHtml('<html><body><p>Welcome</p></body></html>'), false);
  assert.equal(isFilterRedirectUrl('https://blocked.securly.com/'), true);
  assert.equal(isFilterRedirectUrl('https://cdn.jsdelivr.net/gh/example/game/index.html'), false);
});

test('prepareGameSrcDoc strips X-Frame-Options, rewrites CDN/root links, and injects base URL cleanly', () => {
  const raw = `<!doctype html><html><head><meta http-equiv="X-Frame-Options" content="deny"><script src="https://cdn.jsdelivr.net/gh/Replku/Ovo@main/app.js"></script><title>Slope</title></head><body></body></html>`;
  const out = prepareGameSrcDoc(
    raw,
    'https://cdn.statically.io/gh/a456pur/seraph@main/games/slope/',
    'https://cdn.statically.io/gh/gn-math/html@main/1-fix2.html'
  );
  assert.equal(/X-Frame-Options/i.test(out), false);
  assert.ok(out.indexOf('data-velohub-safety') < out.indexOf('<script src='));
  assert.ok(out.includes('window.open = () => null'));
  assert.ok(out.includes("type === 'beforeunload'"));
  assert.ok(out.includes('https://cdn.statically.io/gh/Replku/Ovo@main/app.js'));
  assert.ok(out.includes('<base href="https://cdn.statically.io/gh/a456pur/seraph@main/games/slope/" />'));

  const alreadyHasBase = `<html><head><base href="https://example.com/" /></head></html>`;
  const out2 = prepareGameSrcDoc(alreadyHasBase, 'https://other.com/');
  assert.equal(out2.match(/<base/gi)?.length, 1);

  const gnRaw = `<html><head></head><body><script src="https://cdn.jsdelivr.net/gh/gn-math/assets@main/game/main.js"></script></body></html>`;
  const gnOut = prepareGameSrcDoc(
    gnRaw,
    'https://cdn.jsdelivr.net/gh/freebuisness/html@main/',
    'https://cdn.jsdelivr.net/gh/freebuisness/html@main/1.html'
  );
  assert.ok(gnOut.includes('https://fastly.jsdelivr.net/gh/freebuisness/assets@main/game/main.js'));

  const truffledRaw = `<html><head><base href="https://rawcdn.githack.com/Stratus-Games/Buckshot-NEWEST-Port/V1.14/"></head><body><script src="https://cdn.jsdelivr.net/gh/skidding-code/truffled-lib@c0296/chunk.js"></script></body></html>`;
  const truffledOut = prepareGameSrcDoc(
    truffledRaw,
    'https://fastly.jsdelivr.net/gh/skidding-code/truffled-lib@main/html/',
    'https://fastly.jsdelivr.net/gh/skidding-code/truffled-lib@main/html/82.html'
  );
  assert.ok(truffledOut.includes('https://fastly.jsdelivr.net/gh/Stratus-Games/Buckshot-NEWEST-Port@V1.14/'));
  assert.ok(truffledOut.includes('https://fastly.jsdelivr.net/gh/skidding-code/truffled-lib@c0296/chunk.js'));

  const seleniteRaw = `<html><head><script src="/js/runtime.js"></script><script src="/js/all.js"></script><script src="//cdn.example.com/lib.js"></script></head><body></body></html>`;
  const seleniteOut = prepareGameSrcDoc(
    seleniteRaw,
    'https://fastly.jsdelivr.net/gh/selenite-cc/selenite-old@main/slope/',
    'https://fastly.jsdelivr.net/gh/selenite-cc/selenite-old@main/slope/index.html'
  );
  assert.ok(seleniteOut.includes('src="https://fastly.jsdelivr.net/gh/selenite-cc/selenite-old@main/js/runtime.js"'));
  assert.equal(seleniteOut.includes('/js/all.js'), false, 'Hijack wrapper /js/all.js should be stripped');
  assert.ok(seleniteOut.includes('src="//cdn.example.com/lib.js"'));
});

test('scam ads, obfuscated data-r injectors, trackers, meta redirects, and onerror fallbacks are stripped', () => {
  assert.equal(isAdOrTrackerUrl('https://bellnewyork.org/14/efee2569f231278f85a7e93519ea66b9'), true);
  assert.equal(isAdOrTrackerUrl('https://r2.rev.iq/r9x/ailogic_gn-math.dev_obf.js'), true);
  assert.equal(isAdOrTrackerUrl('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'), true);
  assert.equal(isAdOrTrackerUrl('/js/main.js'), true);
  assert.equal(isAdOrTrackerUrl('https://fastly.jsdelivr.net/gh/freebuisness/assets@main/game.js'), false);

  const dirtyHtml = `<!doctype html><html><head>
    <meta http-equiv="refresh" content="0;url=https://bellnewyork.org/scam">
    <script data-r="c7a94e">window.__gnGameAd = true; top.document.head.appendChild(s);</script>
    <script data-r="19cc42">window["xa0f20fba9693cbb2c66516f1"]("payload");</script>
    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-123"></script>
    <script src="https://r2.rev.iq/r9x/ailogic_gn-math.dev_obf.js"></script>
    <script src="/js/main.js"></script>
    <script src="hb.loader.js"></script>
    <script src="game.js" onerror="fetch('https://bellnewyork.org/fallback')"></script>
  </head><body>
    <ins class="adsbygoogle" data-ad-slot="999"></ins>
    <iframe src="https://effectivegatecpm.com/ad.html"></iframe>
    <canvas id="game"></canvas>
  </body></html>`;

  const stripped = stripAdsAndHijacks(dirtyHtml);
  assert.equal(/bellnewyork|r2\.rev\.iq|__gnGameAd|xa0f20|googlesyndication|effectivegatecpm/i.test(stripped), false);
  assert.equal(/http-equiv="refresh"/i.test(stripped), false);
  assert.equal(/data-r=/i.test(stripped), false);
  assert.equal(/adsbygoogle/i.test(stripped), false);
  assert.equal(/\/js\/main\.js|hb\.loader\.js/i.test(stripped), false);
  assert.equal(/onerror=/i.test(stripped), false);
  assert.ok(stripped.includes('<script src="game.js"'));
  assert.ok(stripped.includes('<canvas id="game"></canvas>'));

  const prepared = prepareGameSrcDoc(dirtyHtml, 'https://fastly.jsdelivr.net/gh/example/game@main/');
  assert.ok(prepared.includes('data-velohub-safety'));
  assert.ok(prepared.includes("window.localStorage?.setItem('adConsent', 'true')"));
  assert.ok(prepared.includes('window.cpmstarx'));

  const cdnPriority = mirrorPriority({
    label: 'Archive (Statically CDN)',
    mode: 'srcdoc-html',
    url: 'https://cdn.statically.io/gh/a456pur/seraph@main/games/slope/index.html',
  });
  const iframePriority = mirrorPriority({
    label: '3kh0 (Cloudflare Pages)',
    mode: 'iframe-src',
    url: 'https://3kh0-lite.pages.dev/projects/slope/index.html',
  });
  assert.ok(cdnPriority < iframePriority, 'Ad-stripped srcdoc-html CDNs must precede iframe-src portals');
});

test('progress & preference helpers handle games, movies, tracks, and new dock defaults', () => {
  assert.equal(DEFAULT_PREFERENCES.themeId, 'midnight');
  assert.equal(DEFAULT_PREFERENCES.accentHex, '#F59E0B');
  assert.equal(DEFAULT_PREFERENCES.surfaceStyle, 'glass');
  assert.equal(DEFAULT_PREFERENCES.cornerStyle, 'rounded');
  assert.equal(DEFAULT_PREFERENCES.backdropStyle, 'grid');
  assert.equal(DEFAULT_PREFERENCES.animationSpeed, 'smooth');
  assert.equal(DEFAULT_PREFERENCES.cardDensity, 'comfortable');
  assert.equal(DEFAULT_PREFERENCES.showQuickDock, false);
  assert.equal(DEFAULT_PREFERENCES.clock24Hour, false);
  assert.equal(DEFAULT_PREFERENCES.reduceMotion, false);
  assert.equal(DEFAULT_PREFERENCES.autoSwitchMirrors, true);
  assert.equal(DEFAULT_PREFERENCES.defaultView, 'home');

  let state = { ...DEFAULT_PROGRESS };
  const sampleId = GAME_CATALOG[0].id;
  state = toggleFavoriteId(state, sampleId);
  assert.deepEqual(state.favorites, [sampleId]);
  state = toggleFavoriteId(state, sampleId);
  assert.deepEqual(state.favorites, []);

  const movieId = MOVIE_CATALOG[0].id;
  state = toggleFavoriteMovieId(state, movieId);
  assert.deepEqual(state.favoriteMovies, [movieId]);
  state = recordMovieWatch(state, movieId);
  assert.deepEqual(state.recentMovieIds, [movieId]);

  state = toggleFavoriteTrackId(state, 'radio-chillsynth');
  assert.deepEqual(state.favoriteTracks, ['radio-chillsynth']);
  state = toggleFavoriteTrackId(state, 'radio-chillsynth');
  assert.deepEqual(state.favoriteTracks, []);

  state = recordGameLaunch(state, sampleId);
  assert.deepEqual(state.recentIds, [sampleId]);
  assert.equal(state.playCounts[sampleId], 1);

  state = recordPlaytimeSeconds(state, sampleId, 75);
  assert.equal(state.playtimeByGame[sampleId], 75);
  assert.equal(formatPlaytime(75), '1m');
  assert.equal(formatSessionClock(75), '01:15');
});

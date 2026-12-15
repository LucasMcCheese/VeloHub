import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CATALOG, filterAndSortCatalog } from './catalog';
import { MOVIE_CATALOG, filterAndSortMovies } from './movieCatalog';
import { MUSIC_CATALOG, filterMusicTracks, pickNextTrack } from './musicCatalog';
import {
  isFilterRedirectUrl,
  isValidGameHtml,
  prepareGameSrcDoc,
} from '../utils/gameHtml';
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

test('online catalog contains over 2,000 unique real games with multi-domain mirrors', () => {
  assert.ok(GAME_CATALOG.length >= 2000, `Expected >= 2000 games, got ${GAME_CATALOG.length}`);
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

test('game mirrors prioritize cdn.jsdelivr.net and keep fallback hosts last', () => {
  const priority = (url: string) => {
    const hostname = new URL(url).hostname;
    if (hostname === 'cdn.jsdelivr.net') return 0;
    if (
      hostname === 'netlify.app' ||
      hostname.endsWith('.netlify.app') ||
      hostname === 'cdn.statically.io' ||
      hostname === 'rawcdn.githack.com'
    ) {
      return 2;
    }
    return 1;
  };

  for (const game of GAME_CATALOG) {
    const priorities = game.mirrors.map((mirror) => priority(mirror.url));
    assert.deepEqual(
      priorities,
      [...priorities].sort((a, b) => a - b),
      `${game.title} mirrors should follow source priority`
    );
  }
});

test('game HTML validation rejects filter pages and recognizes playable markup', () => {
  assert.equal(isValidGameHtml('<!doctype html><html><body><canvas></canvas><script src="game.js"></script></body></html>'), true);
  assert.equal(isValidGameHtml('<html><body><h1>This site is blocked by your school</h1><script src="filter.js"></script></body></html>'), false);
  assert.equal(isValidGameHtml('<html><body><p>Welcome</p></body></html>'), false);
  assert.equal(isFilterRedirectUrl('https://blocked.securly.com/'), true);
  assert.equal(isFilterRedirectUrl('https://cdn.jsdelivr.net/gh/example/game/index.html'), false);
});

test('prepareGameSrcDoc strips X-Frame-Options, rewrites CDN links, and injects base URL cleanly', () => {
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
});

test('progress & preference helpers handle games, movies, tracks, and new dock defaults', () => {
  assert.equal(DEFAULT_PREFERENCES.themeId, 'velodock');
  assert.equal(DEFAULT_PREFERENCES.showQuickDock, false);
  assert.equal(DEFAULT_PREFERENCES.autoSwitchMirrors, true);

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

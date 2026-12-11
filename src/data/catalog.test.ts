import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CATALOG, filterAndSortCatalog } from './catalog';
import { MUSIC_CATALOG, filterMusicTracks, pickNextTrack } from './musicCatalog';
import { prepareGameSrcDoc } from '../utils/gameHtml';
import {
  formatPlaytime,
  formatSessionClock,
  recordGameLaunch,
  recordPlaytimeSeconds,
  toggleFavoriteId,
  toggleFavoriteTrackId,
  DEFAULT_PROGRESS,
} from '../utils/storage';

test('online catalog contains over 1,800 unique real games including classics', () => {
  assert.ok(GAME_CATALOG.length >= 1800, `Expected >= 1800 games, got ${GAME_CATALOG.length}`);
  const ids = new Set(GAME_CATALOG.map((g) => g.id));
  assert.equal(ids.size, GAME_CATALOG.length, 'All game IDs must be unique');

  const titlesLower = new Set(GAME_CATALOG.map((g) => g.title.toLowerCase()));
  for (const expected of ['slope', 'ovo', 'retro bowl', '1v1.lol', 'subway surfers']) {
    assert.ok(titlesLower.has(expected), `Expected iconic title "${expected}" in catalog`);
  }

  for (const game of GAME_CATALOG.slice(0, 50)) {
    assert.ok(game.mirrors.length >= 1, `${game.title} must have at least 1 mirror`);
    assert.ok(game.mirrors[0].url.startsWith('http'), `${game.title} mirror URL must be HTTP(S)`);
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

test('prepareGameSrcDoc strips X-Frame-Options meta tags and injects base URL cleanly', () => {
  const raw = `<!doctype html><html><head><meta http-equiv="X-Frame-Options" content="deny"><title>Slope</title></head><body></body></html>`;
  const out = prepareGameSrcDoc(raw, 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/slope/');
  assert.equal(/X-Frame-Options/i.test(out), false);
  assert.ok(out.includes('<base href="https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/slope/" />'));

  const alreadyHasBase = `<html><head><base href="https://example.com/" /></head></html>`;
  const out2 = prepareGameSrcDoc(alreadyHasBase, 'https://other.com/');
  assert.equal(out2.match(/<base/gi)?.length, 1);
});

test('progress helpers update favorites, tracks, recents, and playtime cleanly', () => {
  let state = { ...DEFAULT_PROGRESS };
  const sampleId = GAME_CATALOG[0].id;
  state = toggleFavoriteId(state, sampleId);
  assert.deepEqual(state.favorites, [sampleId]);
  state = toggleFavoriteId(state, sampleId);
  assert.deepEqual(state.favorites, []);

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

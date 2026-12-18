import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CATALOG, getGameSearchFields, searchCatalogWithMeta } from '../data/catalog';
import { MUSIC_CATALOG, filterMusicTracks } from '../data/musicCatalog';
import {
  collapseRepeats,
  damerauLevenshtein,
  getHighlightSegments,
  normalizeText,
  phoneticKey,
  searchItemsWithMeta,
} from './smartSearch';

function topTitles(query: string, limit = 10): string[] {
  return searchItemsWithMeta(GAME_CATALOG, query, getGameSearchFields, {
    limit,
    cacheKey: 'games:All',
  }).results.map((r) => r.item.title);
}

test('normalization, repeat collapse, phonetic key, and Damerau-Levenshtein primitives', () => {
  assert.equal(normalizeText('Pokémon: III — Webport!'), 'pokemon 3 webport');
  assert.equal(collapseRepeats('slooope'), 'slope');
  assert.equal(collapseRepeats('coockie', true), 'cockie');
  assert.equal(phoneticKey('kookie'), phoneticKey('cookie'));
  assert.equal(phoneticKey('geomtree'), phoneticKey('geometry'));
  assert.equal(damerauLevenshtein('slpoe', 'slope', 2), 1);
  assert.equal(damerauLevenshtein('geometyr', 'geometry', 2), 1);
  assert.equal(damerauLevenshtein('abcdef', 'zzzzzz', 2) > 2, true);
});

test('Geometry Dash <-> Web Dashers bidirectional alias and acronym search', () => {
  const gdFull = topTitles('geometry dash', 8);
  assert.ok(gdFull.includes('Geometry Dash, Webport'), `Expected Geometry Dash, Webport in ${gdFull.join(', ')}`);
  assert.ok(gdFull.includes('Web Dashers'), `Expected Web Dashers in ${gdFull.join(', ')}`);
  assert.equal(gdFull[0], 'Geometry Dash, Webport');

  const gdAcronym = topTitles('gd', 8);
  assert.ok(gdAcronym.includes('Geometry Dash, Webport'), `Expected Geometry Dash, Webport for "gd", got ${gdAcronym.join(', ')}`);
  assert.ok(gdAcronym.includes('Web Dashers'), `Expected Web Dashers for "gd", got ${gdAcronym.join(', ')}`);

  const webDash = topTitles('web dashers', 8);
  assert.equal(webDash[0], 'Web Dashers');
  assert.ok(webDash.includes('Geometry Dash, Webport'), `Expected Geometry Dash, Webport for "web dashers", got ${webDash.join(', ')}`);
});

test('typo tolerance handles transpositions, missing letters, doubled letters, and mashed words', () => {
  const cases: Array<[string, string]> = [
    ['geomety dash', 'Geometry Dash, Webport'],
    ['geomety dash', 'Web Dashers'],
    ['web dahsers', 'Web Dashers'],
    ['slpoe', 'Slope'],
    ['coockie cliker', 'Cookie Clicker'],
    ['ice ddo', 'Ice Dodo'],
    ['bukshot roulete', 'Buckshot Roulette'],
    ['piza towr', 'Pizza Tower'],
    ['ovoo', 'OvO'],
    ['cookieclicker', 'Cookie Clicker'],
    ['webdashers', 'Web Dashers'],
    ['geometrydash', 'Geometry Dash, Webport'],
  ];

  for (const [query, expectedTitle] of cases) {
    const titles = topTitles(query, 10);
    assert.ok(
      titles.includes(expectedTitle),
      `Query "${query}" should include "${expectedTitle}", got: [${titles.join(', ')}]`
    );
  }
});

test('out-of-order tokens, phonetic queries, and acronyms find the right games', () => {
  const outOfOrder1 = topTitles('dash web', 5);
  assert.equal(outOfOrder1[0], 'Web Dashers');

  const outOfOrder2 = topTitles('clicker cookie', 5);
  assert.equal(outOfOrder2[0], 'Cookie Clicker');

  const phonetic1 = topTitles('kookie kliker', 5);
  assert.ok(phonetic1.includes('Cookie Clicker'), `Expected Cookie Clicker for "kookie kliker", got ${phonetic1.join(', ')}`);

  const phonetic2 = topTitles('geomtree', 8);
  assert.ok(phonetic2.includes('Geometry Dash, Webport'), `Expected Geometry Dash, Webport for "geomtree", got ${phonetic2.join(', ')}`);

  const rb = topTitles('rb', 10);
  assert.ok(rb.some((t) => /retro bowl/i.test(t)), `Expected Retro Bowl for "rb", got ${rb.join(', ')}`);

  const ss = topTitles('ss', 10);
  assert.ok(ss.some((t) => /subway surfers/i.test(t)), `Expected Subway Surfers for "ss", got ${ss.join(', ')}`);
});

test('Did You Mean suggestions, garbage filtering, and highlight segments work cleanly', () => {
  const garbage = searchItemsWithMeta(GAME_CATALOG, 'zzzzxqwpvmk', getGameSearchFields, {
    cacheKey: 'games:All',
  });
  assert.equal(garbage.results.length, 0);

  const typoMeta = searchCatalogWithMeta(
    GAME_CATALOG,
    { search: 'bukshot roulete', genre: 'All', sort: 'featured' },
    {}
  );
  assert.equal(typoMeta.items[0]?.title, 'Buckshot Roulette');
  assert.equal(typoMeta.suggestion, 'Buckshot Roulette');

  const segments = getHighlightSegments('Web Dashers', 'dash');
  assert.ok(segments.some((s) => s.match && s.text.toLowerCase() === 'dash'));
});

test('music search supports exact matches, subgenres, and typo tolerance', () => {
  const exact = filterMusicTracks(MUSIC_CATALOG, 'Game OSTs', 'stereo madness', []);
  assert.equal(exact.length, 1);
  assert.equal(exact[0].title, 'Stereo Madness');

  const gdOst = filterMusicTracks(MUSIC_CATALOG, 'Game OSTs', 'geometry dash', []);
  assert.ok(gdOst.length >= 10);

  const typoTrack = filterMusicTracks(MUSIC_CATALOG, 'Game OSTs', 'strio madnes', []);
  assert.ok(typoTrack.some((t) => t.title === 'Stereo Madness'));
});

test('search performance across ~2,000 games stays well under 50ms per query', () => {
  // Warm index cache first
  topTitles('slope', 5);

  const queries = ['geometry dash', 'web dahsers', 'coockie cliker', 'fnaf', 'fps', 'slpoe', 'bukshot roulete'];
  const start = performance.now();
  for (const q of queries) {
    searchItemsWithMeta(GAME_CATALOG, q, getGameSearchFields, { cacheKey: 'games:All' });
  }
  const avgMs = (performance.now() - start) / queries.length;
  assert.ok(avgMs < 50, `Expected < 50ms average query time, got ${avgMs.toFixed(1)}ms`);
});

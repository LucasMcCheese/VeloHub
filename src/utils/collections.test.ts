import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addTrackToPlaylist,
  createGameFolder,
  createPlaylist,
  deleteGameFolder,
  deletePlaylist,
  enqueueLast,
  enqueueNext,
  getFoldersForGame,
  mergeGameFolders,
  mergePlaylists,
  moveQueueItem,
  moveTrackInPlaylist,
  removeQueueItem,
  removeTrackFromPlaylist,
  renameGameFolder,
  renamePlaylist,
  resolveNextPlaybackStep,
  sanitizeGameFolders,
  sanitizePlaylists,
  toggleGameInFolder,
} from './collections';
import { MusicTrack } from '../types';

const SAMPLE_TRACKS: MusicTrack[] = [
  { id: 't1', title: 'One', artist: 'A', category: 'NCS', url: 'https://example.com/1.mp3' },
  { id: 't2', title: 'Two', artist: 'B', category: 'NCS', url: 'https://example.com/2.mp3' },
  { id: 't3', title: 'Three', artist: 'C', category: 'NCS', url: 'https://example.com/3.mp3' },
  { id: 't4', title: 'Four', artist: 'D', category: 'Game OSTs', url: 'https://example.com/4.mp3' },
];

test('playlist CRUD, track insertion, removal, and reordering work cleanly', () => {
  const { playlists: list1, created } = createPlaylist([], 'Chill Mix', ['t1', 't2']);
  assert.ok(created);
  assert.equal(list1.length, 1);
  assert.deepEqual(list1[0].trackIds, ['t1', 't2']);

  const added = addTrackToPlaylist(list1, created.id, 't3');
  assert.deepEqual(added[0].trackIds, ['t1', 't2', 't3']);

  const moved = moveTrackInPlaylist(added, created.id, 2, -1);
  assert.deepEqual(moved[0].trackIds, ['t1', 't3', 't2']);

  const renamed = renamePlaylist(moved, created.id, 'Night Focus');
  assert.equal(renamed[0].name, 'Night Focus');

  const removed = removeTrackFromPlaylist(renamed, created.id, 't3');
  assert.deepEqual(removed[0].trackIds, ['t1', 't2']);

  const deleted = deletePlaylist(removed, created.id);
  assert.equal(deleted.length, 0);
});

test('priority queue drains Play Next / Add to Queue ahead of context list', () => {
  let queue: string[] = [];
  queue = enqueueLast(queue, 't3');
  queue = enqueueNext(queue, 't4');
  assert.deepEqual(queue, ['t4', 't3']);

  queue = moveQueueItem(queue, 1, -1);
  assert.deepEqual(queue, ['t3', 't4']);

  const step1 = resolveNextPlaybackStep({
    allTracks: SAMPLE_TRACKS,
    contextTrackIds: ['t1', 't2'],
    manualQueueIds: queue,
    currentTrackId: 't1',
    direction: 1,
    shuffle: false,
  });
  assert.equal(step1.nextTrack?.id, 't3');
  assert.deepEqual(step1.nextManualQueueIds, ['t4']);

  const step2 = resolveNextPlaybackStep({
    allTracks: SAMPLE_TRACKS,
    contextTrackIds: ['t1', 't2'],
    manualQueueIds: step1.nextManualQueueIds,
    currentTrackId: 't3',
    direction: 1,
    shuffle: false,
  });
  assert.equal(step2.nextTrack?.id, 't4');
  assert.deepEqual(step2.nextManualQueueIds, []);

  // Once queue empties, falls back into active context rotation
  const step3 = resolveNextPlaybackStep({
    allTracks: SAMPLE_TRACKS,
    contextTrackIds: ['t1', 't2'],
    manualQueueIds: step2.nextManualQueueIds,
    currentTrackId: 't1',
    direction: 1,
    shuffle: false,
  });
  assert.equal(step3.nextTrack?.id, 't2');

  const trimmed = removeQueueItem(['t1', 't2', 't3'], 1);
  assert.deepEqual(trimmed, ['t1', 't3']);
});

test('game folders support creation, multi-folder tagging, renaming, and deletion', () => {
  const { folders: f1, created } = createGameFolder([], 'Speedruns', '#F59E0B', ['gm-ovo-1']);
  assert.ok(created);
  assert.equal(f1[0].name, 'Speedruns');
  assert.deepEqual(f1[0].gameIds, ['gm-ovo-1']);

  const toggledIn = toggleGameInFolder(f1, created.id, 'gm-slope-2');
  assert.equal(toggledIn[0].gameIds.includes('gm-slope-2'), true);
  assert.equal(getFoldersForGame(toggledIn, 'gm-slope-2').length, 1);

  const toggledOut = toggleGameInFolder(toggledIn, created.id, 'gm-ovo-1');
  assert.deepEqual(toggledOut[0].gameIds, ['gm-slope-2']);

  const renamed = renameGameFolder(toggledOut, created.id, 'Racing & Speed', '#10B981');
  assert.equal(renamed[0].name, 'Racing & Speed');
  assert.equal(renamed[0].colorHex, '#10B981');

  const deleted = deleteGameFolder(renamed, created.id);
  assert.equal(deleted.length, 0);
});

test('cloud merge & sanitization keep newest edits and filter invalid records', () => {
  const sanitizedPlaylists = sanitizePlaylists([
    { id: 'pl-1', name: 'Valid Mix', trackIds: ['t1', 't1', 't2'], createdAt: 10, updatedAt: 20 },
    { id: '', name: 'Missing ID', trackIds: ['t1'] },
    { id: 'pl-2', name: '   ', trackIds: ['t1'] },
  ]);
  assert.equal(sanitizedPlaylists.length, 1);
  assert.deepEqual(sanitizedPlaylists[0].trackIds, ['t1', 't2']);

  const mergedPl = mergePlaylists(
    [{ id: 'pl-1', name: 'Old', trackIds: ['t1'], createdAt: 10, updatedAt: 50 }],
    [
      { id: 'pl-1', name: 'Newer', trackIds: ['t1', 't2'], createdAt: 10, updatedAt: 100 },
      { id: 'pl-local', name: 'Local', trackIds: ['t3'], createdAt: 20, updatedAt: 20 },
    ]
  );
  assert.equal(mergedPl.length, 2);
  assert.equal(mergedPl.find((p) => p.id === 'pl-1')?.name, 'Newer');

  const sanitizedFolders = sanitizeGameFolders([
    { id: 'fld-1', name: 'Favorites', colorHex: '#bad', gameIds: ['g1', 'g1'], createdAt: 1, updatedAt: 2 },
  ]);
  assert.equal(sanitizedFolders.length, 1);
  assert.match(sanitizedFolders[0].colorHex, /^#[0-9a-fA-F]{6}$/);
  assert.deepEqual(sanitizedFolders[0].gameIds, ['g1']);

  const mergedFolders = mergeGameFolders(
    [{ id: 'fld-1', name: 'Cloud', colorHex: '#F59E0B', gameIds: ['g1'], createdAt: 1, updatedAt: 200 }],
    [{ id: 'fld-1', name: 'Local', colorHex: '#F59E0B', gameIds: ['g2'], createdAt: 1, updatedAt: 100 }]
  );
  assert.equal(mergedFolders[0].name, 'Cloud');
});

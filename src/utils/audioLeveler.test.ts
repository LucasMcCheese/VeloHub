import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdaptiveGainStep,
  computeDirectPlaybackVolume,
  getInitialTrackGain,
  MAX_ADAPTIVE_GAIN,
  MIN_ADAPTIVE_GAIN,
  OUTPUT_HEADROOM,
  perceptualVolumeGain,
  supportsWebAudioCors,
  TARGET_RMS,
} from './audioLeveler';

test('supportsWebAudioCors identifies CORS-capable music hosts and skips non-CORS domains', () => {
  assert.equal(supportsWebAudioCors('https://audio.ncs.io/onandon/original.mp3'), true);
  assert.equal(supportsWebAudioCors('https://cdn.jsdelivr.net/gh/sampconrad/lofi-player@main/music/calmness.mp3'), true);
  assert.equal(supportsWebAudioCors('https://stream.nightride.fm/chillsynth.mp3'), true);
  assert.equal(supportsWebAudioCors('https://radio.plaza.one/mp3'), true);
  assert.equal(supportsWebAudioCors('https://api.audius.co/v1/tracks/2lr9zM3/stream'), true);
  assert.equal(supportsWebAudioCors('blob:http://localhost:3000/12345'), true);

  assert.equal(supportsWebAudioCors('https://incompetech.com/music/royalty-free/mp3-royaltyfree/The%20Britons.mp3'), false);
  assert.equal(supportsWebAudioCors(''), false);
});

test('getInitialTrackGain trims loud EDM/OST genres lower than quiet ambient tracks', () => {
  const ncsHot = getInitialTrackGain({
    category: 'NCS',
    subgenre: 'Dubstep',
    url: 'https://audio.ncs.io/x.mp3',
  });
  const gdOst = getInitialTrackGain({
    category: 'Game OSTs',
    subgenre: 'Geometry Dash',
    url: 'https://cdn.jsdelivr.net/gd.mp3',
  });
  const mcCalm = getInitialTrackGain({
    category: 'Lofi & Focus',
    subgenre: 'Ambient',
    url: 'https://cdn.jsdelivr.net/gh/a456pur/seraph@main/games/mcclassic/assets/sounds/calm1.mp3',
  });

  assert.ok(ncsHot < 0.5, `Hot NCS gain should duck below 0.5, got ${ncsHot}`);
  assert.ok(gdOst < 0.5, `GD OST gain should duck below 0.5, got ${gdOst}`);
  assert.ok(mcCalm > 1.0, `Quiet Minecraft ambient gain should boost > 1.0, got ${mcCalm}`);
});

test('computeDirectPlaybackVolume applies calibrated headroom when leveling is on and raw volume when off', () => {
  const track = {
    category: 'Royalty-Free' as const,
    subgenre: 'Electronic',
    url: 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/test.mp3',
  };
  const leveled = computeDirectPlaybackVolume(0.55, false, track, true);
  const expected = perceptualVolumeGain(0.55) * OUTPUT_HEADROOM * getInitialTrackGain(track);
  assert.ok(Math.abs(leveled - expected) < 1e-6);
  assert.ok(leveled < 0.15, `Direct volume on loud Incompetech track must be safely trimmed, got ${leveled}`);

  assert.equal(computeDirectPlaybackVolume(0.55, true, track, true), 0);
  assert.equal(computeDirectPlaybackVolume(0.55, false, track, false), 0.55);
});

test('computeAdaptiveGainStep ducks quickly on loud drops, lifts gently on quiet passages, and ignores silence', () => {
  // Silence holds gain steady (no noise-floor pumping)
  assert.equal(computeAdaptiveGainStep(0.6, 0.0004), 0.6);

  // Hot track exceeding TARGET_RMS (e.g. 0.45 RMS) ducks fast
  const afterSpike = computeAdaptiveGainStep(1.0, 0.45);
  assert.ok(afterSpike < 0.75, `Expected rapid ducking on 0.45 RMS spike, got ${afterSpike}`);
  assert.ok(afterSpike >= MIN_ADAPTIVE_GAIN);

  // Quiet track below TARGET_RMS (e.g. 0.012 RMS) lifts smoothly
  const afterQuiet = computeAdaptiveGainStep(0.5, 0.012);
  assert.ok(afterQuiet > 0.5 && afterQuiet < 0.7, `Expected gentle swell on quiet passage, got ${afterQuiet}`);
  assert.ok(afterQuiet <= MAX_ADAPTIVE_GAIN);

  // Signal matching TARGET_RMS stays steady
  const steady = computeAdaptiveGainStep(0.5, TARGET_RMS);
  assert.ok(Math.abs(steady - 0.5) < 1e-6);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTimelineSegments,
  clampScenesToMaxDuration,
  createConnectedScene,
  formatTimecode,
  generateLocalStory,
  getProjectDuration,
  getSceneAtTime,
  getTransitionEffect,
  validateImportedProject,
} from './studioMath';
import { DEFAULT_CHARACTERS, MAX_PROJECT_DURATION } from './catalog';

test('formatTimecode formats seconds accurately with tenths', () => {
  assert.equal(formatTimecode(0), '00:00.0');
  assert.equal(formatTimecode(12.45), '00:12.4');
  assert.equal(formatTimecode(60), '01:00.0');
  assert.equal(formatTimecode(-5), '00:00.0');
});

test('clampScenesToMaxDuration strictly enforces 60s maximum', () => {
  const proj = generateLocalStory('Test Durasi', 60, 'city_day', DEFAULT_CHARACTERS);
  const inflated = proj.scenes.map((s) => ({ ...s, duration: 15 }));
  const clamped = clampScenesToMaxDuration(inflated, MAX_PROJECT_DURATION);
  const total = getProjectDuration(clamped);
  assert.ok(total <= MAX_PROJECT_DURATION, `Expected <= 60s, got ${total}`);
  assert.ok(clamped.every((s) => s.duration >= 2));
});

test('generateLocalStory creates connected scenes within target duration <= 60', () => {
  const proj = generateLocalStory('Misteri portal rahasia di sekolah', 45, 'night_mystery', DEFAULT_CHARACTERS);
  assert.equal(proj.source, 'local');
  assert.equal(proj.bgmMood, 'mystery');
  assert.ok(proj.scenes.length >= 4);
  assert.ok(getProjectDuration(proj.scenes) <= 60);
  // Every scene must have at least one actor
  assert.ok(proj.scenes.every((s) => s.actors.length > 0));
});

test('timeline segments and getSceneAtTime locate correct active scene', () => {
  const proj = generateLocalStory('Petualangan Obby', 30, 'sunset_obby', DEFAULT_CHARACTERS);
  const segments = buildTimelineSegments(proj.scenes);
  assert.equal(segments[0].start, 0);
  const mid = segments[1].start + 1;
  const hit = getSceneAtTime(proj.scenes, mid);
  assert.equal(hit.segment?.index, 1);
  assert.ok(hit.localTime >= 0.9 && hit.localTime <= 1.1);
});

test('createConnectedScene carries over actors and environment from previous scene', () => {
  const proj = generateLocalStory('Uji Koneksi', 24, 'forest_camp', DEFAULT_CHARACTERS);
  const prev = proj.scenes[0];
  const next = createConnectedScene(prev, DEFAULT_CHARACTERS, 10);
  assert.equal(next.environment, prev.environment);
  assert.equal(next.actors.length, prev.actors.length);
  assert.equal(next.actors[0].characterId, prev.actors[0].characterId);
  assert.ok(next.duration <= 10);
});

test('getTransitionEffect fades smoothly near edges and is zero in the middle', () => {
  const start = getTransitionEffect('fade', 0, 6);
  const middle = getTransitionEffect('fade', 3, 6);
  const cut = getTransitionEffect('cut', 0, 6);
  assert.ok(start.fadeAlpha > 0.9);
  assert.equal(middle.fadeAlpha, 0);
  assert.equal(cut.fadeAlpha, 0);
});

test('validateImportedProject rejects invalid payloads and clamps valid ones', () => {
  assert.equal(validateImportedProject(null), null);
  assert.equal(validateImportedProject({ title: 'Kosong', scenes: [] }), null);
  const valid = validateImportedProject({
    title: 'Proyek Impor',
    aspectRatio: '9:16',
    scenes: [
      { title: 'A1', duration: 30, actors: [], props: [] },
      { title: 'A2', duration: 30, actors: [], props: [] },
      { title: 'A3', duration: 30, actors: [], props: [] },
    ],
  });
  assert.ok(valid);
  assert.equal(valid.aspectRatio, '9:16');
  assert.ok(getProjectDuration(valid.scenes) <= 60);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { createProgress, formatTime } = require('../app/js/progress.js');

function setup() {
  const data = {};
  return createProgress({ getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } }, { server: 's', username: 'u' });
}

test('continues a video, but starts again when it has just begun or is finished', () => {
  const progress = setup();
  progress.save('movie:1', 600000, 6000000, 1);
  progress.save('movie:2', 10000, 6000000, 1);
  progress.save('movie:3', 5900000, 6000000, 1);
  assert.deepEqual(['1', '2', '3', '4'].map((id) => progress.resumeAt('movie:' + id)), [600000, 0, 0, 0]);
  assert.equal(progress.isDone('movie:3'), true);
});

test('a series opens on the last episode, or the next one when that is finished', () => {
  const progress = setup();
  const episodes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(progress.nextEpisode(episodes), 0);
  progress.save('episode:a', 100, 100, 1);
  assert.equal(progress.nextEpisode(episodes), 1);
  progress.save('episode:b', 50, 100, 2);
  assert.equal(progress.nextEpisode(episodes), 1);
  progress.save('episode:c', 100, 100, 3);
  assert.equal(progress.nextEpisode(episodes), 2);
});

test('shows times', () => {
  assert.deepEqual([5000, 65000, 3725000].map(formatTime), ['0:05', '1:05', '1:02:05']);
});

test('a movie cover shows where it stopped, or that it was watched', () => {
  const progress = setup();
  progress.save('movie:1', 600000, 6000000, 1);
  progress.save('movie:2', 10000, 6000000, 1);
  progress.save('movie:3', 6000000, 6000000, 1);
  assert.deepEqual([progress.stoppedAt('movies', '1').position, progress.stoppedAt('movies', '1').fraction], [600000, 0.1]);
  assert.equal(progress.stoppedAt('movies', '2'), null);
  assert.equal(progress.stoppedAt('movies', '3').done, true);
  assert.equal(progress.stoppedAt('movies', '4'), null);
});

test('a series cover shows the episode to continue', () => {
  const progress = setup();
  const episodes = [{ id: 'a', season: 1, number: 1 }, { id: 'b', season: 2, number: 1 }];
  progress.saveSeries({ id: '9' }, episodes);
  assert.equal(progress.stoppedAt('series', '9'), null);
  progress.save('episode:a', 60000, 120000, 1);
  progress.saveSeries({ id: '9' }, episodes);
  const first = progress.stoppedAt('series', '9');
  assert.deepEqual([first.season, first.number, first.position, first.fraction], [1, 1, 60000, 0.5]);
  progress.save('episode:a', 120000, 120000, 2);
  progress.saveSeries({ id: '9' }, episodes);
  const next = progress.stoppedAt('series', '9');
  assert.deepEqual([next.season, next.number, next.position, next.done], [2, 1, 0, false]);
});

test('continue watching lists unfinished movies and series, newest first', () => {
  const progress = setup();
  const episodes = [{ id: 'a', season: 1, number: 1 }, { id: 'b', season: 1, number: 2 }];
  progress.save('movie:1', 600000, 6000000, 1, { name: 'Film', logo: 'f.png', extension: 'mkv' });
  progress.save('movie:2', 6000000, 6000000, 2, { name: 'Finished' });
  progress.save('movie:3', 5000, 6000000, 3, { name: 'Just opened' });
  progress.save('episode:a', 120000, 120000, 4);
  progress.saveSeries({ id: '9', name: 'Show' }, episodes);
  assert.deepEqual(progress.unfinished().map((item) => [item.type, item.id, item.name]), [['series', '9', 'Show'], ['movies', '1', 'Film']]);
  assert.equal(progress.unfinished()[1].extension, 'mkv');
  progress.save('episode:b', 120000, 120000, 5);
  progress.saveSeries({ id: '9', name: 'Show' }, episodes);
  assert.deepEqual(progress.unfinished().map((item) => item.id), ['1']);
});

test('a hidden video comes back when it is played again', () => {
  const progress = setup();
  const episodes = [{ id: 'a', season: 1, number: 1 }];
  const film = { name: 'Film' };
  progress.save('movie:1', 600000, 6000000, 1, film);
  progress.save('episode:a', 60000, 120000, 1);
  progress.saveSeries({ id: '9' }, episodes);
  progress.hide('movies', '1');
  progress.hide('series', '9');
  progress.saveSeries({ id: '9' }, episodes);
  assert.deepEqual(progress.unfinished(), []);
  assert.equal(progress.resumeAt('movie:1'), 600000);
  progress.save('movie:1', 700000, 6000000, 2, film);
  progress.save('episode:a', 70000, 120000, 2);
  progress.saveSeries({ id: '9' }, episodes);
  assert.equal(progress.unfinished().length, 2);
});

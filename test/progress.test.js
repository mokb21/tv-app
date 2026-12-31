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
  progress.saveSeries('9', episodes, 1);
  assert.equal(progress.stoppedAt('series', '9'), null);
  progress.save('episode:a', 60000, 120000, 1);
  progress.saveSeries('9', episodes, 1);
  const first = progress.stoppedAt('series', '9');
  assert.deepEqual([first.season, first.number, first.position, first.fraction], [1, 1, 60000, 0.5]);
  progress.save('episode:a', 120000, 120000, 2);
  progress.saveSeries('9', episodes, 2);
  const next = progress.stoppedAt('series', '9');
  assert.deepEqual([next.season, next.number, next.position, next.done], [2, 1, 0, false]);
});

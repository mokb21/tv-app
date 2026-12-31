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

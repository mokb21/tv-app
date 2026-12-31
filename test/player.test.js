const test = require('node:test');
const assert = require('node:assert/strict');
const { createPlayer, avplayBackend } = require('../app/js/player.js');

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const opened = [];
  const states = [];
  const backend = { open: (url, events, startAt) => opened.push({ url, startAt, ...events }), close() {}, pause() {}, resume() {}, seek() {} };
  const player = createPlayer(backend, (state) => states.push(state));
  return { player, opened, states, latest: () => opened[opened.length - 1], tick: (ms) => t.mock.timers.tick(ms) };
}

test('tries the other format, then gives up after four failures', (t) => {
  const s = setup(t);
  s.player.play(['a.m3u8', 'a.ts']);
  for (let i = 0; i < 4; i++) { s.latest().onFail(); s.tick(1500); }
  assert.deepEqual(s.opened.map((o) => o.url), ['a.m3u8', 'a.ts', 'a.m3u8', 'a.ts']);
  assert.equal(s.states.at(-1), 'error');
});

test('a channel that drops after playing reconnects with the same format', (t) => {
  const s = setup(t);
  s.player.play(['a.m3u8', 'a.ts']);
  for (let i = 0; i < 6; i++) { s.latest().onPlaying(); s.tick(20000); s.latest().onFail(); s.tick(1500); }
  assert.equal(s.opened.length, 7);
  assert.ok(s.opened.every((o) => o.url === 'a.m3u8'));
});

test('a stream that never starts or freezes counts as failed', (t) => {
  const s = setup(t);
  s.player.play(['a']);
  s.tick(15000);
  assert.equal(s.states.at(-1), 'retrying');
  s.tick(1500);
  s.latest().onPlaying();
  s.latest().onBuffering();
  s.tick(15000);
  assert.equal(s.states.at(-1), 'retrying');
});

test('late events from the previous channel are ignored', (t) => {
  const s = setup(t);
  s.player.play(['a']);
  const old = s.latest();
  s.player.play(['b']);
  old.onFail();
  old.onPlaying();
  assert.equal(s.states.at(-1), 'loading');
  s.player.stop();
  s.tick(60000);
  assert.equal(s.opened.length, 2);
});

test('Samsung player calls run in the documented order', () => {
  const calls = [];
  const avplay = new Proxy({}, { get: (_, name) => (...args) => { calls.push(name); if (name === 'prepareAsync') args[0](); } });
  global.document = { createElement: () => ({}) };
  let playing = 0;
  avplayBackend(avplay, { appendChild() {} }).open('u', { onPlaying: () => playing++, onFail: assert.fail, onBuffering() {} });
  delete global.document;
  assert.deepEqual(calls, ['open', 'setListener', 'setDisplayRect', 'setDisplayMethod', 'prepareAsync', 'play']);
  assert.equal(playing, 1);
});

test('a video ends, but a live channel that ends reconnects', (t) => {
  const s = setup(t);
  s.player.play(['film'], { startAt: () => 0 });
  s.latest().onPlaying();
  s.latest().onEnded();
  assert.equal(s.states.at(-1), 'ended');
  s.player.play(['live']);
  s.latest().onEnded();
  assert.equal(s.states.at(-1), 'retrying');
});

test('a video that drops continues from where it was', (t) => {
  const s = setup(t);
  let position = 0;
  s.player.play(['film'], { startAt: () => position });
  s.latest().onPlaying();
  position = 90000;
  s.latest().onFail();
  s.tick(1500);
  assert.equal(s.latest().startAt, 90000);
});

test('a paused video is never treated as frozen', (t) => {
  const s = setup(t);
  s.player.play(['film'], { startAt: () => 0 });
  s.latest().onPlaying();
  s.player.pause();
  s.latest().onBuffering();
  s.tick(600000);
  assert.equal(s.opened.length, 1);
  assert.equal(s.states.at(-1), 'playing');
});

test('the Samsung player moves to the saved position before it plays', () => {
  const calls = [];
  const avplay = new Proxy({}, { get: (_, name) => (...args) => { calls.push(name); if (name === 'prepareAsync') args[0](); if (name === 'seekTo') args[1](); } });
  global.document = { createElement: () => ({}) };
  avplayBackend(avplay, { appendChild() {} }).open('u', { onPlaying() {}, onFail: assert.fail, onBuffering() {}, onEnded() {} }, 5000);
  delete global.document;
  assert.deepEqual(calls.slice(-3), ['prepareAsync', 'seekTo', 'play']);
});

test('the Samsung player lists audio and subtitle tracks and uses the preview window', () => {
  const calls = [];
  const info = [{ index: 0, type: 'VIDEO', extra_info: '{}' }, { index: 1, type: 'AUDIO', extra_info: '{"language":"eng"}' }, { index: 2, type: 'TEXT', extra_info: '{"track_lang":""}' }, { index: 3, type: 'TEXT', extra_info: 'broken' }];
  const avplay = new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return name === 'getTotalTrackInfo' ? info : undefined; } });
  global.document = { createElement: () => ({}) };
  const backend = avplayBackend(avplay, { appendChild() {} });
  delete global.document;
  assert.deepEqual(backend.tracks(), [{ type: 'audio', index: 1, language: 'eng' }, { type: 'subtitle', index: 2, language: '' }, { type: 'subtitle', index: 3, language: '' }]);
  backend.setWindow(10, 20, 500, 281);
  backend.open('u', { onPlaying() {}, onFail: assert.fail, onBuffering() {}, onEnded() {}, onSubtitle() {} }, 0);
  assert.deepEqual(calls.filter(([name]) => name === 'setDisplayRect').at(-1), ['setDisplayRect', 10, 20, 500, 281]);
  backend.selectSubtitle(2);
  assert.deepEqual(calls.slice(-2), [['setSilentSubtitle', false], ['setSelectTrack', 'TEXT', 2]]);
  backend.selectSubtitle(null);
  assert.deepEqual(calls.at(-1), ['setSilentSubtitle', true]);
});

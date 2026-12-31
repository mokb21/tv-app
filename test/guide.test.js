const test = require('node:test');
const assert = require('node:assert/strict');
const { createGuide } = require('../app/js/guide.js');

const news = { title: 'News', start: 0, end: 100 };
const film = { title: 'Film', start: 100, end: 200 };

function setup(programmes) {
  let calls = 0;
  const guide = createGuide({ guide: async () => { calls++; if (programmes instanceof Error) throw programmes; return programmes; } });
  return { guide, calls: () => calls };
}

test('gives the current programme and the next one, and asks once', async () => {
  const s = setup([film, news]);
  assert.deepEqual(await s.guide.nowAndNext({ id: '1' }, 50), { now: news, next: film });
  assert.deepEqual(await s.guide.nowAndNext({ id: '1' }, 150), { now: film, next: undefined });
  assert.equal(s.calls(), 1);
});

test('shows nothing when the server has no guide', async () => {
  const none = setup([]);
  assert.equal(await none.guide.nowAndNext({ id: '1' }, 50), null);
  assert.equal(await none.guide.nowAndNext({ id: '2', hasGuide: false }, 50), null);
  assert.equal(none.calls(), 1);
  assert.equal(await setup(new Error('offline')).guide.nowAndNext({ id: '1' }, 50), null);
  assert.equal(await setup([news]).guide.nowAndNext({ id: '1' }, 500), null);
});

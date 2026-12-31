const test = require('node:test');
const assert = require('node:assert/strict');
const { createSleepTimer } = require('../app/js/sleep.js');

test('warns once in the last minute, ends once, then is off', () => {
  const timer = createSleepTimer();
  const minute = 60000;
  assert.equal(timer.check(0), '');
  timer.set(15, 0);
  assert.deepEqual([timer.minutesLeft(0), timer.minutesLeft(13.5 * minute)], [15, 2]);
  assert.deepEqual([13, 14, 14.5, 15, 16].map((at) => timer.check(at * minute)), ['', 'warn', '', 'end', '']);
  assert.deepEqual([timer.minutes(), timer.minutesLeft(0)], [0, 0]);
});

test('can be changed or turned off while it runs', () => {
  const timer = createSleepTimer();
  timer.set(15, 0);
  timer.set(30, 60000);
  assert.equal(timer.check(16 * 60000), '');
  timer.set(0, 0);
  assert.equal(timer.check(99 * 60000), '');
});

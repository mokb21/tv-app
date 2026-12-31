const test = require('node:test');
const assert = require('node:assert/strict');
const { createLock } = require('../app/js/lock.js');

function memoryStorage() {
  const data = {};
  return { getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } };
}

test('without a timer nothing is ever locked', () => {
  const lock = createLock(memoryStorage());
  assert.equal(lock.tick(100000), 0);
  assert.equal(lock.isLocked(), false);
  lock.setPin('1234');
  lock.start(0);
  lock.tick(100000);
  assert.equal(lock.isLocked(), false);
});

test('warns at 5 minutes and 1 minute, then locks', () => {
  const lock = createLock(memoryStorage());
  lock.setPin('1234');
  lock.start(30);
  const warnings = [];
  for (let second = 10; second <= 1800; second += 10) {
    const warning = lock.tick(10);
    if (warning) warnings.push([second, warning]);
  }
  assert.deepEqual(warnings, [[1500, 5], [1740, 1]]);
  assert.equal(lock.isLocked(), true);
});

test('closing the app does not reset the time, a new start does', () => {
  const storage = memoryStorage();
  const lock = createLock(storage);
  lock.setPin('1234');
  lock.start(30);
  lock.tick(1000);
  const reopened = createLock(storage);
  reopened.tick(800);
  assert.equal(createLock(storage).isLocked(), true);
  assert.deepEqual([reopened.isPin('0000'), reopened.isPin('1234')], [false, true]);
  reopened.start(reopened.minutes());
  assert.equal(createLock(storage).isLocked(), false);
});

test('a locked app stays locked until the PIN starts it again', () => {
  const storage = memoryStorage();
  const lock = createLock(storage);
  lock.lock();
  assert.equal(lock.isLocked(), false, 'no PIN, no lock');
  lock.setPin('1234');
  lock.askAtStart(true);
  lock.lock();
  const reopened = createLock(storage);
  assert.deepEqual([reopened.isLocked(), reopened.isTimeUp(), reopened.asksAtStart()], [true, false, true]);
  reopened.start(reopened.minutes());
  assert.deepEqual([reopened.isLocked(), reopened.asksAtStart()], [false, true]);
});

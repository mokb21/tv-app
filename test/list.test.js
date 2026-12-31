const test = require('node:test');
const assert = require('node:assert/strict');
const { gridStep, step, windowTop } = require('../app/js/list.js');

test('single steps wrap around and page jumps stop at the ends', () => {
  assert.equal(step(0, -1, 5), 4);
  assert.equal(step(4, 1, 5), 0);
  assert.equal(step(2, 10, 5), 4);
  assert.equal(step(0, 1, 0), 0);
});

test('the window follows the selected row', () => {
  assert.equal(windowTop(0, 10, 10, 50), 1);
  assert.equal(windowTop(20, 5, 10, 50), 5);
  assert.equal(windowTop(0, 49, 10, 50), 40);
  assert.equal(windowTop(0, 2, 10, 3), 0);
});

test('the poster grid moves by row and stops at the edges', () => {
  assert.equal(gridStep(2, -5, 12, 5), 2);
  assert.equal(gridStep(7, -10, 12, 5), 2);
  assert.equal(gridStep(8, 5, 12, 5), 11);
  assert.equal(gridStep(11, 5, 12, 5), 11);
  assert.equal(gridStep(11, 1, 12, 5), 11);
  assert.equal(gridStep(0, -1, 12, 5), 0);
});

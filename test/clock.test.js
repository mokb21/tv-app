const test = require('node:test');
const assert = require('node:assert/strict');
const { formatClock } = require('../app/js/clock.js');

test('shows the time in 24-hour and 12-hour style', () => {
  const show = (hours, minutes, twelveHours) => formatClock(new Date(2026, 0, 1, hours, minutes), twelveHours, 'AM', 'PM');
  assert.deepEqual([show(0, 5), show(9, 30), show(21, 30)], ['0:05', '9:30', '21:30']);
  assert.deepEqual([show(0, 5, true), show(9, 30, true), show(12, 0, true), show(21, 30, true)], ['12:05 AM', '9:30 AM', '12:00 PM', '9:30 PM']);
});

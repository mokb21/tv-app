const test = require('node:test');
const assert = require('node:assert/strict');
const { daysLeft, formatClock, formatDate } = require('../app/js/clock.js');

test('shows the time in 24-hour and 12-hour style', () => {
  const show = (hours, minutes, twelveHours) => formatClock(new Date(2026, 0, 1, hours, minutes), twelveHours, 'AM', 'PM');
  assert.deepEqual([show(0, 5), show(9, 30), show(21, 30)], ['0:05', '9:30', '21:30']);
  assert.deepEqual([show(0, 5, true), show(9, 30, true), show(12, 0, true), show(21, 30, true)], ['12:05 AM', '9:30 AM', '12:00 PM', '9:30 PM']);
});

test('counts the days left, never below zero', () => {
  const now = Date.UTC(2026, 0, 1);
  const hour = 3600000;
  assert.deepEqual([daysLeft(now + 45 * 24 * hour, now), daysLeft(now + hour, now), daysLeft(now, now), daysLeft(now - hour, now)], [45, 1, 0, 0]);
  assert.equal(formatDate(new Date(2027, 4, 3)), '3/5/2027');
});

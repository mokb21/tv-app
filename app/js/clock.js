(function (root) {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;

  function formatClock(date, twelveHours, am, pm) {
    var hours = date.getHours();
    var minutes = ('0' + date.getMinutes()).slice(-2);
    if (!twelveHours) return hours + ':' + minutes;
    return (hours % 12 || 12) + ':' + minutes + ' ' + (hours < 12 ? am : pm);
  }

  function formatDate(date) {
    return date.getDate() + '/' + (date.getMonth() + 1) + '/' + date.getFullYear();
  }

  function daysLeft(endsAt, now) {
    return Math.max(0, Math.ceil((endsAt - now) / DAY_MS));
  }

  var exported = { formatClock: formatClock, formatDate: formatDate, daysLeft: daysLeft };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Clock = exported;
})(this);

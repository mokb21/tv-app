(function (root) {
  'use strict';

  function formatClock(date, twelveHours, am, pm) {
    var hours = date.getHours();
    var minutes = ('0' + date.getMinutes()).slice(-2);
    if (!twelveHours) return hours + ':' + minutes;
    return (hours % 12 || 12) + ':' + minutes + ' ' + (hours < 12 ? am : pm);
  }

  var exported = { formatClock: formatClock };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Clock = exported;
})(this);

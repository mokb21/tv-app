(function (root) {
  'use strict';

  var MINUTE_MS = 60000;

  function createSleepTimer() {
    var minutes = 0;
    var endsAt = 0;
    var warned = false;

    return {
      minutes: function () { return minutes; },
      minutesLeft: function (now) { return minutes ? Math.max(1, Math.ceil((endsAt - now) / MINUTE_MS)) : 0; },
      set: function (next, now) {
        minutes = next;
        endsAt = now + next * MINUTE_MS;
        warned = false;
      },
      check: function (now) {
        if (!minutes) return '';
        if (now >= endsAt) {
          minutes = 0;
          return 'end';
        }
        if (warned || endsAt - now > MINUTE_MS) return '';
        warned = true;
        return 'warn';
      }
    };
  }

  var exported = { createSleepTimer: createSleepTimer };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Sleep = exported;
})(this);

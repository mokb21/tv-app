(function (root) {
  'use strict';

  var KEY = 'lock';

  function createLock(storage) {
    var state = read();

    function read() {
      try { return JSON.parse(storage.getItem(KEY)) || {}; } catch (e) { return {}; }
    }

    function write() { storage.setItem(KEY, JSON.stringify(state)); }

    function secondsLeft() {
      return state.minutes ? Math.max(0, state.minutes * 60 - (state.used || 0)) : Infinity;
    }

    return {
      hasPin: function () { return !!state.pin; },
      isPin: function (pin) { return pin === state.pin; },
      setPin: function (pin) {
        state.pin = pin;
        write();
      },
      minutes: function () { return state.minutes || 0; },
      start: function (minutes) {
        state.minutes = minutes;
        state.used = 0;
        state.locked = false;
        write();
      },
      asksAtStart: function () { return !!state.atStart; },
      askAtStart: function (on) {
        state.atStart = on;
        write();
      },
      lock: function () {
        state.locked = true;
        write();
      },
      isTimeUp: function () { return secondsLeft() === 0; },
      isLocked: function () { return !!state.pin && (!!state.locked || secondsLeft() === 0); },
      // Returns the minutes left when a warning is due.
      tick: function (seconds) {
        if (!state.minutes) return 0;
        var before = secondsLeft();
        state.used = (state.used || 0) + seconds;
        write();
        var after = secondsLeft();
        return [1, 5].filter(function (minutes) { return before > minutes * 60 && after <= minutes * 60 && after > 0; })[0] || 0;
      }
    };
  }

  var exported = { createLock: createLock };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Lock = exported;
})(this);

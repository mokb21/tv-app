(function (root) {
  'use strict';

  var KEEP_MS = 10 * 60 * 1000;

  // Most channels have no TV guide. Then the answer is null and nothing is shown.
  function createGuide(client) {
    var answers = {};

    function load(channel, now) {
      var known = answers[channel.id];
      if (known && now - known.at < KEEP_MS) return known.programmes;
      var programmes = client.guide(channel).catch(function () { return []; });
      answers[channel.id] = { at: now, programmes: programmes };
      return programmes;
    }

    return {
      nowAndNext: function (channel, now) {
        if (channel.hasGuide === false) return Promise.resolve(null);
        return load(channel, now).then(function (programmes) {
          var current = programmes.filter(function (programme) { return programme.start <= now && programme.end > now; })[0];
          var next = programmes.filter(function (programme) { return programme.start > now; }).sort(function (a, b) { return a.start - b.start; })[0];
          return current || next ? { now: current, next: next } : null;
        });
      }
    };
  }

  var exported = { createGuide: createGuide };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Guide = exported;
})(this);

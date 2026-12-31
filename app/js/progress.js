(function (root) {
  'use strict';

  var MAX_ENTRIES = 300;
  var MIN_POSITION_MS = 30000;
  var DONE_FRACTION = 0.95;

  function createProgress(storage, account) {
    var key = 'progress:' + account.server + '|' + account.username;
    var entries = read();

    function read() {
      try { return JSON.parse(storage.getItem(key)) || {}; } catch (e) { return {}; }
    }

    function dropOldest() {
      var ids = Object.keys(entries);
      if (ids.length <= MAX_ENTRIES) return;
      ids.sort(function (a, b) { return entries[a].at - entries[b].at; });
      delete entries[ids[0]];
    }

    return {
      save: function (id, position, duration, now) {
        if (!duration) return;
        entries[id] = { position: Math.floor(position), duration: Math.floor(duration), at: now };
        dropOldest();
        storage.setItem(key, JSON.stringify(entries));
      },
      isDone: function (id) {
        var entry = entries[id];
        return !!entry && entry.position >= entry.duration * DONE_FRACTION;
      },
      fraction: function (id) {
        var entry = entries[id];
        return entry ? Math.min(1, entry.position / entry.duration) : 0;
      },
      resumeAt: function (id) {
        var entry = entries[id];
        return !entry || this.isDone(id) || entry.position < MIN_POSITION_MS ? 0 : entry.position;
      },
      nextEpisode: function (episodes) {
        var latest = -1;
        episodes.forEach(function (episode, index) {
          var entry = entries['episode:' + episode.id];
          if (entry && (latest === -1 || entry.at >= entries['episode:' + episodes[latest].id].at)) latest = index;
        });
        if (latest === -1) return 0;
        return this.isDone('episode:' + episodes[latest].id) && latest + 1 < episodes.length ? latest + 1 : latest;
      }
    };
  }

  function formatTime(milliseconds) {
    var seconds = Math.max(0, Math.floor(milliseconds / 1000));
    var pad = function (number) { return ('0' + number).slice(-2); };
    var hours = Math.floor(seconds / 3600);
    return (hours ? hours + ':' + pad(Math.floor(seconds / 60) % 60) : Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
  }

  var exported = { createProgress: createProgress, formatTime: formatTime };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Progress = exported;
})(this);

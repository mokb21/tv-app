(function (root) {
  'use strict';

  var MAX_FAILURES = 4;
  var RETRY_DELAY_MS = 1500;
  var STALL_MS = 15000;
  var STABLE_MS = 10000;

  // Backends only open and close a URL. Retries, format fallback and stall detection live here.
  function createPlayer(backend, onState, onSubtitle) {
    var session = 0;
    var timer = null;
    var paused = false;

    function schedule(callback, delay) {
      clearTimeout(timer);
      timer = setTimeout(callback, delay);
    }

    function stop() {
      session++;
      paused = false;
      clearTimeout(timer);
      backend.close();
    }

    function play(urls, file) {
      stop();
      var current = session;
      var failures = 0;
      var urlIndex = 0;

      function start() {
        var attemptDone = false;
        var playingSince = 0;

        function guard(callback) {
          return function (first, second) {
            if (current === session && !attemptDone) callback(first, second);
          };
        }

        var fail = guard(function () {
          attemptDone = true;
          backend.close();
          if (playingSince && Date.now() - playingSince >= STABLE_MS) failures = 0;
          failures++;
          if (!playingSince) urlIndex = (urlIndex + 1) % urls.length;
          if (failures >= MAX_FAILURES) {
            clearTimeout(timer);
            onState('error');
            return;
          }
          onState('retrying');
          schedule(start, RETRY_DELAY_MS);
        });

        schedule(fail, STALL_MS);
        backend.open(urls[urlIndex], {
          onPlaying: guard(function () {
            clearTimeout(timer);
            if (paused) return;
            playingSince = playingSince || Date.now();
            onState('playing');
          }),
          onBuffering: guard(function () {
            if (paused) return;
            schedule(fail, STALL_MS);
            onState('loading');
          }),
          onEnded: guard(function () {
            if (!file) return fail();
            stop();
            onState('ended');
          }),
          onSubtitle: guard(function (text, duration) { if (onSubtitle) onSubtitle(text, duration); }),
          onFail: fail
        }, file ? file.startAt() : 0);
      }

      onState('loading');
      start();
    }

    return {
      play: play,
      stop: stop,
      pause: function () {
        paused = true;
        clearTimeout(timer);
        backend.pause();
      },
      resume: function () {
        paused = false;
        backend.resume();
      },
      seek: function (position) { backend.seek(position); },
      time: function () { return backend.time(); }
    };
  }

  function avplayBackend(avplay, container) {
    var object = document.createElement('object');
    object.type = 'application/avplayer';
    container.appendChild(object);
    var area = [0, 0, 1920, 1080];
    var TYPES = { AUDIO: 'audio', TEXT: 'subtitle' };

    function close() {
      try { avplay.stop(); } catch (e) { /* nothing was playing */ }
      try { avplay.close(); } catch (e) { /* nothing was open */ }
    }

    function attempt(action) {
      try { return action(); } catch (e) { return null; }
    }

    return {
      open: function (url, events, startAt) {
        var started = false;

        function begin() {
          try {
            avplay.play();
            started = true;
            events.onPlaying();
          } catch (e) {
            events.onFail();
          }
        }

        try {
          avplay.open(url);
          avplay.setListener({
            onbufferingstart: function () { if (started) events.onBuffering(); },
            onbufferingcomplete: function () { if (started) events.onPlaying(); },
            onsubtitlechange: function (duration, text) { events.onSubtitle(text, Number(duration)); },
            onstreamcompleted: events.onEnded,
            onerror: events.onFail
          });
          avplay.setDisplayRect.apply(avplay, area);
          avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
          avplay.prepareAsync(function () {
            if (!startAt) return begin();
            try { avplay.seekTo(startAt, begin, begin); } catch (e) { begin(); }
          }, events.onFail);
        } catch (e) {
          events.onFail();
        }
      },
      pause: function () { attempt(function () { avplay.pause(); }); },
      resume: function () { attempt(function () { avplay.play(); }); },
      seek: function (position) { attempt(function () { avplay.seekTo(position); }); },
      time: function () {
        return attempt(function () { return { position: avplay.getCurrentTime(), duration: avplay.getDuration() }; });
      },
      setWindow: function (left, top, width, height) {
        area = [left, top, width, height];
        attempt(function () { avplay.setDisplayRect.apply(avplay, area); });
      },
      tracks: function () {
        var tracks = attempt(function () { return avplay.getTotalTrackInfo(); }) || [];
        return tracks.filter(function (track) { return TYPES[track.type]; }).map(function (track) {
          var extra = attempt(function () { return JSON.parse(track.extra_info); }) || {};
          return { type: TYPES[track.type], index: Number(track.index), language: extra.language || extra.track_lang || '' };
        });
      },
      selectAudio: function (index) { attempt(function () { avplay.setSelectTrack('AUDIO', index); }); },
      selectSubtitle: function (index) {
        attempt(function () { avplay.setSilentSubtitle(index === null); });
        if (index !== null) attempt(function () { avplay.setSelectTrack('TEXT', index); });
      },
      close: close
    };
  }

  function html5Backend(container) {
    var video = null;

    function close() {
      if (!video) return;
      video.onloadedmetadata = video.onplaying = video.onwaiting = video.onended = video.onerror = null;
      video.removeAttribute('src');
      video.load();
      container.removeChild(video);
      video = null;
    }

    return {
      open: function (url, events, startAt) {
        close();
        video = document.createElement('video');
        video.onplaying = events.onPlaying;
        video.onwaiting = events.onBuffering;
        video.onended = events.onEnded;
        video.onloadedmetadata = function () { if (startAt) video.currentTime = startAt / 1000; };
        video.onerror = events.onFail;
        container.appendChild(video);
        video.src = url;
        var started = video.play();
        if (started && started.catch) started.catch(function () { /* onerror reports it */ });
      },
      pause: function () { if (video) video.pause(); },
      resume: function () { if (video) video.play(); },
      seek: function (position) { if (video) video.currentTime = position / 1000; },
      time: function () { return video && video.duration ? { position: video.currentTime * 1000, duration: video.duration * 1000 } : null; },
      setWindow: function () { /* the container has the right size */ },
      tracks: function () { return []; },
      selectAudio: function () {},
      selectSubtitle: function () {},
      close: close
    };
  }

  var exported = { createPlayer: createPlayer, avplayBackend: avplayBackend, html5Backend: html5Backend };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Player = exported;
})(this);

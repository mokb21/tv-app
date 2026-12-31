(function (root) {
  'use strict';

  var MAX_FAILURES = 4;
  var RETRY_DELAY_MS = 1500;
  var STALL_MS = 15000;
  var STABLE_MS = 10000;

  // Backends only open and close a URL. Retries, format fallback and stall detection live here.
  function createPlayer(backend, onState) {
    var session = 0;
    var timer = null;

    function schedule(callback, delay) {
      clearTimeout(timer);
      timer = setTimeout(callback, delay);
    }

    function stop() {
      session++;
      clearTimeout(timer);
      backend.close();
    }

    function play(urls) {
      stop();
      var current = session;
      var failures = 0;
      var urlIndex = 0;

      function start() {
        var attemptDone = false;
        var playingSince = 0;

        function guard(callback) {
          return function () {
            if (current === session && !attemptDone) callback();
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
            playingSince = playingSince || Date.now();
            onState('playing');
          }),
          onBuffering: guard(function () {
            schedule(fail, STALL_MS);
            onState('loading');
          }),
          onFail: fail
        });
      }

      onState('loading');
      start();
    }

    return { play: play, stop: stop };
  }

  function avplayBackend(avplay, container) {
    var object = document.createElement('object');
    object.type = 'application/avplayer';
    container.appendChild(object);

    function close() {
      try { avplay.stop(); } catch (e) { /* nothing was playing */ }
      try { avplay.close(); } catch (e) { /* nothing was open */ }
    }

    return {
      open: function (url, events) {
        var started = false;
        try {
          avplay.open(url);
          avplay.setListener({
            onbufferingstart: function () { if (started) events.onBuffering(); },
            onbufferingcomplete: function () { if (started) events.onPlaying(); },
            onstreamcompleted: events.onFail,
            onerror: events.onFail
          });
          avplay.setDisplayRect(0, 0, 1920, 1080);
          avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
          avplay.prepareAsync(function () {
            try {
              avplay.play();
              started = true;
              events.onPlaying();
            } catch (e) {
              events.onFail();
            }
          }, events.onFail);
        } catch (e) {
          events.onFail();
        }
      },
      close: close
    };
  }

  function html5Backend(container) {
    var video = null;

    function close() {
      if (!video) return;
      video.onplaying = video.onwaiting = video.onended = video.onerror = null;
      video.removeAttribute('src');
      video.load();
      container.removeChild(video);
      video = null;
    }

    return {
      open: function (url, events) {
        close();
        video = document.createElement('video');
        video.onplaying = events.onPlaying;
        video.onwaiting = events.onBuffering;
        video.onended = events.onFail;
        video.onerror = events.onFail;
        container.appendChild(video);
        video.src = url;
        var started = video.play();
        if (started && started.catch) started.catch(function () { /* onerror reports it */ });
      },
      close: close
    };
  }

  var exported = { createPlayer: createPlayer, avplayBackend: avplayBackend, html5Backend: html5Backend };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Player = exported;
})(this);

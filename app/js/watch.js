(function () {
  'use strict';

  var BAR_MS = 5000;
  var ZAP_DELAY_MS = 350;
  var SEEK_DELAY_MS = 600;
  var TICK_MS = 1000;
  var FAILED_TEXTS = { live: 'channelFailed', radio: 'radioFailed', movies: 'videoFailed', series: 'videoFailed' };
  var SAVE_EVERY_TICKS = 10;
  var TRACK_ROWS = 8;

  Screens.watch = function (app) {
    var $ = Ui.$;
    var player = app.stage;
    var listener = { onState: onState, onSubtitle: showSubtitle };
    var source;
    var state;
    var paused = false;
    var position = 0;
    var duration = 0;
    var seekTarget = null;
    var seekPresses = 0;
    var seekDirection = 0;
    var ticks = 0;
    var ticker = null;
    var tracks = [];
    var audio = null;
    var subtitle = null;
    var tracksReady = false;
    var trackList = List.createList($('track-list'), TRACK_ROWS, function (row, choice) {
      Ui.name(row, choice.text);
      Ui.child(row, 'value', choice.isChosen() ? '✓' : '');
    });

    function start() {
      paused = false;
      if (source.live) {
        source.started();
        player.play(source.urls(), listener);
      } else {
        player.play(source.urls(), { onState: onState, onSubtitle: showSubtitle, file: { startAt: function () { return position; } } });
      }
    }

    function onState(next) {
      if (next === 'ended') return finish();
      state = next;
      if (state === 'retrying') tracksReady = false;
      if (state === 'playing' && !source.live && !tracksReady) readTracks();
      var failed = state === 'error';
      $('player-status').className = (state === 'playing' ? '' : 'visible') + (failed ? ' error' : '');
      $('player-text').textContent = failed ? app.t(FAILED_TEXTS[source.type]) : state === 'retrying' ? app.t('reconnecting') : '';
      $('watch').classList.toggle('no-video', failed || state === 'retrying');
      $('watch').classList.toggle('is-playing', state === 'playing');
      $('player-status').setAttribute('data-state', state);
    }

    // Runs again after a reconnect, because the TV forgets the choice.
    function readTracks() {
      tracksReady = true;
      tracks = player.tracks();
      if (audio !== null) player.selectAudio(audio);
      player.selectSubtitle(subtitle);
      $('tracks-hint').classList.toggle('visible', trackChoices().length > 0);
    }

    function trackChoices() {
      var sounds = tracks.filter(function (track) { return track.type === 'audio'; });
      var texts = tracks.filter(function (track) { return track.type === 'subtitle'; });
      var choices = sounds.length < 2 ? [] : sounds.map(function (track, position) {
        return {
          text: app.t('audioTrack', { name: trackName(track, position) }),
          isChosen: function () { return audio === null ? position === 0 : audio === track.index; },
          run: function () {
            audio = track.index;
            player.selectAudio(audio);
          }
        };
      });
      if (!texts.length) return choices;
      return choices.concat([null].concat(texts).map(function (track, position) {
        var index = track && track.index;
        return {
          text: app.t('subtitleTrack', { name: track ? trackName(track, position - 1) : app.t('off') }),
          isChosen: function () { return subtitle === index; },
          run: function () {
            subtitle = index;
            showSubtitle('');
            player.selectSubtitle(index);
          }
        };
      }));
    }

    function trackName(track, position) {
      return app.languageName(track.language) || String(position + 1);
    }

    function showTracks(visible) {
      $('tracks').classList.toggle('visible', visible);
      if (!visible) return;
      hideBar();
      trackList.setItems(trackChoices());
      trackList.setActive(true);
    }

    function trackKey(key) {
      if (key === 'up') trackList.move(-1);
      if (key === 'down') trackList.move(1);
      if (key === 'back' || key === 'left' || key === 'right') showTracks(false);
      if (key !== 'ok') return;
      trackList.current().run();
      trackList.render();
    }

    function showSubtitle(text, duration) {
      var plain = subtitle === null ? '' : String(text || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '');
      $('subtitle').textContent = plain;
      if (duration) Ui.later('subtitle', function () { $('subtitle').textContent = ''; }, duration);
    }

    function finish() {
      position = duration;
      saveProgress();
      var next = source.next && source.next();
      clearInterval(ticker);
      if (next) next();
      else leave();
    }

    function saveProgress() {
      if (source.live || !position || !duration) return;
      app.progress.save(source.progressId, position, duration, Date.now(), source.type === 'movies' ? source.item() : null);
      if (source.saved) source.saved();
    }

    function tick() {
      var time = state === 'playing' && seekTarget === null ? player.time() : null;
      if (!time || !time.duration) return;
      position = time.position;
      duration = time.duration;
      showTimeline();
      if (++ticks % SAVE_EVERY_TICKS === 0) saveProgress();
    }

    function showTimeline() {
      var shown = seekTarget === null ? position : seekTarget;
      $('timeline-fill').style.width = (duration ? shown / duration * 100 : 0) + '%';
      $('timeline-position').textContent = Progress.formatTime(shown);
      $('timeline-duration').textContent = duration ? Progress.formatTime(duration) : '';
      $('timeline-icon').innerHTML = Ui.icon(paused ? 'pause' : 'play');
      showSkipHints();
    }

    function skipSeconds() {
      return seekPresses > 15 ? 60 : seekPresses > 5 ? 30 : 10;
    }

    function showSkipHints() {
      $('skip-back-text').textContent = app.t('skipBack', { seconds: skipSeconds() });
      $('skip-forward-text').textContent = app.t('skipForward', { seconds: skipSeconds() });
      $('pause-text').textContent = app.t(paused ? 'play' : 'pause');
      $('skip-back').classList.toggle('pressed', seekDirection < 0);
      $('skip-forward').classList.toggle('pressed', seekDirection > 0);
    }

    function endSeek() {
      seekTarget = null;
      seekPresses = 0;
      seekDirection = 0;
    }

    function showBar(canToggle) {
      if (source.live) showBanner(canToggle || isRadio());
      else {
        $('timeline-name').textContent = source.item().name;
        $('timeline-subtitle').textContent = source.subtitle();
        showTimeline();
        $('timeline').className = 'visible';
      }
      if (paused || isRadio()) Ui.cancel('bar');
      else Ui.later('bar', hideBar, BAR_MS);
    }

    function isRadio() { return source.type === 'radio'; }

    function showBanner(canToggle) {
      var channel = source.item();
      if (isRadio()) Ui.image($('radio-logo'), channel.logo, channel.name);
      var favourite = app.favourites[source.type].has(channel);
      Ui.image($('banner-logo'), channel.logo, channel.name);
      Ui.loadImagesSoon();
      $('banner-name').textContent = channel.name;
      $('banner-subtitle').textContent = source.subtitle();
      if ($('banner-guide').channelId !== channel.id) app.showGuide($('banner-guide'), isRadio() ? null : channel);
      $('banner-star').classList.toggle('is-favourite', favourite);
      $('banner-favourite-text').textContent = app.t(favourite ? 'removeFavourite' : 'addFavourite');
      $('banner').className = 'visible' + (canToggle ? ' can-toggle' : '');
    }

    function hideBar() {
      $('banner').className = '';
      $('timeline').className = '';
    }

    function toggleFavourite() {
      app.toggleFavourite(source.type, source.item());
      if (source.live) showBar(true);
    }

    function zap(delta) {
      player.stop();
      source.move(delta);
      showBar();
      onState('loading');
      Ui.later('zap', start, ZAP_DELAY_MS);
    }

    function togglePause() {
      if (state !== 'playing') return showBar();
      paused = !paused;
      if (paused) {
        player.pause();
        saveProgress();
      } else player.resume();
      showBar();
    }

    function seek(direction) {
      if (!duration || (state !== 'playing' && seekTarget === null)) return showBar();
      seekPresses++;
      seekDirection = direction;
      var from = seekTarget === null ? position : seekTarget;
      seekTarget = Math.max(0, Math.min(duration - 5000, from + direction * skipSeconds() * 1000));
      showBar();
      Ui.later('seek', function () {
        position = seekTarget;
        endSeek();
        player.seek(position);
        showTimeline();
      }, SEEK_DELAY_MS);
    }

    function stop() {
      Ui.cancel('zap');
      Ui.cancel('seek');
      Ui.cancel('subtitle');
      showTracks(false);
      $('subtitle').textContent = '';
      tracksReady = false;
      endSeek();
      saveProgress();
      player.stop();
    }

    function leave() {
      clearInterval(ticker);
      stop();
      Ui.cancel('bar');
      hideBar();
      app.showGuide($('banner-guide'), null);
      setScreenSaver(true);
      source.close();
    }

    function setScreenSaver(on) {
      try {
        var common = window.webapis.appcommon;
        common.setScreenSaver(on ? common.AppCommonScreenSaverState.SCREEN_SAVER_ON : common.AppCommonScreenSaverState.SCREEN_SAVER_OFF);
      } catch (e) { /* not on a TV */ }
    }

    function liveKey(key) {
      if (key === 'up' || key === 'channelUp') zap(1);
      if (key === 'down' || key === 'channelDown') zap(-1);
      if (key === 'ok' && $('banner').classList.contains('can-toggle')) return toggleFavourite();
      if (key === 'ok' || key === 'left' || key === 'right') showBar(true);
    }

    function fileKey(key) {
      if (key === 'ok' || key === 'playPause') togglePause();
      if (key === 'left') seek(-1);
      if (key === 'right') seek(1);
      if (key === 'up' || key === 'down') trackChoices().length ? showTracks(true) : showBar();
    }

    return {
      show: function (next) {
        source = next;
        position = source.startAt || 0;
        duration = 0;
        ticks = 0;
        clearInterval(ticker);
        if (!source.live) ticker = setInterval(tick, TICK_MS);
        hideBar();
        $('watch').classList.toggle('is-radio', isRadio());
        setScreenSaver(false);
        tracks = [];
        audio = null;
        subtitle = null;
        $('tracks-hint').classList.remove('visible');
        if (source.running) {
          player.handOver(listener);
          onState('playing');
          source.started();
        } else start();
        showBar();
      },
      key: function (key) {
        if ($('tracks').classList.contains('visible')) return trackKey(key);
        if (key === 'back') return leave();
        if (key === 'yellow') return toggleFavourite();
        if (key === 'ok' && state === 'error') return start();
        if (source.live) liveKey(key);
        else fileKey(key);
      },
      leave: leave,
      visibility: function (hidden) {
        if (hidden) stop();
        else start();
      }
    };
  };
})();

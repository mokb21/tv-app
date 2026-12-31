(function (root) {
  'use strict';

  var START_DELAY_MS = 800;

  // Plays the highlighted channel in a small window next to the list.
  root.createPreview = function (app) {
    var $ = Ui.$;
    var channel = null;
    var state = '';

    function onState(next) {
      state = next;
      $('browse').classList.toggle('previewing', state === 'playing');
      $('preview').className = state;
      $('preview-text').textContent = state === 'error' ? app.t('channelFailed') : '';
    }

    function stop() {
      Ui.cancel('preview');
      if (state) app.stage.stop();
      channel = null;
      onState('');
    }

    return {
      show: function (next) {
        if (channel && channel.id === next.id) return;
        stop();
        channel = next;
        $('preview-name').textContent = next.name;
        Ui.image($('preview-logo'), next.logo, next.name);
        app.showGuide($('preview-guide'), null);
        Ui.later('preview', function () {
          app.showGuide($('preview-guide'), next);
          app.stage.play(app.client.channelUrls(next), { element: $('preview-screen'), onState: onState });
        }, START_DELAY_MS);
      },
      stop: stop,
      clear: function () {
        stop();
        $('preview-name').textContent = '';
        app.showGuide($('preview-guide'), null);
        Ui.image($('preview-logo'), '', '');
      },
      isActive: function () { return !!state; },
      // Lets the full screen player take the running stream over.
      release: function (item) {
        var running = state === 'playing' && channel.id === item.id;
        if (!running) stop();
        channel = null;
        onState('');
        return running;
      }
    };
  };
})(this);

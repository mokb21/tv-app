(function () {
  'use strict';

  var SECTIONS = ['live', 'movies', 'series', 'radio'];

  Screens.home = function (app) {
    var cards = document.querySelectorAll('[data-section]');
    var index = 0;
    var onSettings = false;

    function render() {
      for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('focused', !onSettings && i === index);
      Ui.$('open-settings').classList.toggle('focused', onSettings);
    }

    return {
      show: render,
      reset: function () {
        index = 0;
        onSettings = false;
      },
      key: function (key) {
        key = app.mirrored(key);
        if (key === 'back') return app.confirmExit();
        if (key === 'ok') return onSettings ? app.open('settings') : app.open('browse', { type: SECTIONS[index] });
        if (key === 'blue') return app.open('browse', { type: SECTIONS[index], search: true });
        if (key === 'up') onSettings = true;
        if (key === 'down') onSettings = false;
        if (key === 'left' && !onSettings) index = Math.max(0, index - 1);
        if (key === 'right' && !onSettings) index = Math.min(cards.length - 1, index + 1);
        render();
      }
    };
  };
})();

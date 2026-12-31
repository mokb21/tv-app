(function () {
  'use strict';

  var SECTIONS = ['live', 'movies', 'series', 'radio'];
  var ZONES = ['settings', 'cards', 'continue'];
  var CONTINUE_COLUMNS = 7;
  var CONTINUE_LIMIT = 14;

  Screens.home = function (app) {
    var $ = Ui.$;
    var cards = document.querySelectorAll('[data-section]');
    var grid = List.createGrid($('continue'), CONTINUE_COLUMNS, 1, renderTile);
    var index = 0;
    var zone = 'cards';
    var asked = {};

    function renderTile(tile, item) {
      Ui.image(Ui.child(tile, 'poster'), item.logo, item.name);
      app.showStoppedAt(Ui.child(tile, 'stopped'), item.type, item);
      Ui.name(tile, item.name);
    }

    function render() {
      if (zone === 'continue' && !grid.size()) zone = 'cards';
      for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('focused', zone === 'cards' && i === index);
      $('open-settings').classList.toggle('focused', zone === 'settings');
      grid.setActive(zone === 'continue');
    }

    function refresh() {
      var items = app.progress.unfinished();
      items.filter(function (item) { return !item.name; }).slice(0, CONTINUE_LIMIT).forEach(findName);
      var ready = items.filter(function (item) { return item.name; }).slice(0, CONTINUE_LIMIT);
      grid.setItems(ready, Math.max(0, grid.position() - 1));
      $('home').classList.toggle('has-continue', ready.length > 0);
      Ui.loadImagesSoon();
      render();
    }

    // Videos started before names were saved have only an id.
    function findName(item) {
      var progress = app.progress;
      var key = item.type + item.id;
      if (asked[key]) return;
      asked[key] = true;
      app.client[item.type === 'movies' ? 'movie' : 'series'](item).then(function (details) {
        if (!details.name || progress !== app.progress) return;
        progress.describe(item.type, { id: item.id, name: details.name, logo: details.image, extension: details.extension });
        refresh();
      }).catch(function () { asked[key] = false; });
    }

    function open() {
      if (zone === 'settings') return app.open('settings');
      if (zone === 'cards') return app.open('browse', { type: SECTIONS[index] });
      app.open('details', { type: grid.current().type, item: grid.current(), from: 'home' });
    }

    function moveSideways(delta) {
      if (zone === 'cards') index = Math.max(0, Math.min(cards.length - 1, index + delta));
      if (zone !== 'continue') return;
      grid.move(delta);
      Ui.loadImagesSoon();
    }

    return {
      show: refresh,
      reveal: refresh,
      reset: function () {
        index = 0;
        zone = 'cards';
        asked = {};
      },
      key: function (key) {
        key = app.mirrored(key);
        if (key === 'back') return app.confirmExit();
        if (key === 'ok') return open();
        if (key === 'blue') return app.open('browse', { type: SECTIONS[index], search: true });
        if (key === 'up') zone = ZONES[Math.max(0, ZONES.indexOf(zone) - 1)];
        if (key === 'down') zone = ZONES[Math.min(ZONES.length - 1, ZONES.indexOf(zone) + 1)];
        if (key === 'left') moveSideways(-1);
        if (key === 'right') moveSideways(1);
        render();
      }
    };
  };
})();

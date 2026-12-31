(function () {
  'use strict';

  var VISIBLE_ROWS = 6;

  Screens.settings = function (app) {
    var options = [
      { label: 'language', value: function () { return app.t('languageName'); }, run: app.switchLanguage },
      { label: 'theme', value: function () { return app.t(app.isLight() ? 'themeLight' : 'themeDark'); }, run: app.switchTheme },
      {
        label: 'changeAccount',
        value: function () { return app.account.username; },
        run: function () { app.open('setup', { account: app.account, cancellable: true }); }
      }
    ];
    var list = List.createList(Ui.$('settings-list'), VISIBLE_ROWS, function (row, option) {
      Ui.name(row, app.t(option.label));
      Ui.child(row, 'value', option.value()).dir = 'auto';
    });

    return {
      show: function () {
        list.setItems(options);
        list.setActive(true);
      },
      translate: list.render,
      key: function (key) {
        if (key === 'up') list.move(-1);
        if (key === 'down') list.move(1);
        if (key === 'ok') list.current().run();
        if (key === 'back') app.open('home');
      }
    };
  };
})();

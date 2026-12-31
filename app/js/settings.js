(function () {
  'use strict';

  var VISIBLE_ROWS = 6;
  var TIMER_MINUTES = [0, 30, 60, 90, 120];

  Screens.settings = function (app) {
    var options = [
      { label: 'language', value: function () { return app.t('languageName'); }, run: app.switchLanguage },
      { label: 'theme', value: function () { return app.t(app.isLight() ? 'themeLight' : 'themeDark'); }, run: app.switchTheme },
      { label: 'clock', value: app.clockText, run: app.switchClock },
      { label: 'childLock', value: function () { return app.t(app.lock.asksAtStart() || app.lock.minutes() ? 'on' : 'off'); }, run: openLock },
      {
        label: 'changeAccount',
        value: function () { return app.account.username; },
        run: function () { app.open('setup', { account: app.account, cancellable: true }); }
      }
    ];
    var lockOptions = [
      { label: 'lockNow', value: function () { return ''; }, run: function () { app.lockNow(); } },
      {
        label: 'lockAtStart',
        value: function () { return app.t(app.lock.asksAtStart() ? 'on' : 'off'); },
        run: function () {
          app.lock.askAtStart(!app.lock.asksAtStart());
          list.render();
        }
      },
      {
        label: 'timeLimit',
        value: function () { return app.lock.minutes() ? app.t('minutes', { count: app.lock.minutes() }) : app.t('off'); },
        run: function () {
          app.lock.start(TIMER_MINUTES[(TIMER_MINUTES.indexOf(app.lock.minutes()) + 1) % TIMER_MINUTES.length]);
          list.render();
        }
      },
      {
        label: 'pinChange',
        value: function () { return ''; },
        run: function () { app.open('pin', { create: true, done: openLockPage }); }
      }
    ];
    var onLockPage = false;
    var list = List.createList(Ui.$('settings-list'), VISIBLE_ROWS, function (row, option) {
      Ui.name(row, app.t(option.label));
      Ui.child(row, 'value', option.value()).dir = 'auto';
    });

    function openLock() {
      app.open('pin', { create: !app.lock.hasPin(), done: openLockPage });
    }

    function openLockPage() { app.open('settings', { lock: true }); }

    function showPage(lock) {
      onLockPage = lock;
      Ui.$('settings-title').textContent = app.t(lock ? 'childLock' : 'settings');
      list.setItems(lock ? lockOptions : options);
      list.setActive(true);
    }

    return {
      show: function (next) { showPage(!!(next && next.lock)); },
      translate: list.render,
      key: function (key) {
        if (key === 'up') list.move(-1);
        if (key === 'down') list.move(1);
        if (key === 'ok') list.current().run();
        if (key === 'back') onLockPage ? showPage(false) : app.open('home');
      }
    };
  };
})();

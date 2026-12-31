(function () {
  'use strict';

  var VISIBLE_ROWS = 9;
  var TIMER_MINUTES = [0, 30, 60, 90, 120];
  var SLEEP_MINUTES = [0, 15, 30, 60, 90, 120];

  Screens.settings = function (app) {
    var options = [
      { label: 'language', value: function () { return app.t('languageName'); }, run: app.switchLanguage },
      { label: 'theme', value: function () { return app.t(app.isLight() ? 'themeLight' : 'themeDark'); }, run: app.switchTheme },
      { label: 'clock', value: app.clockText, run: app.switchClock },
      { label: 'weather', value: function () { return app.city ? app.city.name : app.t('off'); }, run: openWeather },
      { label: 'preview', value: function () { return app.t(app.showsPreview() ? 'on' : 'off'); }, run: app.switchPreview },
      {
        label: 'sleepTimer',
        value: function () { return app.sleep.minutes() ? app.t('minutesLeft', { count: app.sleep.minutesLeft(Date.now()) }) : app.t('off'); },
        run: function () {
          app.sleep.set(following(SLEEP_MINUTES, app.sleep.minutes()), Date.now());
          list.render();
        }
      },
      { label: 'childLock', value: function () { return app.t(app.lock.asksAtStart() || app.lock.minutes() ? 'on' : 'off'); }, run: openLock },
      { label: 'subscription', value: subscriptionText, run: refreshSubscription },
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
          app.lock.start(following(TIMER_MINUTES, app.lock.minutes()));
          list.render();
        }
      },
      {
        label: 'pinChange',
        value: function () { return ''; },
        run: function () { app.open('pin', { create: true, done: openLockPage }); }
      }
    ];
    var page = '';
    var request = 0;
    var list = List.createList(Ui.$('settings-list'), VISIBLE_ROWS, function (row, option) {
      Ui.name(row, option.label ? app.t(option.label) : option.text);
      Ui.child(row, 'value', option.value()).dir = 'auto';
    });

    function following(choices, current) {
      return choices[(choices.indexOf(current) + 1) % choices.length];
    }

    function subscriptionText() {
      var endsAt = app.subscription.endsAt;
      if (endsAt === undefined) return app.t('endUnknown');
      if (endsAt === null) return app.t('endNever');
      var days = Clock.daysLeft(endsAt, Date.now());
      return (days ? app.t('daysLeft', { count: days }) : app.t('ended')) + '  ·  ' + Clock.formatDate(new Date(endsAt));
    }

    function refreshSubscription() {
      app.client.login().then(function (subscription) {
        app.subscription = subscription;
        list.render();
        Ui.toast(app.t('updated'));
      }).catch(function (error) { Ui.toast(app.errorText(error)); });
    }

    function openLock() {
      app.open('pin', { create: !app.lock.hasPin(), done: openLockPage });
    }

    function openLockPage() { app.open('settings', { page: 'childLock' }); }

    function openWeather() {
      if (!app.city) return askCity();
      showPage('weather', [
        { label: 'changeCity', value: function () { return app.city.name; }, run: askCity },
        { label: 'turnOff', value: function () { return ''; }, run: function () { chooseCity(null); } }
      ]);
    }

    function askCity() {
      Ui.$('city-box').classList.add('visible');
      Ui.$('city-input').value = '';
      Ui.$('city-input').focus();
    }

    function findCity(name) {
      var current = ++request;
      Ui.toast(app.t('loading'));
      app.findCities(name).then(function (cities) {
        if (current !== request) return;
        if (!cities.length) return Ui.toast(app.t('cityNotFound'));
        showPage('weather', cities.map(function (city) {
          return { text: city.name, value: function () { return city.place; }, run: function () { chooseCity(city); } };
        }));
      }).catch(function (error) {
        if (current === request) Ui.toast(app.errorText(error));
      });
    }

    function chooseCity(city) {
      app.setCity(city);
      showPage('');
    }

    function showPage(name, rows) {
      request++;
      page = name;
      Ui.$('settings-title').textContent = app.t(page || 'settings');
      list.setItems(rows || (page === 'childLock' ? lockOptions : options));
      list.setActive(true);
    }

    function leave() {
      request++;
      if (page) showPage('');
      else app.open('home');
    }

    return {
      show: function (next) { showPage((next && next.page) || ''); },
      stopEditing: function (input, finished) {
        Ui.$('city-box').classList.remove('visible');
        if (finished && input.value.trim()) findCity(input.value.trim());
      },
      translate: list.render,
      key: function (key) {
        if (key === 'up') list.move(-1);
        if (key === 'down') list.move(1);
        if (key === 'ok') list.current().run();
        if (key === 'back') leave();
      }
    };
  };
})();

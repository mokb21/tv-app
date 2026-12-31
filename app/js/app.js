(function () {
  'use strict';

  var ACCOUNT_KEY = 'account';
  var LANGUAGE_KEY = 'language';
  var THEME_KEY = 'theme';
  var CLOCK_KEY = 'clock';
  var CITY_KEY = 'city';
  var PREVIEW_KEY = 'preview';
  var REMINDER_DAYS = 7;
  var REMINDER_MS = 7000;
  var WEATHER_MS = 15 * 60 * 1000;
  var WEATHER_TOO_OLD_MS = 2 * 60 * 60 * 1000;
  var CLOCK_MS = 5000;
  var EXIT_WINDOW_MS = 2500;
  var LOCK_TICK_SECONDS = 10;
  var SLEEP_TICK_MS = 5000;
  var AWAY_MS = 60000;
  var START_RETRIES = 4;
  var START_RETRY_MS = 2500;
  var REMOTE_KEYS = ['ChannelUp', 'ChannelDown', 'ColorF2Yellow', 'ColorF3Blue', 'MediaPlayPause', 'MediaPlay', 'MediaPause', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  var BACKSPACE = 8;
  var KEYS = {
    13: 'ok', 37: 'left', 38: 'up', 39: 'right', 40: 'down',
    10009: 'back', 27: 'back', 8: 'back',
    427: 'channelUp', 33: 'channelUp', 428: 'channelDown', 34: 'channelDown',
    405: 'yellow', 89: 'yellow', 406: 'blue', 66: 'blue',
    10252: 'playPause', 415: 'playPause', 19: 'playPause', 32: 'playPause',
    65376: 'done', 65385: 'cancel'
  };
  for (var digit = 0; digit < 10; digit++) KEYS[48 + digit] = KEYS[96 + digit] = String(digit);
  var MIRRORED = { left: 'right', right: 'left' };

  var i18n = I18n.createI18n(load(LANGUAGE_KEY), navigator.language);
  var screens = {};
  var current = 'loading';
  var exitArmed = false;
  var hiddenAt = 0;
  var weatherService = Weather.createWeather(Xtream.requestJson);
  var weather = null;
  var light = load(THEME_KEY) === 'light';
  var twelveHours = load(CLOCK_KEY) === '12';

  var app = {
    t: i18n.t,
    load: load,
    save: save,
    account: null,
    client: null,
    subscription: {},
    favourites: {},
    lock: Lock.createLock(localStorage),
    sleep: Sleep.createSleepTimer(),
    stage: createStage(Ui.$('video')),
    preview: null,
    showsPreview: function () { return load(PREVIEW_KEY) !== false; },
    switchPreview: function () {
      save(PREVIEW_KEY, !app.showsPreview());
      screens.settings.translate();
    },
    progress: null,
    guide: null,
    showGuide: function (element, channel) {
      element.textContent = '';
      element.channelId = channel && channel.id;
      if (!channel) return;
      app.guide.nowAndNext(channel, Date.now()).then(function (programmes) {
        if (!programmes || element.channelId !== channel.id) return;
        element.textContent = '';
        if (programmes.now) showProgramme(element, 'guideNow', programmes.now);
        if (programmes.next) showProgramme(element, 'guideNext', programmes.next);
      });
    },

    open: function (name, options) {
      reveal(name);
      screens[name].show(options);
    },
    reveal: function (name) {
      reveal(name);
      screens[name].reveal();
    },
    languageName: function (code) {
      if (!code || code === 'und') return '';
      try { return new Intl.DisplayNames([i18n.language()], { type: 'language' }).of(code); } catch (e) { return code; }
    },
    mirrored: function (key) {
      return (i18n.isRtl() && MIRRORED[key]) || key;
    },
    errorText: function (error) {
      return i18n.t(error.code || 'errorUnexpected', { value: error.value });
    },
    toggleFavourite: function (type, item) {
      Ui.toast(i18n.t(app.favourites[type].toggle(item) ? 'addedFavourite' : 'removedFavourite'));
    },
    showStoppedAt: function (element, type, item) {
      var stopped = app.progress.stoppedAt(type, item.id);
      element.textContent = '';
      element.classList.toggle('visible', !!stopped);
      if (!stopped) return;
      var time = stopped.done ? i18n.t('watched') : stopped.position ? Progress.formatTime(stopped.position) : '';
      var episode = stopped.season ? i18n.t('episodeShort', { season: stopped.season, number: stopped.number }) : '';
      Ui.child(element, 'stopped-text', [episode, time].filter(Boolean).join(' · '));
      Ui.child(Ui.child(element, 'stopped-track'), 'stopped-fill').style.width = Math.round(stopped.fraction * 100) + '%';
    },
    switchLanguage: function () {
      save(LANGUAGE_KEY, i18n.toggle());
      applyLanguage();
    },
    isLight: function () { return light; },
    switchTheme: function () {
      light = !light;
      save(THEME_KEY, light ? 'light' : 'dark');
      applyTheme();
      screens.settings.translate();
    },
    city: load(CITY_KEY),
    findCities: function (name) { return weatherService.cities(name, i18n.language()); },
    setCity: function (city) {
      app.city = city;
      save(CITY_KEY, city);
      weather = null;
      showClock();
      loadWeather();
    },
    clockText: clockText,
    switchClock: function () {
      twelveHours = !twelveHours;
      save(CLOCK_KEY, twelveHours ? '12' : '24');
      showClock();
      screens.settings.translate();
    },
    lockNow: function () {
      app.lock.lock();
      app.open('home');
      lockIfNeeded();
    },
    connect: connect,
    confirmExit: function () {
      if (exitArmed) {
        if (window.tizen) window.tizen.application.getCurrentApplication().exit();
        return;
      }
      exitArmed = true;
      Ui.later('exit', function () { exitArmed = false; }, EXIT_WINDOW_MS);
      Ui.toast(i18n.t('exit'));
    }
  };

  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }

  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function reveal(name) {
    if (name !== 'browse' && name !== 'watch') app.preview.stop();
    current = name;
    document.body.className = 'screen-' + name;
  }

  function lockIfNeeded() {
    if (!app.lock.isLocked() || current === 'loading' || current === 'pin') return;
    var input = document.activeElement;
    if (input && input.tagName === 'INPUT') {
      input.blur();
      screens[current].stopEditing(input, false);
    }
    if (current === 'watch') screens.watch.leave();
    var previous = current;
    app.open('pin', {
      locked: true,
      done: function () {
        app.lock.start(app.lock.minutes());
        reveal(previous);
      }
    });
  }

  function countTime() {
    if (document.hidden || current === 'pin') return;
    var warning = app.lock.tick(LOCK_TICK_SECONDS);
    if (warning) Ui.toast(i18n.t('timeLeft', { count: warning }));
    lockIfNeeded();
  }

  function remindSubscription() {
    if (!app.subscription.endsAt) return;
    var days = Clock.daysLeft(app.subscription.endsAt, Date.now());
    if (days <= REMINDER_DAYS) Ui.toast(i18n.t('subscriptionSoon', { count: days }), REMINDER_MS);
  }

  function checkSleep() {
    var event = app.sleep.check(Date.now());
    var playing = current === 'watch' || app.preview.isActive();
    if (event === 'warn' && playing) Ui.toast(i18n.t('sleepSoon'));
    if (event !== 'end' || !playing) return;
    if (current === 'watch') screens.watch.leave();
    app.open('home');
    Ui.toast(i18n.t('sleepEnded'));
  }

  function timeText(date) {
    return Clock.formatClock(date, twelveHours, i18n.t('am'), i18n.t('pm'));
  }

  function clockText() { return timeText(new Date()); }

  function showProgramme(element, label, programme) {
    var line = Ui.child(element, 'programme');
    Ui.child(line, 'programme-label', i18n.t(label) + ' ' + timeText(new Date(programme.start)));
    Ui.child(line, 'programme-title', programme.title).dir = 'auto';
  }

  function showClock() {
    if (weather && Date.now() - weather.at > WEATHER_TOO_OLD_MS) weather = null;
    Ui.showClock(clockText(), weather);
  }

  function loadWeather() {
    var city = app.city;
    if (!city || document.hidden) return;
    weatherService.now(city).then(function (now) {
      if (city !== app.city) return;
      weather = now;
      weather.at = Date.now();
      showClock();
    }).catch(function () { /* the last weather stays until it is too old */ });
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  }

  function applyLanguage() {
    document.documentElement.lang = i18n.language();
    document.documentElement.dir = i18n.isRtl() ? 'rtl' : 'ltr';
    Ui.each('[data-text]', function (element) { element.textContent = i18n.t(element.getAttribute('data-text')); });
    showClock();
    if (screens[current] && screens[current].translate) screens[current].translate();
  }

  function connect(account, retries) {
    var client = Xtream.createClient(account);
    return client.login().then(function (subscription) {
      app.subscription = subscription;
      save(ACCOUNT_KEY, account);
      app.account = account;
      app.client = client;
      app.progress = Progress.createProgress(localStorage, account);
      app.guide = Guide.createGuide(client);
      ['live', 'movies', 'series', 'radio'].forEach(function (type) {
        app.favourites[type] = Favourites.createFavourites(localStorage, account, type);
      });
      screens.browse.reset();
      screens.home.reset();
      app.open('home');
      remindSubscription();
      lockIfNeeded();
    }).catch(function (error) {
      var offline = error.code === 'errorUnreachable' || error.code === 'errorTimeout';
      if (offline && retries) {
        Ui.later('connect', function () { connect(account, retries - 1); }, START_RETRY_MS);
        return;
      }
      app.open('setup', { account: account, error: app.errorText(error) });
      lockIfNeeded();
    });
  }

  function handleEditing(input, key, event) {
    var finished = key === 'ok' || key === 'done';
    if (!finished && key !== 'cancel' && (key !== 'back' || event.keyCode === BACKSPACE)) return;
    event.preventDefault();
    input.blur();
    screens[current].stopEditing(input, finished);
  }

  document.addEventListener('keydown', function (event) {
    var key = KEYS[event.keyCode];
    var focused = document.activeElement;
    if (focused && focused.tagName === 'INPUT') return handleEditing(focused, key, event);
    if (!key) return;
    event.preventDefault();
    if (screens[current]) screens[current].key(key);
    else if (key === 'back') app.confirmExit();
  });

  document.addEventListener('visibilitychange', function () {
    loadWeather();
    if (document.hidden) hiddenAt = Date.now();
    else if (app.lock.asksAtStart() && Date.now() - hiddenAt > AWAY_MS) {
      app.lock.lock();
      lockIfNeeded();
    }
    if (current === 'watch' || current === 'browse') screens[current].visibility(document.hidden);
  });

  if (window.tizen && window.tizen.tvinputdevice) {
    REMOTE_KEYS.forEach(function (name) {
      try { window.tizen.tvinputdevice.registerKey(name); } catch (e) { /* this remote has no such key */ }
    });
  }

  app.preview = createPreview(app);
  applyTheme();
  if (app.lock.asksAtStart()) app.lock.lock();
  Object.keys(Screens).forEach(function (name) { screens[name] = Screens[name](app); });
  Ui.each('[data-icon]', function (element) { element.innerHTML = Ui.icon(element.getAttribute('data-icon')); });
  applyLanguage();
  setInterval(showClock, CLOCK_MS);
  setInterval(checkSleep, SLEEP_TICK_MS);
  loadWeather();
  setInterval(loadWeather, WEATHER_MS);
  setInterval(countTime, LOCK_TICK_SECONDS * 1000);

  var saved = load(ACCOUNT_KEY) || (window.DEFAULT_ACCOUNT && Xtream.normalizeAccount(window.DEFAULT_ACCOUNT));
  if (saved && saved.server && saved.username && saved.password) connect(saved, START_RETRIES);
  else {
    app.open('setup');
    lockIfNeeded();
  }
})();

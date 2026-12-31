(function () {
  'use strict';

  var ACCOUNT_KEY = 'account';
  var LANGUAGE_KEY = 'language';
  var THEME_KEY = 'theme';
  var CLOCK_MS = 5000;
  var EXIT_WINDOW_MS = 2500;
  var START_RETRIES = 4;
  var START_RETRY_MS = 2500;
  var REMOTE_KEYS = ['ChannelUp', 'ChannelDown', 'ColorF2Yellow', 'ColorF3Blue', 'MediaPlayPause', 'MediaPlay', 'MediaPause'];

  var BACKSPACE = 8;
  var KEYS = {
    13: 'ok', 37: 'left', 38: 'up', 39: 'right', 40: 'down',
    10009: 'back', 27: 'back', 8: 'back',
    427: 'channelUp', 33: 'channelUp', 428: 'channelDown', 34: 'channelDown',
    405: 'yellow', 89: 'yellow', 406: 'blue', 66: 'blue',
    10252: 'playPause', 415: 'playPause', 19: 'playPause', 32: 'playPause',
    65376: 'done', 65385: 'cancel'
  };
  var MIRRORED = { left: 'right', right: 'left' };

  var i18n = I18n.createI18n(load(LANGUAGE_KEY), navigator.language);
  var screens = {};
  var current = 'loading';
  var exitArmed = false;
  var light = load(THEME_KEY) === 'light';

  var app = {
    t: i18n.t,
    load: load,
    save: save,
    account: null,
    client: null,
    favourites: {},
    progress: null,

    open: function (name, options) {
      reveal(name);
      screens[name].show(options);
    },
    reveal: function (name) {
      reveal(name);
      screens[name].reveal();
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
    current = name;
    document.body.className = 'screen-' + name;
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  }

  function applyLanguage() {
    document.documentElement.lang = i18n.language();
    document.documentElement.dir = i18n.isRtl() ? 'rtl' : 'ltr';
    Ui.each('[data-text]', function (element) { element.textContent = i18n.t(element.getAttribute('data-text')); });
    if (screens[current] && screens[current].translate) screens[current].translate();
  }

  function connect(account, retries) {
    var client = Xtream.createClient(account);
    return client.login().then(function () {
      save(ACCOUNT_KEY, account);
      app.account = account;
      app.client = client;
      app.progress = Progress.createProgress(localStorage, account);
      ['live', 'movies', 'series'].forEach(function (type) {
        app.favourites[type] = Favourites.createFavourites(localStorage, account, type);
      });
      screens.browse.reset();
      screens.home.reset();
      app.open('home');
    }).catch(function (error) {
      var offline = error.code === 'errorUnreachable' || error.code === 'errorTimeout';
      if (offline && retries) {
        Ui.later('connect', function () { connect(account, retries - 1); }, START_RETRY_MS);
        return;
      }
      app.open('setup', { account: account, error: app.errorText(error) });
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
    if (current === 'watch') screens.watch.visibility(document.hidden);
  });

  if (window.tizen && window.tizen.tvinputdevice) {
    REMOTE_KEYS.forEach(function (name) {
      try { window.tizen.tvinputdevice.registerKey(name); } catch (e) { /* this remote has no such key */ }
    });
  }

  applyTheme();
  Object.keys(Screens).forEach(function (name) { screens[name] = Screens[name](app); });
  Ui.each('[data-icon]', function (element) { element.innerHTML = Ui.icon(element.getAttribute('data-icon')); });
  applyLanguage();
  Ui.showClock();
  setInterval(Ui.showClock, CLOCK_MS);

  var saved = load(ACCOUNT_KEY) || (window.DEFAULT_ACCOUNT && Xtream.normalizeAccount(window.DEFAULT_ACCOUNT));
  if (saved && saved.server && saved.username && saved.password) connect(saved, START_RETRIES);
  else app.open('setup');
})();

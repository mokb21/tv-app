(function () {
  'use strict';

  var ACCOUNT_KEY = 'account';
  var LAST_KEY = 'last';
  var VISIBLE_ROWS = 10;
  var BANNER_MS = 4000;
  var ZAP_DELAY_MS = 350;
  var LOGO_DELAY_MS = 250;
  var CATEGORY_DELAY_MS = 400;
  var EXIT_WINDOW_MS = 3000;
  var CHANGE_ACCOUNT = { id: 'change-account', name: 'Change account' };

  var KEYS = {
    13: 'ok', 37: 'left', 38: 'up', 39: 'right', 40: 'down',
    10009: 'back', 27: 'back', 8: 'back',
    427: 'channelUp', 33: 'channelUp', 428: 'channelDown', 34: 'channelDown',
    65376: 'done', 65385: 'cancel'
  };

  var $ = function (id) { return document.getElementById(id); };
  var avplay = window.webapis && window.webapis.avplay;

  var screen = 'loading';
  var client = null;
  var last = load(LAST_KEY) || {};
  var activeColumn = 'categories';
  var loadedCategory = null;
  var categoryRequest = 0;
  var timers = {};

  var categories = List.createList($('categories'), VISIBLE_ROWS, function (row, item) {
    row.dir = 'auto';
    row.textContent = item.name;
  });
  var channels = List.createList($('channels'), VISIBLE_ROWS, renderChannel);
  var player = Player.createPlayer(
    avplay ? Player.avplayBackend(avplay, $('video')) : Player.html5Backend($('video')),
    showPlayerState
  );

  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }

  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function later(name, callback, delay) {
    clearTimeout(timers[name]);
    timers[name] = setTimeout(callback, delay);
  }

  function show(name) {
    screen = name;
    document.body.className = 'screen-' + name;
  }

  function renderChannel(row, item) {
    var number = document.createElement('span');
    number.className = 'number';
    number.textContent = item.number;
    var logo = document.createElement('span');
    logo.className = 'logo';
    logo.setAttribute('data-logo', item.logo);
    var name = document.createElement('bdi');
    name.textContent = item.name;
    row.appendChild(number);
    row.appendChild(logo);
    row.appendChild(name);
  }

  function loadLogosSoon() {
    later('logos', function () {
      var logos = document.querySelectorAll('#channels [data-logo]');
      for (var i = 0; i < logos.length; i++) {
        var url = logos[i].getAttribute('data-logo');
        if (/^https?:\/\//i.test(url)) logos[i].style.backgroundImage = 'url("' + encodeURI(decodeSafe(url)).replace(/"/g, '%22') + '")';
      }
    }, LOGO_DELAY_MS);
  }

  function decodeSafe(url) {
    try { return decodeURI(url); } catch (e) { return url; }
  }

  /* Setup */

  var fields = document.querySelectorAll('[data-field]');
  var fieldIndex = 0;
  var connecting = false;

  function openSetup(message) {
    var account = load(ACCOUNT_KEY) || window.DEFAULT_ACCOUNT || {};
    $('server').value = account.server || '';
    $('username').value = account.username || '';
    $('password').value = account.password || '';
    $('setup-message').textContent = message || '';
    show('setup');
    focusField(message ? fields.length - 1 : 0);
  }

  function focusField(index) {
    fieldIndex = Math.max(0, Math.min(fields.length - 1, index));
    for (var i = 0; i < fields.length; i++) fields[i].classList.toggle('focused', i === fieldIndex);
  }

  function editedInput() {
    return document.activeElement && document.activeElement.tagName === 'INPUT' ? document.activeElement : null;
  }

  function stopEditing(input) {
    input.blur();
    fields[fieldIndex].classList.remove('editing');
  }

  function handleSetupKey(key) {
    if (key === 'up') focusField(fieldIndex - 1);
    if (key === 'down') focusField(fieldIndex + 1);
    if (key === 'back') confirmExit();
    if (key !== 'ok') return;
    var input = fields[fieldIndex].querySelector('input');
    if (!input) return submitSetup();
    fields[fieldIndex].classList.add('editing');
    input.focus();
  }

  function submitSetup() {
    if (connecting) return;
    var account = Xtream.normalizeAccount({ server: $('server').value, username: $('username').value, password: $('password').value });
    if (!account.server || !account.username || !account.password) {
      $('setup-message').textContent = 'Fill in the server, username and password.';
      return;
    }
    $('setup-message').textContent = 'Connecting…';
    connect(account);
  }

  function connect(account) {
    connecting = true;
    client = Xtream.createClient(account);
    client.login().then(function () {
      return client.categories();
    }).then(function (items) {
      connecting = false;
      save(ACCOUNT_KEY, account);
      openBrowse(items);
    }).catch(function (error) {
      connecting = false;
      openSetup(error.message);
      $('server').value = account.server;
      $('username').value = account.username;
      $('password').value = account.password;
    });
  }

  /* Browse */

  function indexOfId(items, id) {
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return i;
    return 0;
  }

  function openBrowse(items) {
    loadedCategory = null;
    categories.setItems(items.concat(CHANGE_ACCOUNT), indexOfId(items, last.category));
    show('browse');
    setColumn('categories');
    loadChannels();
  }

  function setColumn(name) {
    activeColumn = name;
    categories.setActive(name === 'categories');
    channels.setActive(name === 'channels');
  }

  function loadChannels() {
    var category = categories.current();
    var request = ++categoryRequest;
    loadedCategory = null;
    channels.setItems([]);
    if (category === CHANGE_ACCOUNT) {
      $('browse-message').textContent = 'Press OK to sign in with another account.';
      return;
    }
    $('browse-message').textContent = 'Loading…';
    client.channels(category.id).then(function (items) {
      if (request !== categoryRequest) return;
      loadedCategory = category;
      $('browse-message').textContent = items.length ? '' : 'No channels in this category.';
      channels.setItems(items, indexOfId(items, last.channel));
      loadLogosSoon();
    }).catch(function (error) {
      if (request === categoryRequest) $('browse-message').textContent = error.message + ' Press OK to try again.';
    });
  }

  function handleBrowseKey(key) {
    if (activeColumn === 'categories') handleCategoryKey(key);
    else handleChannelKey(key);
  }

  function moveCategory(delta) {
    categories.move(delta);
    categoryRequest++;
    loadedCategory = null;
    channels.setItems([]);
    $('browse-message').textContent = '';
    later('category', loadChannels, CATEGORY_DELAY_MS);
  }

  function handleCategoryKey(key) {
    if (key === 'up') moveCategory(-1);
    if (key === 'down') moveCategory(1);
    if (key === 'channelUp') moveCategory(-VISIBLE_ROWS);
    if (key === 'channelDown') moveCategory(VISIBLE_ROWS);
    if (key === 'back') confirmExit();
    if (key !== 'ok' && key !== 'right') return;
    if (categories.current() === CHANGE_ACCOUNT) {
      if (key === 'ok') openSetup();
      return;
    }
    if (channels.size()) setColumn('channels');
    else if (key === 'ok') {
      clearTimeout(timers.category);
      loadChannels();
    }
  }

  function moveChannel(delta) {
    channels.move(delta);
    loadLogosSoon();
  }

  function handleChannelKey(key) {
    if (key === 'up') moveChannel(-1);
    if (key === 'down') moveChannel(1);
    if (key === 'channelUp') moveChannel(-VISIBLE_ROWS);
    if (key === 'channelDown') moveChannel(VISIBLE_ROWS);
    if (key === 'left' || key === 'back') setColumn('categories');
    if (key === 'ok') {
      show('player');
      setScreenSaver(false);
      playCurrent();
    }
  }

  /* Player */

  function playCurrent() {
    var channel = channels.current();
    last = { category: loadedCategory.id, channel: channel.id };
    save(LAST_KEY, last);
    showBanner();
    player.play(client.streamUrls(channel));
  }

  function zap(delta) {
    player.stop();
    moveChannel(delta);
    showBanner();
    showPlayerState('loading');
    later('zap', playCurrent, ZAP_DELAY_MS);
  }

  function showBanner() {
    var channel = channels.current();
    $('banner-number').textContent = channel.number;
    $('banner-name').textContent = channel.name;
    $('banner').classList.add('visible');
    later('banner', function () { $('banner').classList.remove('visible'); }, BANNER_MS);
  }

  function showPlayerState(state) {
    var text = { retrying: 'Reconnecting…', error: 'This channel is not working right now. Press OK to try again.' };
    $('player-status').className = (state === 'playing' ? '' : 'visible') + (state === 'error' ? ' error' : '');
    $('player-text').textContent = text[state] || '';
    $('player-status').setAttribute('data-state', state);
    $('player').classList.toggle('no-video', state === 'error' || state === 'retrying');
  }

  function handlePlayerKey(key) {
    if (key === 'up' || key === 'channelUp') zap(1);
    if (key === 'down' || key === 'channelDown') zap(-1);
    if (key === 'ok') {
      if ($('player-status').getAttribute('data-state') === 'error') playCurrent();
      else showBanner();
    }
    if (key === 'back') closePlayer();
  }

  function closePlayer() {
    clearTimeout(timers.zap);
    player.stop();
    setScreenSaver(true);
    show('browse');
  }

  function setScreenSaver(on) {
    try {
      var common = window.webapis.appcommon;
      common.setScreenSaver(on ? common.AppCommonScreenSaverState.SCREEN_SAVER_ON : common.AppCommonScreenSaverState.SCREEN_SAVER_OFF);
    } catch (e) { /* not on a TV */ }
  }

  /* App */

  function confirmExit() {
    if ($('toast').classList.contains('visible')) {
      if (window.tizen) window.tizen.application.getCurrentApplication().exit();
      return;
    }
    $('toast').textContent = 'Press Back again to exit';
    $('toast').classList.add('visible');
    later('toast', function () { $('toast').classList.remove('visible'); }, EXIT_WINDOW_MS);
  }

  document.addEventListener('keydown', function (event) {
    var key = KEYS[event.keyCode];
    var input = editedInput();
    if (input) {
      var finished = key === 'ok' || key === 'done';
      if (finished || key === 'cancel' || (key === 'back' && event.keyCode !== 8)) {
        event.preventDefault();
        stopEditing(input);
        if (finished) focusField(fieldIndex + 1);
      }
      return;
    }
    if (!key) return;
    event.preventDefault();
    if (screen === 'setup') handleSetupKey(key);
    else if (screen === 'browse') handleBrowseKey(key);
    else if (screen === 'player') handlePlayerKey(key);
    else if (key === 'back') confirmExit();
  });

  document.addEventListener('visibilitychange', function () {
    if (screen !== 'player') return;
    clearTimeout(timers.zap);
    if (document.hidden) player.stop();
    else playCurrent();
  });

  if (window.tizen && window.tizen.tvinputdevice) {
    ['ChannelUp', 'ChannelDown'].forEach(function (name) {
      try { window.tizen.tvinputdevice.registerKey(name); } catch (e) { /* this remote has no such key */ }
    });
  }

  var saved = load(ACCOUNT_KEY) || (window.DEFAULT_ACCOUNT && Xtream.normalizeAccount(window.DEFAULT_ACCOUNT));
  if (saved && saved.server && saved.username && saved.password) connect(saved);
  else openSetup();
})();

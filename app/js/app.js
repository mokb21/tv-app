(function () {
  'use strict';

  var ACCOUNT_KEY = 'account';
  var LAST_KEY = 'last';
  var VISIBLE_ROWS = 9;
  var BANNER_MS = 5000;
  var TOAST_MS = 2500;
  var CLOCK_MS = 5000;
  var ZAP_DELAY_MS = 350;
  var LOGO_DELAY_MS = 200;
  var CATEGORY_DELAY_MS = 400;
  var START_RETRIES = 4;
  var START_RETRY_MS = 2500;
  var FAVOURITES = { id: 'favourites', name: 'Favourites' };
  var CHANGE_ACCOUNT = { id: 'change-account', name: 'Change account' };

  var STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.85 5.8 6.4.92-4.63 4.5 1.1 6.38L12 17.4l-5.72 3 1.1-6.38-4.63-4.5 6.4-.92z"/></svg>';

  var KEYS = {
    13: 'ok', 37: 'left', 38: 'up', 39: 'right', 40: 'down',
    10009: 'back', 27: 'back', 8: 'back',
    427: 'channelUp', 33: 'channelUp', 428: 'channelDown', 34: 'channelDown',
    405: 'yellow', 89: 'yellow',
    65376: 'done', 65385: 'cancel'
  };

  var $ = function (id) { return document.getElementById(id); };
  var avplay = window.webapis && window.webapis.avplay;

  var screen = 'loading';
  var client = null;
  var favourites = null;
  var logos = {};
  var starFocused = false;
  var exitArmed = false;
  var last = load(LAST_KEY) || {};
  var activeColumn = 'categories';
  var loadedCategory = null;
  var categoryRequest = 0;
  var timers = {};

  var categories = List.createList($('categories'), VISIBLE_ROWS, renderCategory);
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

  function child(parent, className, text) {
    var element = document.createElement('span');
    element.className = className;
    if (text !== undefined) element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function renderCategory(row, item) {
    if (item === FAVOURITES) child(row, 'badge is-favourite').innerHTML = STAR;
    child(row, 'name', item.name).dir = 'auto';
    if (item === FAVOURITES) child(row, 'count', favourites.count());
  }

  function renderChannel(row, item) {
    child(row, 'number', item.number);
    renderLogo(child(row, 'logo'), item);
    child(row, 'name', item.name).dir = 'auto';
    child(row, 'star' + (favourites.has(item) ? ' is-favourite' : '')).innerHTML = STAR;
  }

  function renderLogo(element, channel) {
    var ready = logos[channel.logo];
    var initial = /[A-Za-z0-9\u0600-\u06FF]/.exec(channel.name);
    element.style.backgroundImage = ready ? 'url("' + ready + '")' : '';
    element.textContent = ready || !initial ? '' : initial[0].toUpperCase();
    element.setAttribute('data-logo', channel.logo);
    element.channel = channel;
  }

  function loadLogo(url) {
    if (url in logos || !/^https?:\/\//i.test(url)) return;
    logos[url] = '';
    var image = new Image();
    image.onload = function () {
      logos[url] = image.src.replace(/"/g, '%22');
      var elements = document.querySelectorAll('[data-logo]');
      for (var i = 0; i < elements.length; i++) {
        if (elements[i].channel.logo === url) renderLogo(elements[i], elements[i].channel);
      }
    };
    image.src = url;
  }

  function loadLogosSoon() {
    later('logos', function () {
      var elements = document.querySelectorAll('[data-logo]');
      for (var i = 0; i < elements.length; i++) loadLogo(elements[i].getAttribute('data-logo'));
    }, LOGO_DELAY_MS);
  }

  function showToast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('visible');
    later('toast', function () { $('toast').classList.remove('visible'); }, TOAST_MS);
  }

  function showClock() {
    var now = new Date();
    var text = now.getHours() + ':' + ('0' + now.getMinutes()).slice(-2);
    var clocks = document.querySelectorAll('[data-clock]');
    for (var i = 0; i < clocks.length; i++) clocks[i].textContent = text;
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

  function connect(account, retries) {
    connecting = true;
    client = Xtream.createClient(account);
    favourites = Favourites.createFavourites(localStorage, account);
    client.login().then(function () {
      return client.categories();
    }).then(function (items) {
      connecting = false;
      save(ACCOUNT_KEY, account);
      openBrowse(items);
    }).catch(function (error) {
      connecting = false;
      if (error.unreachable && retries) {
        later('connect', function () { connect(account, retries - 1); }, START_RETRY_MS);
        return;
      }
      openSetup(error.message);
      $('server').value = account.server;
      $('username').value = account.username;
      $('password').value = account.password;
    });
  }

  /* Browse */

  function indexOfId(items, id) {
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return i;
    return -1;
  }

  function startCategory(items) {
    var remembered = indexOfId(items, last.category);
    if (remembered > 0) return remembered;
    return favourites.count() ? 0 : 1;
  }

  function openBrowse(items) {
    var all = [FAVOURITES].concat(items, CHANGE_ACCOUNT);
    loadedCategory = null;
    categories.setItems(all, startCategory(all));
    show('browse');
    setColumn('categories');
    loadChannels();
  }

  function setColumn(name) {
    activeColumn = name;
    categories.setActive(name === 'categories');
    channels.setActive(name === 'channels');
    focusStar(false);
  }

  function focusStar(focused) {
    starFocused = focused;
    $('channels').classList.toggle('on-star', focused);
  }

  function showMessage(text, withStar) {
    $('browse-text').textContent = text;
    $('browse-message').className = (text ? 'visible' : '') + (withStar ? ' with-star' : '');
  }

  function showPosition() {
    $('channel-position').textContent = channels.size() ? channels.position() + ' of ' + channels.size() : '';
  }

  function setChannels(items) {
    channels.setItems(items, indexOfId(items, last.channel));
    showPosition();
    loadLogosSoon();
  }

  function clearChannels() {
    categoryRequest++;
    loadedCategory = null;
    setChannels([]);
    showMessage('');
    $('channel-title').textContent = categories.current() === CHANGE_ACCOUNT ? '' : categories.current().name;
  }

  function loadChannels() {
    var category = categories.current();
    clearChannels();
    if (category === CHANGE_ACCOUNT) return showMessage('Press OK to sign in with another account.');
    if (category === FAVOURITES) return loadFavourites();
    var request = categoryRequest;
    showMessage('Loading…');
    client.channels(category.id).then(function (items) {
      if (request !== categoryRequest) return;
      loadedCategory = category;
      showMessage(items.length ? '' : 'No channels in this category.');
      setChannels(items);
    }).catch(function (error) {
      if (request === categoryRequest) showMessage(error.message + ' Press OK to try again.');
    });
  }

  function loadFavourites() {
    loadedCategory = FAVOURITES;
    setChannels(favourites.channels());
    if (!favourites.count()) showMessage('No favourites yet. Press the yellow button on a channel, or go Right to its star.', true);
  }

  // A channel removed while Favourites is open stays listed until you leave, so a wrong press can be undone.
  function leaveChannels() {
    setColumn('categories');
    if (loadedCategory === FAVOURITES) loadChannels();
  }

  function toggleFavourite() {
    var channel = channels.current();
    if (!channel) return;
    var added = favourites.toggle(channel);
    channels.render();
    categories.render();
    showToast(added ? 'Added to favourites' : 'Removed from favourites');
  }

  function handleBrowseKey(key) {
    if (activeColumn === 'categories') handleCategoryKey(key);
    else handleChannelKey(key);
  }

  function moveCategory(delta) {
    categories.move(delta);
    clearChannels();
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
    showPosition();
    loadLogosSoon();
  }

  function handleChannelKey(key) {
    if (key === 'up') moveChannel(-1);
    if (key === 'down') moveChannel(1);
    if (key === 'channelUp') moveChannel(-VISIBLE_ROWS);
    if (key === 'channelDown') moveChannel(VISIBLE_ROWS);
    if (key === 'yellow' || (key === 'ok' && starFocused)) return toggleFavourite();
    if (key === 'right') focusStar(true);
    if (key === 'left' && starFocused) return focusStar(false);
    if (key === 'left' || key === 'back') leaveChannels();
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

  function showBanner(canToggle) {
    var channel = channels.current();
    var favourite = favourites.has(channel);
    renderLogo($('banner-logo'), channel);
    loadLogosSoon();
    $('banner-name').textContent = channel.name;
    $('banner-category').textContent = channel.number + '  ·  ' + loadedCategory.name;
    $('banner-star').classList.toggle('is-favourite', favourite);
    $('banner-favourite-text').textContent = favourite ? 'Remove from favourites' : 'Add to favourites';
    $('banner').className = 'visible' + (canToggle ? ' can-toggle' : '');
    later('banner', hideBanner, BANNER_MS);
  }

  function hideBanner() {
    $('banner').className = '';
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
      else if ($('banner').classList.contains('can-toggle')) toggleInPlayer();
      else showBanner(true);
    }
    if (key === 'left') showBanner(true);
    if (key === 'yellow') toggleInPlayer();
    if (key === 'back') closePlayer();
  }

  function toggleInPlayer() {
    toggleFavourite();
    showBanner(true);
  }

  function closePlayer() {
    hideBanner();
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
    if (exitArmed) {
      if (window.tizen) window.tizen.application.getCurrentApplication().exit();
      return;
    }
    exitArmed = true;
    later('exit', function () { exitArmed = false; }, TOAST_MS);
    showToast('Press Back again to exit');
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
    ['ChannelUp', 'ChannelDown', 'ColorF2Yellow'].forEach(function (name) {
      try { window.tizen.tvinputdevice.registerKey(name); } catch (e) { /* this remote has no such key */ }
    });
  }

  var stars = document.querySelectorAll('[data-star]');
  for (var i = 0; i < stars.length; i++) stars[i].innerHTML = STAR;
  showClock();
  setInterval(showClock, CLOCK_MS);

  var saved = load(ACCOUNT_KEY) || (window.DEFAULT_ACCOUNT && Xtream.normalizeAccount(window.DEFAULT_ACCOUNT));
  if (saved && saved.server && saved.username && saved.password) connect(saved, START_RETRIES);
  else openSetup();
})();

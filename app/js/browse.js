(function () {
  'use strict';

  var VISIBLE_ROWS = 9;
  var GRID_COLUMNS = 5;
  var GRID_ROWS = 2;
  var CATEGORY_DELAY_MS = 400;
  var FAVOURITES = { id: 'favourites' };

  Screens.browse = function (app) {
    var $ = Ui.$;
    var type = 'live';
    var cache = {};
    var column = 'categories';
    var loadedCategory = null;
    var request = 0;
    var starFocused = false;

    var categories = List.createList($('categories'), VISIBLE_ROWS, renderCategory);
    var channels = List.createList($('channels'), VISIBLE_ROWS, renderChannel);
    var grid = List.createGrid($('grid'), GRID_COLUMNS, GRID_ROWS, renderTile);
    var items = channels;

    function favourites() { return app.favourites[type]; }

    function categoryName(category) {
      return category === FAVOURITES ? app.t('favourites') : category.name;
    }

    function renderCategory(row, category) {
      if (category === FAVOURITES) Ui.child(row, 'badge is-favourite').innerHTML = Ui.icon('star');
      Ui.name(row, categoryName(category));
      if (category === FAVOURITES) Ui.child(row, 'count', favourites().count());
    }

    function renderChannel(row, channel) {
      Ui.child(row, 'number', channel.number);
      Ui.image(Ui.child(row, 'logo'), channel.logo, channel.name);
      Ui.name(row, channel.name);
      Ui.child(row, 'star' + (favourites().has(channel) ? ' is-favourite' : '')).innerHTML = Ui.icon('star');
    }

    function renderTile(tile, item) {
      var poster = Ui.child(tile, 'poster');
      Ui.image(poster, item.logo, item.name);
      app.showStoppedAt(Ui.child(tile, 'stopped'), type, item);
      if (favourites().has(item)) Ui.child(tile, 'tile-star is-favourite').innerHTML = Ui.icon('star');
      Ui.name(tile, item.name);
    }

    function lastKey() { return type === 'live' ? 'last' : 'last:' + type; }

    function indexOfId(list, id) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return i;
      return -1;
    }

    function setColumn(name) {
      column = name;
      categories.setActive(name === 'categories');
      items.setActive(name === 'items');
      focusStar(false);
    }

    function focusStar(focused) {
      starFocused = focused;
      $('channels').classList.toggle('on-star', focused);
    }

    function message(text, withStar) {
      $('browse-text').textContent = text;
      $('browse-message').className = (text ? 'visible' : '') + (withStar ? ' with-star' : '');
    }

    function showPosition() {
      $('item-position').textContent = items.size() ? app.t('position', { index: items.position(), total: items.size() }) : '';
    }

    function setItems(list) {
      items.setItems(list, indexOfId(list, (app.load(lastKey()) || {}).channel));
      showPosition();
      Ui.loadImagesSoon();
    }

    function clearItems() {
      request++;
      loadedCategory = null;
      setItems([]);
      message('');
      $('item-title').textContent = categories.current() ? categoryName(categories.current()) : '';
    }

    function loadCategories() {
      var section = type;
      categories.setItems([]);
      clearItems();
      if (cache[section]) return showCategories(cache[section]);
      message(app.t('loading'));
      app.client.categories(section).then(function (list) {
        cache[section] = list;
        if (section === type) showCategories(list);
      }).catch(function (error) {
        if (section === type) message(app.errorText(error) + ' ' + app.t('pressOkToRetry'));
      });
    }

    function showCategories(list) {
      var all = [FAVOURITES].concat(list);
      var remembered = indexOfId(all, (app.load(lastKey()) || {}).category);
      categories.setItems(all, remembered > 0 ? remembered : favourites().count() ? 0 : 1);
      loadItems();
    }

    function loadItems() {
      var category = categories.current();
      if (!category) return loadCategories();
      clearItems();
      if (category === FAVOURITES) return loadFavourites();
      var current = request;
      message(app.t('loading'));
      app.client.items(type, category.id).then(function (list) {
        if (current !== request) return;
        loadedCategory = category;
        message(list.length ? '' : app.t(type === 'live' ? 'noChannels' : 'noItems'));
        setItems(list);
      }).catch(function (error) {
        if (current === request) message(app.errorText(error) + ' ' + app.t('pressOkToRetry'));
      });
    }

    function loadFavourites() {
      loadedCategory = FAVOURITES;
      setItems(favourites().items());
      if (!favourites().count()) message(app.t(type === 'live' ? 'noFavourites' : 'noFavouriteItems'), true);
    }

    // An item removed while Favourites is open stays listed until you leave, so a wrong press can be undone.
    function leaveItems() {
      setColumn('categories');
      if (loadedCategory === FAVOURITES) loadItems();
    }

    function moveCategory(delta) {
      if (!categories.size()) return;
      categories.move(delta);
      clearItems();
      Ui.later('category', loadItems, CATEGORY_DELAY_MS);
    }

    function moveItem(delta) {
      items.move(delta);
      showPosition();
      Ui.loadImagesSoon();
    }

    function toggleFavourite() {
      if (items.current()) app.toggleFavourite(type, items.current());
      items.render();
      categories.render();
    }

    function remember() {
      app.save(lastKey(), { category: loadedCategory.id, channel: items.current().id });
    }

    function openItem() {
      remember();
      if (type !== 'live') return app.open('details', { type: type, item: items.current() });
      app.open('watch', {
        live: true,
        type: 'live',
        item: items.current,
        urls: function () { return app.client.channelUrls(items.current()); },
        subtitle: function () { return items.current().number + '  ·  ' + categoryName(loadedCategory); },
        move: moveItem,
        started: remember,
        close: function () { app.reveal('browse'); }
      });
    }

    function leave() {
      Ui.cancel('category');
      request++;
      app.open('home');
    }

    function categoryKey(key) {
      if (key === 'up') moveCategory(-1);
      if (key === 'down') moveCategory(1);
      if (key === 'channelUp') moveCategory(-VISIBLE_ROWS);
      if (key === 'channelDown') moveCategory(VISIBLE_ROWS);
      if (key === 'back') leave();
      if (key !== 'ok' && key !== 'right') return;
      if (items.size()) return setColumn('items');
      if (key === 'ok') {
        Ui.cancel('category');
        loadItems();
      }
    }

    function channelKey(key) {
      if (key === 'ok' && starFocused) return toggleFavourite();
      if (key === 'right') focusStar(true);
      if (key === 'left') starFocused ? focusStar(false) : leaveItems();
      if (key === 'up') moveItem(-1);
      if (key === 'down') moveItem(1);
      if (key === 'channelUp') moveItem(-VISIBLE_ROWS);
      if (key === 'channelDown') moveItem(VISIBLE_ROWS);
      if (key === 'ok') openItem();
    }

    function gridKey(key) {
      if (key === 'left') grid.atStart() ? leaveItems() : moveItem(-1);
      if (key === 'right') moveItem(1);
      if (key === 'up') moveItem(-GRID_COLUMNS);
      if (key === 'down') moveItem(GRID_COLUMNS);
      if (key === 'channelUp') moveItem(-GRID_COLUMNS * GRID_ROWS);
      if (key === 'channelDown') moveItem(GRID_COLUMNS * GRID_ROWS);
      if (key === 'ok') openItem();
    }

    return {
      show: function (section) {
        type = section;
        items = type === 'live' ? channels : grid;
        channels.setItems([]);
        grid.setItems([]);
        $('browse').className = type === 'live' ? 'as-list' : 'as-grid';
        $('browse-section').textContent = app.t(type);
        $('browse-ok').textContent = app.t(type === 'live' ? 'watch' : 'open');
        setColumn('categories');
        loadCategories();
      },
      reveal: function () {
        items.render();
        categories.render();
        showPosition();
        Ui.loadImagesSoon();
      },
      reset: function () { cache = {}; },
      key: function (key) {
        key = app.mirrored(key);
        if (column === 'categories') return categoryKey(key);
        if (key === 'back') return leaveItems();
        if (key === 'yellow') return toggleFavourite();
        if (type === 'live') channelKey(key);
        else gridKey(key);
      }
    };
  };
})();

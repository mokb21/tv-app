(function () {
  'use strict';

  var VISIBLE_ROWS = 9;
  var GRID_COLUMNS = 5;
  var GRID_ROWS = 2;
  var CATEGORY_DELAY_MS = 400;
  var SEARCH_LABELS = { live: 'liveSearch', movies: 'moviesSearch', series: 'seriesSearch', radio: 'radioSearch' };
  var OK_LABELS = { live: 'watch', movies: 'open', series: 'open', radio: 'listen' };
  var SEARCH = { id: 'search', label: 'search', icon: 'search' };
  var FAVOURITES = { id: 'favourites', label: 'favourites', icon: 'star' };

  Screens.browse = function (app) {
    var $ = Ui.$;
    var type = 'live';
    var cache = {};
    var indexes = {};
    var query = '';
    var visit = 0;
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
      return category.label ? app.t(category.label) : category.name;
    }

    function renderCategory(row, category) {
      if (category.icon) Ui.child(row, 'badge' + (category === FAVOURITES ? ' is-favourite' : '')).innerHTML = Ui.icon(category.icon);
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

    function isList() { return type === 'live' || type === 'radio'; }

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
      updatePreview();
    }

    function hasPreview() { return type === 'live' && app.showsPreview(); }

    function updatePreview() {
      if (hasPreview() && column === 'items' && items.current()) app.preview.show(items.current());
      else app.preview.clear();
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

    function setItems(list, selected) {
      items.setItems(list, selected === undefined ? indexOfId(list, (app.load(lastKey()) || {}).channel) : selected);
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

    function loadCategories(search) {
      var section = type;
      var current = ++visit;
      categories.setItems([]);
      clearItems();
      if (cache[section]) return showCategories(cache[section], search);
      message(app.t('loading'));
      app.client.categories(section).then(function (list) {
        cache[section] = list;
        if (current === visit) showCategories(list, search);
      }).catch(function (error) {
        if (current === visit) message(app.errorText(error) + ' ' + app.t('pressOkToRetry'));
      });
    }

    function showCategories(list, search) {
      var all = [SEARCH, FAVOURITES].concat(list);
      var remembered = indexOfId(all, (app.load(lastKey()) || {}).category);
      categories.setItems(all, search ? 0 : remembered > 0 ? remembered : favourites().count() ? 1 : 2);
      loadItems();
      if (search) openSearch();
    }

    function loadItems() {
      var category = categories.current();
      if (!category) return loadCategories();
      clearItems();
      if (category === SEARCH) return showSearch();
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

    function openSearch() {
      if (!categories.size()) return;
      if (categories.current() !== SEARCH) {
        Ui.cancel('category');
        categories.move(-categories.size());
        clearItems();
        showSearch();
      }
      setColumn('categories');
      $('search-box').classList.add('visible');
      $('search-input').value = query;
      $('search-input').focus();
    }

    function showSearch() {
      loadedCategory = SEARCH;
      if (!query) return message(app.t('searchHelp'));
      $('item-title').textContent = app.t('searchResults', { query: query });
      if (indexes[type]) return showResults(indexes[type].find(query));
      var current = request;
      var section = type;
      message(app.t('searchLoading'));
      app.client.items(section).then(function (list) {
        indexes[section] = Search.createIndex(list);
        if (current === request) showResults(indexes[section].find(query));
      }).catch(function (error) {
        if (current === request) message(app.errorText(error) + ' ' + app.t('pressOkToRetry'));
      });
    }

    function showResults(results) {
      setItems(results, 0);
      message(results.length ? '' : app.t('searchNothing', { query: query }));
      if (results.length) setColumn('items');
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

    function moveInList(delta) {
      moveItem(delta);
      updatePreview();
    }

    function toggleFavourite() {
      if (items.current()) app.toggleFavourite(type, items.current());
      items.render();
      categories.render();
    }

    function remember() {
      if (loadedCategory !== SEARCH) app.save(lastKey(), { category: loadedCategory.id, channel: items.current().id });
    }

    function openItem() {
      remember();
      if (!isList()) return app.open('details', { type: type, item: items.current() });
      app.open('watch', {
        live: true,
        running: app.preview.release(items.current()),
        type: type,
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
      visit++;
      app.preview.clear();
      app.open('home');
    }

    function categoryKey(key) {
      if (key === 'up') moveCategory(-1);
      if (key === 'down') moveCategory(1);
      if (key === 'channelUp') moveCategory(-VISIBLE_ROWS);
      if (key === 'channelDown') moveCategory(VISIBLE_ROWS);
      if (key === 'back') leave();
      if (key !== 'ok' && key !== 'right') return;
      if (key === 'ok' && categories.current() === SEARCH) return openSearch();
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
      if (key === 'up') moveInList(-1);
      if (key === 'down') moveInList(1);
      if (key === 'channelUp') moveInList(-VISIBLE_ROWS);
      if (key === 'channelDown') moveInList(VISIBLE_ROWS);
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
      show: function (options) {
        type = options.type;
        query = '';
        items = isList() ? channels : grid;
        channels.setItems([]);
        grid.setItems([]);
        $('browse').className = (isList() ? 'as-list' : 'as-grid') + (hasPreview() ? ' with-preview' : '');
        $('browse-section').textContent = app.t(type);
        $('search-label').textContent = app.t(SEARCH_LABELS[type]);
        $('browse-ok').textContent = app.t(OK_LABELS[type]);
        setColumn('categories');
        loadCategories(options.search);
      },
      reveal: function () {
        items.render();
        categories.render();
        showPosition();
        Ui.loadImagesSoon();
        updatePreview();
      },
      visibility: function (hidden) {
        if (hidden) app.preview.stop();
        else updatePreview();
      },
      reset: function () {
        cache = {};
        indexes = {};
      },
      stopEditing: function (input, finished) {
        $('search-box').classList.remove('visible');
        if (!finished) return;
        query = input.value.trim();
        clearItems();
        showSearch();
      },
      key: function (key) {
        key = app.mirrored(key);
        if (key === 'blue') return openSearch();
        if (column === 'categories') return categoryKey(key);
        if (key === 'back') return leaveItems();
        if (key === 'yellow') return toggleFavourite();
        if (isList()) channelKey(key);
        else gridKey(key);
      }
    };
  };
})();

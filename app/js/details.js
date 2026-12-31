(function () {
  'use strict';

  var VISIBLE_ROWS = 8;

  Screens.details = function (app) {
    var $ = Ui.$;
    var type;
    var item;
    var info;
    var from;
    var season = 0;
    var request = 0;
    var list = List.createList($('details-list'), VISIBLE_ROWS, renderRow);

    function renderRow(row, entry) {
      Ui.child(row, 'badge' + (entry.favourite && app.favourites[type].has(item) ? ' is-favourite' : '')).innerHTML = Ui.icon(entry.icon());
      Ui.name(row, entry.text());
      if (!entry.progressId) return;
      var fraction = app.progress.fraction(entry.progressId);
      if (fraction) Ui.child(Ui.child(row, 'row-progress'), 'row-progress-fill').style.width = Math.round(fraction * 100) + '%';
    }

    function favouriteEntry() {
      return {
        favourite: true,
        icon: function () { return 'star'; },
        text: function () { return app.t(app.favourites[type].has(item) ? 'removeFavourite' : 'addFavourite'); },
        run: toggleFavourite
      };
    }

    function hideEntry() {
      return {
        icon: function () { return 'erase'; },
        text: function () { return app.t('hideFromHome'); },
        run: function () {
          app.progress.hide(type, item.id);
          Ui.toast(app.t('hiddenFromHome'));
          showEntries();
        }
      };
    }

    function commonEntries() {
      return app.progress.isUnfinished(type, item.id) ? [favouriteEntry(), hideEntry()] : [favouriteEntry()];
    }

    function toggleFavourite() {
      app.toggleFavourite(type, item);
      list.render();
    }

    function movieEntries() {
      var id = 'movie:' + item.id;
      var resumeAt = app.progress.resumeAt(id);
      var entries = [{
        progressId: id,
        icon: function () { return 'play'; },
        text: function () { return resumeAt ? app.t('resumeAt', { time: Progress.formatTime(resumeAt) }) : app.t('play'); },
        run: function () { playMovie(id, resumeAt); }
      }];
      if (resumeAt) {
        entries.push({
          icon: function () { return 'restart'; },
          text: function () { return app.t('playFromStart'); },
          run: function () { playMovie(id, 0); }
        });
      }
      return entries.concat(commonEntries());
    }

    function playMovie(id, startAt) {
      play({
        progressId: id,
        startAt: startAt,
        urls: function () { return app.client.movieUrls(item, info.extension); },
        subtitle: function () { return info.facts.join('  ·  '); }
      });
    }

    function play(source) {
      source.type = type;
      source.item = function () { return item; };
      source.close = function () { app.reveal('details'); };
      app.open('watch', source);
    }

    function allEpisodes() {
      return info.seasons.reduce(function (all, group) { return all.concat(group.episodes); }, []);
    }

    function episodeText(episode) {
      return app.t('episode', { number: episode.number });
    }

    function episodeEntry(episode) {
      var id = 'episode:' + episode.id;
      return {
        progressId: id,
        icon: function () { return app.progress.isDone(id) ? 'done' : 'play'; },
        text: function () { return episodeText(episode) + (episode.name ? '  ·  ' + episode.name : ''); },
        run: function () { play(episodeSource(episode)); }
      };
    }

    function episodeSource(episode) {
      var id = 'episode:' + episode.id;
      return {
        progressId: id,
        startAt: app.progress.resumeAt(id),
        saved: rememberSeries,
        urls: function () { return app.client.episodeUrls(episode); },
        subtitle: function () { return app.t('season', { number: episode.season }) + '  ·  ' + episodeText(episode); },
        next: function () {
          var episodes = allEpisodes();
          var following = episodes[episodes.indexOf(episode) + 1];
          return following ? function () { play(episodeSource(following)); } : null;
        }
      };
    }

    function showSeason(index, episode) {
      season = index;
      var group = info.seasons[season];
      $('details-heading').textContent = app.t('season', { number: group.number });
      $('details-seasons').textContent = info.seasons.length > 1 ? app.t('position', { index: season + 1, total: info.seasons.length }) : '';
      $('details-arrows').classList.toggle('visible', info.seasons.length > 1);
      var common = commonEntries();
      list.setItems(common.concat(group.episodes.map(episodeEntry)), common.length + episode);
    }

    function rememberSeries() {
      if (type === 'series') app.progress.saveSeries(item, allEpisodes());
    }

    function showEntries() {
      rememberSeries();
      app.showStoppedAt($('details-stopped'), type, item);
      if (type === 'movies') return list.setItems(movieEntries());
      if (!info.seasons.length) {
        $('details-heading').textContent = app.t('noEpisodes');
        return list.setItems([favouriteEntry()]);
      }
      var episodes = allEpisodes();
      var next = episodes[app.progress.nextEpisode(episodes)];
      for (var i = 0; i < info.seasons.length; i++) {
        var position = info.seasons[i].episodes.indexOf(next);
        if (position !== -1) return showSeason(i, position);
      }
    }

    function showInfo(details) {
      Ui.image($('details-poster'), details.image, item.name);
      $('details-name').textContent = item.name;
      $('details-facts').textContent = details.facts.join('  ·  ');
      $('details-plot').textContent = details.plot;
      Ui.loadImagesSoon();
    }

    function load() {
      var current = ++request;
      info = null;
      app.showStoppedAt($('details-stopped'), type, item);
      showInfo({ image: item.logo, facts: [], plot: '' });
      $('details-heading').textContent = app.t('loading');
      $('details-seasons').textContent = '';
      $('details-arrows').classList.remove('visible');
      list.setItems([]);
      app.client[type === 'movies' ? 'movie' : 'series'](item).then(function (details) {
        if (current !== request) return;
        info = details;
        $('details-heading').textContent = '';
        showInfo(info);
        showEntries();
      }).catch(function (error) {
        if (current === request) $('details-heading').textContent = app.errorText(error) + ' ' + app.t('pressOkToRetry');
      });
    }

    function moveSeason(delta) {
      if (type !== 'series' || !info || !info.seasons[season + delta]) return;
      showSeason(season + delta, 0);
    }

    return {
      show: function (options) {
        type = options.type;
        item = options.item;
        from = options.from || 'browse';
        list.setActive(true);
        load();
      },
      reveal: showEntries,
      key: function (key) {
        key = app.mirrored(key);
        if (key === 'back') {
          request++;
          return app.reveal(from);
        }
        if (key === 'yellow') return toggleFavourite();
        if (key === 'ok') return list.size() ? list.current().run() : info ? null : load();
        if (key === 'up') list.move(-1);
        if (key === 'down') list.move(1);
        if (key === 'left') moveSeason(-1);
        if (key === 'right') moveSeason(1);
      }
    };
  };
})();

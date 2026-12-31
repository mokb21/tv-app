(function (root) {
  'use strict';

  var TIMEOUT_MS = 20000;
  var EVERYTHING_TIMEOUT_MS = 90000;

  function queryValue(text, name) {
    var match = new RegExp('[?&]' + name + '=([^&#]*)', 'i').exec(text);
    return match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : '';
  }

  function normalizeAccount(input) {
    var text = (input.server || '').trim();
    if (text && !/^https?:\/\//i.test(text)) text = 'http://' + text;
    var origin = /^https?:\/\/[^\/?#]+/i.exec(text);
    return {
      server: origin ? origin[0] : '',
      username: queryValue(text, 'username') || (input.username || '').trim(),
      password: queryValue(text, 'password') || (input.password || '').trim()
    };
  }

  function failure(code, value) {
    var error = new Error(code);
    error.code = code;
    error.value = value;
    return error;
  }

  function requestJson(url, timeout) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.timeout = timeout || TIMEOUT_MS;
      xhr.onload = function () {
        if (xhr.status === 401 || xhr.status === 403) return reject(failure('errorRefused'));
        if (xhr.status < 200 || xhr.status >= 300) return reject(failure('errorStatus', xhr.status));
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (e) {
          reject(failure('errorUnreadable'));
        }
      };
      xhr.onerror = function () { reject(failure('errorUnreachable')); };
      xhr.ontimeout = function () { reject(failure('errorTimeout')); };
      xhr.send();
    });
  }

  // Seconds since 1970. null means the account never ends, undefined that the provider does not say.
  function readEndDate(value) {
    if (value === null) return null;
    return Number(value) > 0 ? Number(value) * 1000 : undefined;
  }

  function toArray(data) {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object') return [];
    return Object.keys(data).map(function (key) { return data[key]; });
  }

  var SOURCES = {
    live: { categories: 'get_live_categories', items: 'get_live_streams' },
    movies: { categories: 'get_vod_categories', items: 'get_vod_streams' },
    series: { categories: 'get_series_categories', items: 'get_series' }
  };

  var RADIO_NAME = /radio|راديو|[اإ]ذاع/i;

  function toItem(type) {
    return function (item, index) {
      return {
        id: String(type === 'series' ? item.series_id : item.stream_id),
        number: index + 1,
        name: item.name || '—',
        logo: item.stream_icon || item.cover || '',
        extension: item.container_extension,
        hasGuide: !!item.epg_channel_id
      };
    };
  }

  function decodeText(text) {
    try { return decodeURIComponent(escape(atob(text))); } catch (e) { return text || ''; }
  }

  function toCategory(item) {
    return { id: String(item.category_id), name: item.category_name || '—' };
  }

  // Providers list radio stations among the live channels, and do not always mark every station as radio.
  function readRadio(categories, streams) {
    var groups = {};
    toArray(streams).forEach(function (stream) {
      var group = groups[stream.category_id] = groups[stream.category_id] || { streams: [], radio: 0 };
      group.streams.push(stream);
      if (stream.stream_type === 'radio_streams') group.radio++;
    });
    return toArray(categories).filter(function (category) {
      var group = groups[category.category_id];
      return group && (RADIO_NAME.test(category.category_name) || group.radio * 2 >= group.streams.length);
    }).map(function (category) {
      var radio = toCategory(category);
      radio.streams = groups[category.category_id].streams;
      return radio;
    });
  }

  function details(info, item) {
    info = info || {};
    return {
      name: info.name,
      image: info.movie_image || info.cover || item.logo,
      plot: info.plot || info.description || '',
      facts: [String(info.releasedate || info.releaseDate || '').slice(0, 4), info.genre, info.duration, Number(info.rating) ? '★ ' + info.rating : '']
        .filter(function (fact) { return fact && fact !== '00:00:00'; })
    };
  }

  function readSeasons(episodes) {
    var seasons = {};
    toArray(episodes).forEach(function (group) {
      toArray(group).forEach(function (episode) {
        var season = Number(episode.season) || 1;
        (seasons[season] = seasons[season] || []).push({
          id: String(episode.id),
          season: season,
          number: Number(episode.episode_num) || seasons[season].length + 1,
          name: episode.title || '',
          extension: episode.container_extension || 'mp4'
        });
      });
    });
    return Object.keys(seasons).map(Number).sort(function (a, b) { return a - b; }).map(function (number) {
      return { number: number, episodes: seasons[number].sort(function (a, b) { return a.number - b.number; }) };
    });
  }

  function createClient(account, request) {
    request = request || requestJson;
    var user = encodeURIComponent(account.username);
    var pass = encodeURIComponent(account.password);
    var api = account.server + '/player_api.php?username=' + user + '&password=' + pass;
    var formats = ['m3u8', 'ts'];

    var radio = null;

    function loadRadio() {
      if (!radio) {
        radio = Promise.all([
          request(api + '&action=' + SOURCES.live.categories),
          request(api + '&action=' + SOURCES.live.items, EVERYTHING_TIMEOUT_MS)
        ]).then(function (answers) { return readRadio(answers[0], answers[1]); });
        radio.catch(function () { radio = null; });
      }
      return radio;
    }

    function fileUrl(folder, id, extension) {
      return account.server + '/' + folder + '/' + user + '/' + pass + '/' + id + '.' + extension;
    }

    return {
      login: function () {
        return request(api).then(function (data) {
          var info = data && data.user_info;
          if (!info || Number(info.auth) !== 1) throw failure('errorLogin');
          if (info.status && info.status !== 'Active') throw failure('errorInactive', info.status);
          var allowed = toArray(info.allowed_output_formats);
          var usable = ['m3u8', 'ts'].filter(function (format) { return allowed.indexOf(format) !== -1; });
          if (usable.length) formats = usable;
          return { endsAt: readEndDate(info.exp_date) };
        });
      },
      categories: function (type) {
        if (type === 'radio') return loadRadio();
        return request(api + '&action=' + SOURCES[type].categories).then(function (data) {
          return toArray(data).map(toCategory);
        });
      },
      // Without a category the provider returns the whole section, which can be large.
      items: function (type, categoryId) {
        if (type === 'radio') {
          return loadRadio().then(function (categories) {
            return categories.reduce(function (all, category) {
              return categoryId === undefined || category.id === categoryId ? all.concat(category.streams) : all;
            }, []).map(toItem(type));
          });
        }
        var filter = categoryId === undefined ? '' : '&category_id=' + encodeURIComponent(categoryId);
        return request(api + '&action=' + SOURCES[type].items + filter, filter ? TIMEOUT_MS : EVERYTHING_TIMEOUT_MS).then(function (data) {
          return toArray(data).map(toItem(type));
        });
      },
      guide: function (channel) {
        return request(api + '&action=get_short_epg&limit=4&stream_id=' + channel.id).then(function (data) {
          return toArray(data && data.epg_listings).map(function (programme) {
            return { title: decodeText(programme.title), start: Number(programme.start_timestamp) * 1000, end: Number(programme.stop_timestamp) * 1000 };
          }).filter(function (programme) { return programme.title && programme.start && programme.end; });
        });
      },
      movie: function (item) {
        return request(api + '&action=get_vod_info&vod_id=' + item.id).then(function (data) {
          var movie = details(data && data.info, item);
          movie.name = (data && data.movie_data && data.movie_data.name) || movie.name;
          movie.extension = (data && data.movie_data && data.movie_data.container_extension) || item.extension || 'mp4';
          return movie;
        });
      },
      series: function (item) {
        return request(api + '&action=get_series_info&series_id=' + item.id).then(function (data) {
          var series = details(data && data.info, item);
          series.seasons = readSeasons(data && data.episodes);
          return series;
        });
      },
      channelUrls: function (channel) {
        return formats.map(function (format) { return fileUrl('live', channel.id, format); });
      },
      movieUrls: function (item, extension) { return [fileUrl('movie', item.id, extension)]; },
      episodeUrls: function (episode) { return [fileUrl('series', episode.id, episode.extension)]; }
    };
  }

  var exported = { normalizeAccount: normalizeAccount, createClient: createClient, requestJson: requestJson };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Xtream = exported;
})(this);

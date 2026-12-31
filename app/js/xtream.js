(function (root) {
  'use strict';

  var TIMEOUT_MS = 20000;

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

  function unreachable(message) {
    var error = new Error(message);
    error.unreachable = true;
    return error;
  }

  function requestJson(url) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.timeout = TIMEOUT_MS;
      xhr.onload = function () {
        if (xhr.status === 401 || xhr.status === 403) return reject(new Error('The server refused this account.'));
        if (xhr.status < 200 || xhr.status >= 300) return reject(new Error('The server answered with error ' + xhr.status + '.'));
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (e) {
          reject(new Error('The server sent an answer the app cannot read.'));
        }
      };
      xhr.onerror = function () { reject(unreachable('Cannot reach the server. Check the address and the network.')); };
      xhr.ontimeout = function () { reject(unreachable('The server took too long to answer.')); };
      xhr.send();
    });
  }

  function toArray(data) {
    if (Array.isArray(data)) return data;
    if (!data || typeof data !== 'object') return [];
    return Object.keys(data).map(function (key) { return data[key]; });
  }

  function createClient(account, request) {
    request = request || requestJson;
    var user = encodeURIComponent(account.username);
    var pass = encodeURIComponent(account.password);
    var api = account.server + '/player_api.php?username=' + user + '&password=' + pass;
    var formats = ['m3u8', 'ts'];

    return {
      login: function () {
        return request(api).then(function (data) {
          var info = data && data.user_info;
          if (!info || Number(info.auth) !== 1) throw new Error('Wrong username or password.');
          if (info.status && info.status !== 'Active') throw new Error('This account is ' + String(info.status).toLowerCase() + '.');
          var allowed = toArray(info.allowed_output_formats);
          var usable = ['m3u8', 'ts'].filter(function (format) { return allowed.indexOf(format) !== -1; });
          if (usable.length) formats = usable;
        });
      },
      categories: function () {
        return request(api + '&action=get_live_categories').then(function (data) {
          return toArray(data).map(function (item) {
            return { id: String(item.category_id), name: item.category_name || 'Unnamed' };
          });
        });
      },
      channels: function (categoryId) {
        return request(api + '&action=get_live_streams&category_id=' + encodeURIComponent(categoryId)).then(function (data) {
          return toArray(data).map(function (item, index) {
            return { id: String(item.stream_id), number: index + 1, name: item.name || 'Unnamed', logo: item.stream_icon || '' };
          });
        });
      },
      streamUrls: function (channel) {
        return formats.map(function (format) {
          return account.server + '/live/' + user + '/' + pass + '/' + channel.id + '.' + format;
        });
      }
    };
  }

  var exported = { normalizeAccount: normalizeAccount, createClient: createClient };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Xtream = exported;
})(this);

(function (root) {
  'use strict';

  function createFavourites(storage, account, type) {
    var key = 'favourites:' + account.server + '|' + account.username + (type && type !== 'live' ? ':' + type : '');
    var items = read();

    function read() {
      try {
        var saved = JSON.parse(storage.getItem(key));
        return Array.isArray(saved) ? saved : [];
      } catch (e) {
        return [];
      }
    }

    function indexOf(id) {
      for (var i = 0; i < items.length; i++) if (items[i].id === id) return i;
      return -1;
    }

    return {
      has: function (channel) { return indexOf(channel.id) !== -1; },
      count: function () { return items.length; },
      items: function () {
        return items.map(function (item, index) {
          return { id: item.id, number: index + 1, name: item.name, logo: item.logo, extension: item.extension, hasGuide: item.hasGuide };
        });
      },
      toggle: function (channel) {
        var index = indexOf(channel.id);
        if (index === -1) items.push({ id: channel.id, name: channel.name, logo: channel.logo, extension: channel.extension, hasGuide: channel.hasGuide });
        else items.splice(index, 1);
        storage.setItem(key, JSON.stringify(items));
        return index === -1;
      }
    };
  }

  var exported = { createFavourites: createFavourites };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Favourites = exported;
})(this);

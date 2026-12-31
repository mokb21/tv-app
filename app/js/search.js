(function (root) {
  'use strict';

  function simplify(text) {
    return String(text).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
      .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ٱ/g, 'ا')
      .replace(/[\u0660-\u0669]/g, function (digit) { return digit.charCodeAt(0) - 0x660; });
  }

  // Simplified names are kept, so only the first search has to prepare the whole list.
  function createIndex(items) {
    var names = items.map(function (item) { return simplify(item.name); });

    return {
      find: function (query) {
        var text = simplify(query).trim();
        var words = text.split(/\s+/);
        if (!text) return [];
        var first = [];
        var others = [];
        names.forEach(function (name, index) {
          if (!words.every(function (word) { return name.indexOf(word) !== -1; })) return;
          (name.indexOf(text) === 0 ? first : others).push(items[index]);
        });
        return first.concat(others).map(function (item, index) {
          return { id: item.id, number: index + 1, name: item.name, logo: item.logo, extension: item.extension, hasGuide: item.hasGuide };
        });
      }
    };
  }

  var exported = { createIndex: createIndex };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Search = exported;
})(this);

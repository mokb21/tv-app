(function (root) {
  'use strict';

  function windowTop(top, index, visible, total) {
    if (index < top) top = index;
    if (index >= top + visible) top = index - visible + 1;
    return Math.max(0, Math.min(top, total - visible));
  }

  function step(index, delta, total) {
    if (!total) return 0;
    if (Math.abs(delta) === 1) return (index + delta + total) % total;
    return Math.max(0, Math.min(total - 1, index + delta));
  }

  function gridStep(index, delta, total, columns) {
    var next = index + delta;
    if (next < 0) return delta <= -columns ? index % columns : 0;
    if (next < total) return next;
    var onLastRow = Math.floor(index / columns) === Math.floor((total - 1) / columns);
    return onLastRow ? index : total - 1;
  }

  // Only the visible rows exist in the page, so a list of thousands stays fast on a TV.
  function createList(element, visible, renderRow) {
    var items = [];
    var index = 0;
    var top = 0;
    var rows = [];
    for (var i = 0; i < visible; i++) {
      var row = document.createElement('div');
      element.appendChild(row);
      rows.push(row);
    }

    function render() {
      top = windowTop(top, index, visible, items.length);
      rows.forEach(function (row, offset) {
        var item = items[top + offset];
        row.className = 'row' + (item ? '' : ' empty') + (item && top + offset === index ? ' selected' : '');
        row.textContent = '';
        if (item) renderRow(row, item);
      });
    }

    return {
      setItems: function (next, selected) {
        items = next;
        index = Math.max(0, Math.min(selected || 0, items.length - 1));
        top = 0;
        render();
      },
      move: function (delta) {
        index = step(index, delta, items.length);
        render();
      },
      render: render,
      current: function () { return items[index]; },
      size: function () { return items.length; },
      position: function () { return items.length ? index + 1 : 0; },
      setActive: function (active) { element.classList.toggle('active', active); }
    };
  }

  function createGrid(element, columns, visibleRows, renderTile) {
    var items = [];
    var index = 0;
    var top = 0;
    var tiles = [];
    for (var i = 0; i < columns * visibleRows; i++) {
      var tile = document.createElement('div');
      element.appendChild(tile);
      tiles.push(tile);
    }

    function render() {
      top = windowTop(top, Math.floor(index / columns), visibleRows, Math.ceil(items.length / columns));
      tiles.forEach(function (tile, offset) {
        var position = top * columns + offset;
        var item = items[position];
        tile.className = 'tile' + (item ? '' : ' empty') + (item && position === index ? ' selected' : '');
        tile.textContent = '';
        if (item) renderTile(tile, item);
      });
    }

    return {
      setItems: function (next, selected) {
        items = next;
        index = Math.max(0, Math.min(selected || 0, items.length - 1));
        top = 0;
        render();
      },
      move: function (delta) {
        index = gridStep(index, delta, items.length, columns);
        render();
      },
      render: render,
      atStart: function () { return index % columns === 0; },
      current: function () { return items[index]; },
      size: function () { return items.length; },
      position: function () { return items.length ? index + 1 : 0; },
      setActive: function (active) { element.classList.toggle('active', active); }
    };
  }

  var exported = { createList: createList, createGrid: createGrid, windowTop: windowTop, step: step, gridStep: gridStep };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.List = exported;
})(this);

(function (root) {
  'use strict';

  var IMAGE_DELAY_MS = 200;
  var TOAST_MS = 2500;

  var ICONS = {
    star: 'M12 2.8l2.85 5.8 6.4.92-4.63 4.5 1.1 6.38L12 17.4l-5.72 3 1.1-6.38-4.63-4.5 6.4-.92z',
    live: 'M4 7h16v11H4zM8 3l4 4 4-4M9 21h6',
    movies: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9.7h4M4 14.3h4M16 9.7h4M16 14.3h4',
    series: 'M7 8h13v12H7zM4 16V4h13M11.5 11.5v5l4-2.5z',
    radio: 'M4 9h16v11H4zM6.5 9L17 4M8.7 12a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM14.5 12.5h3M14.5 16.5h3',
    erase: 'M9 6h11v12H9l-6-6zM12 9.5l5 5M17 9.5l-5 5',
    settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
    play: 'M7 4.5v15l12-7.5z',
    pause: 'M8 5v14M16 5v14',
    restart: 'M5 4v5h5M5.5 9a8 8 0 1 1-1.3 5',
    back: 'M9 5L4 10l5 5M4 10h11a5 5 0 0 1 0 10h-4',
    search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20',
    left: 'M19 12H5M11 6l-6 6 6 6',
    right: 'M5 12h14M13 6l6 6-6 6',
    updown: 'M6 9.5l6-6 6 6M6 14.5l6 6 6-6',
    done: 'M5 12.5l4.5 4.5L19 7.5'
  };

  var timers = {};
  var images = {};

  function $(id) { return document.getElementById(id); }

  function each(selector, callback) {
    var elements = document.querySelectorAll(selector);
    for (var i = 0; i < elements.length; i++) callback(elements[i]);
  }

  function icon(name) {
    return '<svg viewBox="0 0 24 24"><path d="' + ICONS[name] + '"/></svg>';
  }

  function child(parent, className, text) {
    var element = document.createElement('span');
    element.className = className;
    if (text !== undefined) element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function name(parent, text) {
    var element = child(parent, 'name', text);
    element.dir = 'auto';
    return element;
  }

  function later(id, callback, delay) {
    clearTimeout(timers[id]);
    timers[id] = setTimeout(callback, delay);
  }

  function cancel(id) { clearTimeout(timers[id]); }

  function image(element, url, title) {
    var ready = images[url];
    var initial = /[A-Za-z0-9\u0600-\u06FF]/.exec(title);
    element.style.backgroundImage = ready ? 'url("' + ready + '")' : '';
    element.textContent = ready || !initial ? '' : initial[0].toUpperCase();
    element.setAttribute('data-image', url || '');
    element.imageTitle = title;
  }

  function loadImage(url) {
    if (url in images || !/^https?:\/\//i.test(url)) return;
    images[url] = '';
    var loader = new Image();
    loader.onload = function () {
      images[url] = loader.src.replace(/"/g, '%22');
      each('[data-image]', function (element) {
        if (element.getAttribute('data-image') === url) image(element, url, element.imageTitle);
      });
    };
    loader.src = url;
  }

  function loadImagesSoon() {
    later('images', function () {
      each('[data-image]', function (element) { loadImage(element.getAttribute('data-image')); });
    }, IMAGE_DELAY_MS);
  }

  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('visible');
    later('toast', function () { $('toast').classList.remove('visible'); }, TOAST_MS);
  }

  function showClock() {
    var now = new Date();
    each('[data-clock]', function (element) {
      element.textContent = now.getHours() + ':' + ('0' + now.getMinutes()).slice(-2);
    });
  }

  root.Ui = {
    $: $, each: each, icon: icon, child: child, name: name, later: later, cancel: cancel,
    image: image, loadImagesSoon: loadImagesSoon, toast: toast, showClock: showClock
  };
  root.Screens = {};
})(this);

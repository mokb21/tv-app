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
    sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 1.8v2.2M12 20v2.2M1.8 12H4M20 12h2.2M4.8 4.8l1.5 1.5M17.7 17.7l1.5 1.5M4.8 19.2l1.5-1.5M17.7 6.3l1.5-1.5',
    moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
    cloud: 'M7 18.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.5 1.6 3.8 3.8 0 0 1-.6 7.4z',
    rain: 'M7 14.5a4 4 0 0 1-.4-8 6 6 0 0 1 11.5 1.6 3.3 3.3 0 0 1-.6 6.4zM8 17.8l-1 3.4M12.5 17.8l-1 3.4M17 17.8l-1 3.4',
    snow: 'M7 14.5a4 4 0 0 1-.4-8 6 6 0 0 1 11.5 1.6 3.3 3.3 0 0 1-.6 6.4zM7.5 18.5v.1M12 18.5v.1M16.5 18.5v.1M9.7 21.4v.1M14.3 21.4v.1',
    storm: 'M7 14.5a4 4 0 0 1-.4-8 6 6 0 0 1 11.5 1.6 3.3 3.3 0 0 1-.6 6.4zM13 14.5l-3 4h4l-3 4',
    fog: 'M4 7h16M7 11.5h13M4 16h13M8 20.5h12',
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

  function toast(text, duration) {
    $('toast').textContent = text;
    $('toast').classList.add('visible');
    later('toast', function () { $('toast').classList.remove('visible'); }, duration || TOAST_MS);
  }

  function showClock(text, weather) {
    each('[data-clock]', function (element) {
      element.textContent = '';
      if (weather) {
        child(element, 'weather weather-' + weather.icon).innerHTML = icon(weather.icon);
        child(element, 'degrees', weather.degrees + '°').dir = 'ltr';
      }
      child(element, 'time', text);
    });
  }

  root.Ui = {
    $: $, each: each, icon: icon, child: child, name: name, later: later, cancel: cancel,
    image: image, loadImagesSoon: loadImagesSoon, toast: toast, showClock: showClock
  };
  root.Screens = {};
})(this);

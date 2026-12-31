(function (root) {
  'use strict';

  // The TV has one player. The stage lends it to one listener at a time, full screen or inside an element.
  root.createStage = function (container) {
    var avplay = window.webapis && window.webapis.avplay;
    var backend = avplay ? Player.avplayBackend(avplay, container) : Player.html5Backend(container);
    var nothing = { onState: function () {}, onSubtitle: function () {} };
    var listener = nothing;
    var player = Player.createPlayer(backend, function (state) { listener.onState(state); }, function (text, duration) {
      if (listener.onSubtitle) listener.onSubtitle(text, duration);
    });

    function showIn(element) {
      var box = element ? element.getBoundingClientRect() : { left: 0, top: 0, width: 1920, height: 1080 };
      ['left', 'top', 'width', 'height'].forEach(function (side) { container.style[side] = Math.round(box[side]) + 'px'; });
      backend.setWindow(Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height));
    }

    return {
      play: function (urls, options) {
        listener = options;
        showIn(options.element);
        player.play(urls, options.file);
      },
      // Keeps the stream running and gives it to another listener.
      handOver: function (options) {
        listener = options;
        showIn(options.element);
      },
      stop: function () {
        listener = nothing;
        player.stop();
      },
      pause: player.pause,
      resume: player.resume,
      seek: player.seek,
      time: player.time,
      tracks: function () { return backend.tracks(); },
      selectAudio: function (index) { backend.selectAudio(index); },
      selectSubtitle: function (index) { backend.selectSubtitle(index); }
    };
  };
})(this);

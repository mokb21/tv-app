(function () {
  'use strict';

  var PIN_LENGTH = 4;
  var COLUMNS = 3;
  var BLANK = 9;
  var BUTTONS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];
  var MOVES = { left: -1, right: 1, up: -COLUMNS, down: COLUMNS };

  Screens.pin = function (app) {
    var $ = Ui.$;
    var buttons = BUTTONS.map(function (label) {
      var button = Ui.child($('pin-pad'), 'pin-button' + (label ? '' : ' blank'), label === 'delete' ? '' : label);
      if (label === 'delete') button.innerHTML = Ui.icon('erase');
      return button;
    });
    var options;
    var index;
    var typed;
    var first;

    function render() {
      buttons.forEach(function (button, position) { button.classList.toggle('focused', position === index); });
      Ui.each('#pin-dots i', function (dot) { dot.className = ''; });
      for (var i = 0; i < typed.length; i++) $('pin-dots').children[i].className = 'filled';
    }

    function ask(heading, message) {
      typed = '';
      $('pin-title').textContent = app.t(heading);
      $('pin-message').textContent = message ? app.t(message) : '';
      render();
    }

    function title() {
      if (options.create) return 'pinCreate';
      if (!options.locked) return 'pinEnter';
      return app.lock.isTimeUp() ? 'timeUp' : 'locked';
    }

    function start() {
      first = '';
      ask(title(), !options.locked ? '' : app.lock.isTimeUp() ? 'timeUpHelp' : 'lockedHelp');
    }

    function finish() {
      if (!options.create) {
        if (app.lock.isPin(typed)) return options.done();
        return ask(title(), 'pinWrong');
      }
      if (!first) {
        first = typed;
        return ask('pinRepeat');
      }
      if (first !== typed) {
        first = '';
        return ask('pinCreate', 'pinDifferent');
      }
      app.lock.setPin(typed);
      options.done();
    }

    function press(label) {
      if (label === 'delete') typed = typed.slice(0, -1);
      else typed += label;
      render();
      if (typed.length === PIN_LENGTH) finish();
    }

    function move(direction) {
      var next = index + MOVES[direction];
      var sameRow = Math.floor(next / COLUMNS) === Math.floor(index / COLUMNS);
      if (next === BLANK && direction === 'down') next++;
      if (next < 0 || next >= BUTTONS.length || next === BLANK) return;
      if ((direction === 'left' || direction === 'right') && !sameRow) return;
      index = next;
      render();
    }

    return {
      show: function (next) {
        options = next;
        index = 4;
        start();
      },
      key: function (key) {
        if (/^\d$/.test(key)) return press(key);
        if (key === 'ok') return press(BUTTONS[index]);
        if (key === 'back') return options.locked ? app.confirmExit() : app.open('settings');
        if (MOVES[key]) move(key);
      }
    };
  };
})();

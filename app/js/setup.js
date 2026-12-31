(function () {
  'use strict';

  var LANGUAGE_FIELD = 0;
  var SERVER_FIELD = 1;
  var CONNECT_FIELD = 4;
  var INPUTS = ['server', 'username', 'password'];

  Screens.setup = function (app) {
    var $ = Ui.$;
    var fields = document.querySelectorAll('[data-field]');
    var index = SERVER_FIELD;
    var cancellable = false;
    var connecting = false;

    function focus(next) {
      index = Math.max(0, Math.min(fields.length - 1, next));
      for (var i = 0; i < fields.length; i++) fields[i].classList.toggle('focused', i === index);
    }

    function message(text) { $('setup-message').textContent = text; }

    function submit() {
      if (connecting) return;
      var account = Xtream.normalizeAccount({ server: $('server').value, username: $('username').value, password: $('password').value });
      if (!account.server || !account.username || !account.password) return message(app.t('fillIn'));
      connecting = true;
      message(app.t('connecting'));
      app.connect(account).catch(function () { /* the screen already shows the error */ }).then(function () { connecting = false; });
    }

    return {
      show: function (options) {
        options = options || {};
        var account = options.account || {};
        cancellable = !!options.cancellable;
        INPUTS.forEach(function (id) { $(id).value = account[id] || ''; });
        message(options.error || '');
        focus(options.error ? CONNECT_FIELD : SERVER_FIELD);
      },
      key: function (key) {
        if (key === 'up') focus(index - 1);
        if (key === 'down') focus(index + 1);
        if (key === 'back') return cancellable ? app.open('settings') : app.confirmExit();
        if (key !== 'ok') return;
        if (index === CONNECT_FIELD) return submit();
        if (index === LANGUAGE_FIELD) {
          message('');
          return app.switchLanguage();
        }
        fields[index].classList.add('editing');
        fields[index].querySelector('input').focus();
      },
      stopEditing: function (input, finished) {
        input.blur();
        fields[index].classList.remove('editing');
        if (finished) focus(index + 1);
      }
    };
  };
})();

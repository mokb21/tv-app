(function (root) {
  'use strict';

  var TEXTS = {
    en: {
      otherLanguage: 'العربية',
      signIn: 'Sign in',
      live: 'Channels',
      movies: 'Movies',
      series: 'Series',
      settings: 'Settings',
      liveHelp: 'Watch live TV',
      moviesHelp: 'Films, ready any time',
      seriesHelp: 'Seasons and episodes',
      language: 'Language · اللغة',
      languageName: 'English',
      noItems: 'Nothing in this category.',
      noFavouriteItems: 'No favourites yet. Press the 4 dots button, then yellow, to add one.',
      play: 'Play',
      resumeAt: 'Continue from {time}',
      playFromStart: 'Play from the start',
      season: 'Season {number}',
      episode: 'Episode {number}',
      noEpisodes: 'No episodes found.',
      open: 'Open',
      videoFailed: 'This video is not working right now. Press OK to try again.',
      signInHelp: 'Use the details from your provider, or put the full M3U link in the first field.',
      server: 'Server or M3U link',
      username: 'Username',
      password: 'Password',
      connect: 'Connect',
      connecting: 'Connecting…',
      fillIn: 'Fill in the server, username and password.',
      categories: 'Categories',
      favourites: 'Favourites',
      changeAccount: 'Change account',
      position: '{index} of {total}',
      loading: 'Loading…',
      noChannels: 'No channels in this category.',
      noFavourites: 'No favourites yet. Press the yellow button on a channel, or go Right to its star.',
      pressOkToRetry: 'Press OK to try again.',
      watch: 'Watch',
      favourite: 'Favourite',
      page: 'Change page',
      goBack: 'Go back',
      addFavourite: 'Add to favourites',
      removeFavourite: 'Remove from favourites',
      addedFavourite: 'Added to favourites',
      removedFavourite: 'Removed from favourites',
      reconnecting: 'Reconnecting…',
      channelFailed: 'This channel is not working right now. Press OK to try again.',
      exit: 'Press Back again to exit',
      errorRefused: 'The server refused this account.',
      errorStatus: 'The server answered with error {value}.',
      errorUnreadable: 'The server sent an answer the app cannot read.',
      errorUnreachable: 'Cannot reach the server. Check the address and the network.',
      errorTimeout: 'The server took too long to answer.',
      errorLogin: 'Wrong username or password.',
      errorInactive: 'This account is not active ({value}).',
      errorUnexpected: 'Something went wrong.'
    },
    ar: {
      otherLanguage: 'English',
      signIn: 'تسجيل الدخول',
      live: 'القنوات',
      movies: 'الأفلام',
      series: 'المسلسلات',
      settings: 'الإعدادات',
      liveHelp: 'شاهد البث المباشر',
      moviesHelp: 'أفلام في أي وقت',
      seriesHelp: 'مواسم وحلقات',
      language: 'اللغة · Language',
      languageName: 'العربية',
      noItems: 'لا يوجد شيء في هذه الفئة.',
      noFavouriteItems: 'لا توجد عناصر مفضلة بعد. اضغط زر النقاط الأربع ثم الأصفر للإضافة.',
      play: 'تشغيل',
      resumeAt: 'متابعة من {time}',
      playFromStart: 'التشغيل من البداية',
      season: 'الموسم {number}',
      episode: 'الحلقة {number}',
      noEpisodes: 'لم يتم العثور على حلقات.',
      open: 'فتح',
      videoFailed: 'هذا الفيديو لا يعمل حاليًا. اضغط OK للمحاولة مرة أخرى.',
      signInHelp: 'أدخل البيانات التي حصلت عليها من مزوّد الخدمة، أو ضع رابط M3U الكامل في الحقل الأول.',
      server: 'الخادم أو رابط M3U',
      username: 'اسم المستخدم',
      password: 'كلمة المرور',
      connect: 'اتصال',
      connecting: 'جارٍ الاتصال…',
      fillIn: 'أدخل الخادم واسم المستخدم وكلمة المرور.',
      categories: 'الفئات',
      favourites: 'المفضلة',
      changeAccount: 'تغيير الحساب',
      position: '{index} من {total}',
      loading: 'جارٍ التحميل…',
      noChannels: 'لا توجد قنوات في هذه الفئة.',
      noFavourites: 'لا توجد قنوات مفضلة بعد. اضغط الزر الأصفر على أي قناة، أو انتقل يسارًا إلى النجمة.',
      pressOkToRetry: 'اضغط OK للمحاولة مرة أخرى.',
      watch: 'مشاهدة',
      favourite: 'المفضلة',
      page: 'تغيير الصفحة',
      goBack: 'رجوع',
      addFavourite: 'إضافة إلى المفضلة',
      removeFavourite: 'إزالة من المفضلة',
      addedFavourite: 'تمت الإضافة إلى المفضلة',
      removedFavourite: 'تمت الإزالة من المفضلة',
      reconnecting: 'جارٍ إعادة الاتصال…',
      channelFailed: 'هذه القناة لا تعمل حاليًا. اضغط OK للمحاولة مرة أخرى.',
      exit: 'اضغط زر الرجوع مرة أخرى للخروج',
      errorRefused: 'رفض الخادم هذا الحساب.',
      errorStatus: 'أعاد الخادم الخطأ {value}.',
      errorUnreadable: 'أرسل الخادم ردًا لا يستطيع التطبيق قراءته.',
      errorUnreachable: 'تعذّر الوصول إلى الخادم. تحقق من العنوان والشبكة.',
      errorTimeout: 'استغرق الخادم وقتًا طويلًا للرد.',
      errorLogin: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
      errorInactive: 'هذا الحساب غير نشط ({value}).',
      errorUnexpected: 'حدث خطأ ما.'
    }
  };

  function createI18n(saved, deviceLanguage) {
    var language = TEXTS[saved] ? saved : /^ar/i.test(deviceLanguage || '') ? 'ar' : 'en';

    return {
      language: function () { return language; },
      isRtl: function () { return language === 'ar'; },
      toggle: function () {
        language = language === 'ar' ? 'en' : 'ar';
        return language;
      },
      t: function (key, values) {
        return TEXTS[language][key].replace(/\{(\w+)\}/g, function (match, name) { return values[name]; });
      }
    };
  }

  var exported = { createI18n: createI18n, TEXTS: TEXTS };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.I18n = exported;
})(this);

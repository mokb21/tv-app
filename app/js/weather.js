(function (root) {
  'use strict';

  var CITIES_URL = 'https://geocoding-api.open-meteo.com/v1/search?count=6&name=';
  var NOW_URL = 'https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code,is_day';

  // World Meteorological Organization weather codes
  function iconFor(code, isDay) {
    if (code <= 1) return isDay ? 'sun' : 'moon';
    if (code <= 3) return 'cloud';
    if (code <= 48) return 'fog';
    if (code >= 95) return 'storm';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    return 'rain';
  }

  function createWeather(request) {
    return {
      cities: function (name, language) {
        return request(CITIES_URL + encodeURIComponent(name) + '&language=' + language).then(function (data) {
          return ((data && data.results) || []).map(function (city) {
            return {
              name: city.name,
              place: [city.admin1, city.country].filter(function (part) { return part && part !== city.name; }).join(' · '),
              latitude: city.latitude,
              longitude: city.longitude
            };
          });
        });
      },
      now: function (city) {
        return request(NOW_URL + '&latitude=' + city.latitude + '&longitude=' + city.longitude).then(function (data) {
          return { degrees: Math.round(data.current.temperature_2m) || 0, icon: iconFor(data.current.weather_code, data.current.is_day === 1) };
        });
      }
    };
  }

  var exported = { createWeather: createWeather, iconFor: iconFor };
  if (typeof module !== 'undefined') module.exports = exported;
  else root.Weather = exported;
})(this);

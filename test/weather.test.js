const test = require('node:test');
const assert = require('node:assert/strict');
const { createWeather, iconFor } = require('../app/js/weather.js');

test('every kind of weather has its icon', () => {
  assert.deepEqual([iconFor(0, true), iconFor(1, false), iconFor(3, true), iconFor(45, true)], ['sun', 'moon', 'cloud', 'fog']);
  assert.deepEqual([51, 65, 82, 71, 77, 85, 86, 95, 99].map((code) => iconFor(code, true)), ['rain', 'rain', 'rain', 'snow', 'snow', 'snow', 'snow', 'storm', 'storm']);
});

test('finds cities, also when nothing matches', async () => {
  const urls = [];
  const weather = createWeather(async (url) => { urls.push(url); return /zz/.test(url) ? { generationtime_ms: 1 } : { results: [{ name: 'Paris', admin1: 'Paris', country: 'France', latitude: 48.8, longitude: 2.3 }] }; });
  assert.deepEqual(await weather.cities('San José', 'ar'), [{ name: 'Paris', place: 'France', latitude: 48.8, longitude: 2.3 }]);
  assert.match(urls[0], /name=San%20Jos%C3%A9&language=ar$/);
  assert.deepEqual(await weather.cities('zz', 'en'), []);
});

test('rounds the temperature and never shows -0', async () => {
  const at = (temperature_2m) => createWeather(async () => ({ current: { temperature_2m, weather_code: 3, is_day: 0 } })).now({ latitude: 1, longitude: 2 });
  assert.deepEqual(await at(27.6), { degrees: 28, icon: 'cloud' });
  assert.ok(Object.is((await at(-0.3)).degrees, 0));
});

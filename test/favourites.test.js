const test = require('node:test');
const assert = require('node:assert/strict');
const { createFavourites } = require('../app/js/favourites.js');

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } };
}

const account = { server: 'http://tv.test', username: 'me' };
const news = { id: '7', number: 31, name: 'News', logo: 'n.png' };
const sport = { id: '9', number: 2, name: 'Sport', logo: '' };

test('adds, keeps after a restart and removes a favourite', () => {
  const storage = memoryStorage();
  const favourites = createFavourites(storage, account);
  assert.equal(favourites.toggle(news), true);
  favourites.toggle(sport);
  const reopened = createFavourites(storage, account);
  assert.deepEqual(reopened.items().map((c) => [c.number, c.name]), [[1, 'News'], [2, 'Sport']]);
  assert.equal(reopened.toggle(news), false);
  assert.equal(reopened.has(news), false);
  assert.equal(reopened.count(), 1);
});

test('each account has its own favourites', () => {
  const storage = memoryStorage();
  createFavourites(storage, account).toggle(news);
  assert.equal(createFavourites(storage, { ...account, username: 'other' }).count(), 0);
});

test('damaged saved data starts an empty list', () => {
  const storage = memoryStorage({ 'favourites:http://tv.test|me': '{oops' });
  assert.equal(createFavourites(storage, account).count(), 0);
});

test('channels, movies and series are kept apart', () => {
  const storage = memoryStorage();
  createFavourites(storage, account).toggle(news);
  const movies = createFavourites(storage, account, 'movies');
  movies.toggle({ id: '7', name: 'Film', logo: '', extension: 'mkv' });
  assert.equal(movies.items()[0].extension, 'mkv');
  assert.equal(createFavourites(storage, account, 'live').items()[0].name, 'News');
  assert.equal(createFavourites(storage, account, 'series').count(), 0);
});

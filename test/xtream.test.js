const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeAccount, createClient } = require('../app/js/xtream.js');

const account = { server: 'http://tv.test:80', username: 'a b', password: 'p/1' };
const loginWith = (user_info) => createClient(account, async () => ({ user_info })).login();

test('adds http:// and drops the path from the server address', () => {
  assert.deepEqual(normalizeAccount({ server: ' tv.test:80/ ', username: 'u ', password: 'p' }), { server: 'http://tv.test:80', username: 'u', password: 'p' });
});

test('reads the whole account from an M3U link', () => {
  const link = 'http://tv.test:80/get.php?username=me&password=x%2Fy&type=m3u_plus';
  assert.deepEqual(normalizeAccount({ server: link }), { server: 'http://tv.test:80', username: 'me', password: 'x/y' });
});

test('login rejects a wrong password and an expired account', async () => {
  await assert.rejects(loginWith({ auth: 0 }), { code: 'errorLogin' });
  await assert.rejects(loginWith({ auth: '1', status: 'Expired' }), { code: 'errorInactive', value: 'Expired' });
  await loginWith({ auth: '1', status: 'Active' });
});

test('stream links are escaped and use the formats the account allows', async () => {
  const client = createClient(account, async () => ({ user_info: { auth: 1, allowed_output_formats: ['ts', 'rtmp'] } }));
  assert.equal(client.channelUrls({ id: '7' }).length, 2);
  await client.login();
  assert.deepEqual(client.channelUrls({ id: '7' }), ['http://tv.test:80/live/a%20b/p%2F1/7.ts']);
});

test('reads lists sent as an object as well as an array', async () => {
  const client = createClient(account, async () => ({ 0: { category_id: 3, category_name: 'News' } }));
  assert.deepEqual(await client.categories('live'), [{ id: '3', name: 'News' }]);
});

test('movies keep their file type and link', async () => {
  const client = createClient(account, async (url) => (/get_vod_info/.test(url)
    ? { info: { plot: 'P', releasedate: '2024-03-01', rating: '7.8', duration: '00:00:00' }, movie_data: { container_extension: 'mkv' } }
    : [{ stream_id: 5, name: 'Film', stream_icon: 'f.png', container_extension: 'mp4' }]));
  const [film] = await client.items('movies', '1');
  const movie = await client.movie(film);
  assert.deepEqual([film.id, film.extension, movie.extension, movie.image], ['5', 'mp4', 'mkv', 'f.png']);
  assert.deepEqual(movie.facts, ['2024', '★ 7.8']);
  assert.deepEqual(client.movieUrls(film, movie.extension), ['http://tv.test:80/movie/a%20b/p%2F1/5.mkv']);
});

test('a movie without any information still opens', async () => {
  const movie = await createClient(account, async () => ({ info: [] })).movie({ id: '5', logo: '', extension: 'avi' });
  assert.deepEqual([movie.extension, movie.plot, movie.facts], ['avi', '', []]);
});

test('seasons and episodes are sorted, from an object or a list', async () => {
  const two = [{ id: 21, season: 2, episode_num: '1' }];
  const one = [{ id: 12, season: 1, episode_num: 2 }, { id: 11, season: 1, episode_num: 1, container_extension: 'mkv' }];
  for (const episodes of [{ 2: two, 1: one }, [two, one]]) {
    const client = createClient(account, async () => ({ info: {}, episodes }));
    const { seasons } = await client.series({ id: '9', logo: '' });
    assert.deepEqual(seasons.map((s) => [s.number, s.episodes.map((e) => e.id)]), [[1, ['11', '12']], [2, ['21']]]);
    assert.deepEqual(client.episodeUrls(seasons[0].episodes[0]), ['http://tv.test:80/series/a%20b/p%2F1/11.mkv']);
  }
});

test('radio stations are found among the live channels', async () => {
  let calls = 0;
  const client = createClient(account, async (url) => {
    calls++;
    if (/get_live_categories/.test(url)) return [['1', 'News'], ['2', 'راديو FM'], ['3', 'Readers'], ['4', 'Radio, empty']].map(([category_id, category_name]) => ({ category_id, category_name }));
    return [[1, '1', 'live'], [2, '1', 'radio_streams'], [3, '1', 'live'], [4, '2', 'live'], [5, '3', 'radio_streams']].map(([stream_id, category_id, stream_type]) => ({ stream_id, category_id, stream_type, name: 'S' + stream_id }));
  });
  assert.deepEqual((await client.categories('radio')).map((c) => c.id), ['2', '3']);
  assert.deepEqual((await client.items('radio', '3')).map((i) => [i.id, i.number]), [['5', 1]]);
  assert.deepEqual((await client.items('radio')).map((i) => i.id), ['4', '5']);
  assert.equal(calls, 2);
});

test('radio can be loaded again after a failure', async () => {
  let online = false;
  const client = createClient(account, async () => { if (!online) throw new Error('offline'); return []; });
  await assert.rejects(client.categories('radio'));
  online = true;
  assert.deepEqual(await client.categories('radio'), []);
});

test('login gives the end date of the account', async () => {
  const endsAt = async (exp_date) => (await createClient(account, async () => ({ user_info: { auth: 1, status: 'Active', exp_date } })).login()).endsAt;
  assert.deepEqual([await endsAt('1800000000'), await endsAt(1800000000), await endsAt(null), await endsAt(undefined), await endsAt('')], [1800000000000, 1800000000000, null, undefined, undefined]);
});

test('reads programme names in any language from the guide', async () => {
  const title = Buffer.from('نشرة الأخبار').toString('base64');
  const client = createClient(account, async () => ({ epg_listings: [{ title, start_timestamp: '100', stop_timestamp: '200' }, { title: '', start_timestamp: '200', stop_timestamp: '300' }] }));
  assert.deepEqual(await client.guide({ id: '1' }), [{ title: 'نشرة الأخبار', start: 100000, end: 200000 }]);
  assert.deepEqual(await createClient(account, async () => ({ user_info: {} })).guide({ id: '1' }), []);
});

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
  await assert.rejects(loginWith({ auth: 0 }), /Wrong username/);
  await assert.rejects(loginWith({ auth: '1', status: 'Expired' }), /expired/);
  await loginWith({ auth: '1', status: 'Active' });
});

test('stream links are escaped and use the formats the account allows', async () => {
  const client = createClient(account, async () => ({ user_info: { auth: 1, allowed_output_formats: ['ts', 'rtmp'] } }));
  assert.equal(client.streamUrls({ id: '7' }).length, 2);
  await client.login();
  assert.deepEqual(client.streamUrls({ id: '7' }), ['http://tv.test:80/live/a%20b/p%2F1/7.ts']);
});

test('reads lists sent as an object as well as an array', async () => {
  const client = createClient(account, async () => ({ 0: { category_id: 3, category_name: 'News' } }));
  assert.deepEqual(await client.categories(), [{ id: '3', name: 'News' }]);
});

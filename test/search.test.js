const test = require('node:test');
const assert = require('node:assert/strict');
const { createIndex } = require('../app/js/search.js');

const index = createIndex(['Night Signal', 'The Last Night', 'Amélie', 'أفلام الأكشن', 'مُسَلسَل ليلى', 'مدرسة ٧'].map((name, i) => ({ id: String(i), number: 90 + i, name, logo: '', extension: 'mkv' })));
const ids = (query) => index.find(query).map((item) => item.id);

test('finds every word in any order, names that start with the text first', () => {
  assert.deepEqual(ids('night'), ['0', '1']);
  assert.deepEqual(ids('  NIGHT last '), ['1']);
  assert.deepEqual(ids('nothing'), []);
  assert.deepEqual(ids('   '), []);
});

test('accents and Arabic spelling variants do not matter', () => {
  assert.deepEqual(ids('amelie'), ['2']);
  assert.deepEqual(ids('افلام الاكشن'), ['3']);
  assert.deepEqual(ids('مسلسل ليلي'), ['4']);
  assert.deepEqual(ids('مدرسه 7'), ['5']);
});

test('results are numbered from 1 and keep their file type', () => {
  assert.deepEqual(index.find('last').map((item) => [item.number, item.extension]), [[1, 'mkv']]);
});

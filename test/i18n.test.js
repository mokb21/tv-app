const test = require('node:test');
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createI18n, TEXTS } = require('../app/js/i18n.js');

const read = (file) => readFileSync(join(__dirname, '../app', file), 'utf8');
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

test('both languages have the same texts with the same values', () => {
  assert.deepEqual(Object.keys(TEXTS.ar), Object.keys(TEXTS.en));
  for (const key of Object.keys(TEXTS.en)) assert.deepEqual(placeholders(TEXTS.ar[key]), placeholders(TEXTS.en[key]), key);
});

test('every text the app asks for exists', () => {
  const scripts = readdirSync(join(__dirname, '../app/js')).map((file) => read(`js/${file}`)).join('\n');
  const used = [
    ...[...read('index.html').matchAll(/data-text="(\w+)"/g)],
    ...[...scripts.matchAll(/\bt\('(\w+)'/g)],
    ...[...scripts.matchAll(/\bt\(.*\? '(\w+)' : '(\w+)'\)/g)].flatMap(([, a, b]) => [[null, a], [null, b]]),
    ...[...scripts.matchAll(/(?:label): '(\w+)'/g)],
    ...[...scripts.matchAll(/failure\('(\w+)'/g)],
  ].map((match) => match[1]);
  assert.ok(used.length > 25);
  for (const key of used) assert.ok(TEXTS.en[key], key);
});

test('uses the saved language first, then the language of the TV', () => {
  assert.equal(createI18n(null, 'ar-AE').language(), 'ar');
  assert.equal(createI18n(null, 'fr-FR').language(), 'en');
  assert.equal(createI18n('en', 'ar-AE').language(), 'en');
});

test('switches language and fills in values', () => {
  const i18n = createI18n('en');
  assert.equal(i18n.t('position', { index: 4, total: 12 }), '4 of 12');
  assert.equal(i18n.toggle(), 'ar');
  assert.equal(i18n.isRtl(), true);
  assert.equal(i18n.t('position', { index: 4, total: 12 }), '4 من 12');
});

test('no text is left unused', () => {
  const code = read('index.html') + readdirSync(join(__dirname, '../app/js')).filter((file) => file !== 'i18n.js').map((file) => read(`js/${file}`)).join('\n');
  for (const key of Object.keys(TEXTS.en)) assert.match(code, new RegExp(`['"]${key}['"]`), key);
});

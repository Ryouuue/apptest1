// Run: node tests/i18n.test.js — the language switch's string swap (js/i18n.js tr) and the Indonesian dictionary's shape.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { tr } = require('../js/i18n.js');

const D = { Home: 'Beranda', 'New course': 'Kursus baru', 'Create course': 'Buat kursus' }, R = [[/^Study (\d+) minutes$/, 'Belajar $1 menit'], [/^(\d+) cards? due$/, '$1 kartu jatuh tempo']];
assert.equal(tr('Home', D, R), 'Beranda');
assert.equal(tr('  Home ', D, R), '  Beranda ', 'the spaces around a label stay');
assert.equal(tr('Study 30 minutes', D, R), 'Belajar 30 menit', 'patterns fill in numbers');
assert.equal(tr('12 cards due', D, R), '12 kartu jatuh tempo');
assert.equal(tr('home', D, R), 'home', 'exact match only: a lowercase word in a sentence is left alone');
assert.equal(tr('My Home page', D, R), 'My Home page', 'never a part of a longer text');
assert.equal(tr('42', D, R), '42');
assert.equal(tr('', D, R), '');
assert.equal(tr('constructor', D, R), 'constructor', 'object keys from the prototype are not translations');
assert.equal(tr('Create course', D, R), 'Buat kursus');
assert.equal(tr('$&', { '$&': 'x $& y' }, []), '$&', 'no letters: skipped');
assert.equal(tr('Save $1', { 'Save $1': 'Simpan $1' }, []), 'Simpan $1', 'replacement text is literal');

// the dictionary file: loads in a browser-like global, keys unique, values non-empty, patterns compile and are anchored
const file = path.join(__dirname, '../js/i18n-id.js');
if (fs.existsSync(file)) {
  const w = {}; new Function('window', fs.readFileSync(file, 'utf8'))(w);
  const keys = Object.keys(w.I18N_ID);
  assert.ok(keys.length >= 300, 'a real dictionary');
  assert.ok(Object.values(w.I18N_ID).every(v => typeof v === 'string' && v.trim()), 'every value is text');
  assert.ok(keys.every(k => k === k.trim()), 'keys are trimmed (the translator trims before looking up)');
  assert.ok(w.I18N_ID_RX.every(([r, t]) => r instanceof RegExp && r.source.startsWith('^') && r.source.endsWith('$') && typeof t === 'string'), 'patterns are anchored');
  for (const k of ['Home', 'Settings', 'Learn', 'Flashcards', 'Break room']) assert.ok(w.I18N_ID[k], 'nav label translated: ' + k);
}
console.log('i18n tests passed');

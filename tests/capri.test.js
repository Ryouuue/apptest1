// Run: node tests/capri.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const M = require('../js/capri-mind.js');
const r0 = () => 0;
const ctx = (o = {}) => ({ rand: r0, now: '2026-11-22T09:30:00', today: '2026-11-22', name: 'Ryo', ...o });
const act = (t, o) => M.reply(t, ctx(o)).act || {};

// language: auto follows what was typed, a fixed choice wins
assert.equal(M.detect('apa itu fotosintesis', 'auto'), 'id');
assert.equal(M.detect('what is photosynthesis', 'auto'), 'en');
assert.equal(M.detect('ok', 'auto', 'id'), 'id', 'unclear text keeps the last language');
assert.equal(M.detect('apa kabar', 'en'), 'en');
assert.equal(M.reply('halo capri', ctx()).lang, 'id');

// her names and sound-alikes are stripped; a bare "hi capri" stays a greeting
assert.equal(M.strip('Hey Capri, what\'s due?'), "what's due?");
assert.equal(M.strip('Big Z open notes'), 'open notes');
assert.equal(M.strip('caprice, quiz me'), 'quiz me');
assert.match(M.reply('halo capri', ctx()).text, /Pagi/);

// tasks: list, add with a due day, both languages, user's capitals kept
const tasks = [{ t: 'Essay', due: '2026-11-20', done: 0 }, { t: 'Read ch. 3', due: '2026-11-22', done: 0 }, { t: 'Old', done: 1 }];
assert.match(M.reply("what's due", ctx({ tasks })).text, /1 overdue.*1 due today.*Essay/);
assert.deepEqual(act('add task read chapter 4 tomorrow'), { k: 'addTask', t: 'read chapter 4', due: '+1' });
assert.deepEqual(act('tambah tugas kerjakan PR Fisika besok'), { k: 'addTask', t: 'kerjakan PR Fisika', due: '+1' });
assert.deepEqual(act('remind me to call mum'), { k: 'addTask', t: 'call mum', due: '' });

// focus timer, open pages, sealed off from the outside
assert.deepEqual(act('focus 45'), { k: 'focus', min: 45 });
assert.deepEqual(act('mulai fokus 30'), { k: 'focus', min: 30 });
assert.equal(act('focus', { timer: { running: true, mode: 'focus', left: 600 } }).k, undefined, 'no second timer');
assert.deepEqual(act('open notes'), { k: 'go', p: 'notes' });
assert.deepEqual(act('Open the Big Archive'), { k: 'go', p: 'board' });
assert.deepEqual(act('buka kalender'), { k: 'go', p: 'calendar' });
assert.equal(act('open spotify').k, undefined);
assert.match(M.reply('search google for cats', ctx()).text, /No net/);
assert.match(M.reply('buka youtube', ctx()).text, /internet/i);

// knowledge = the user's own notes and cards
const notes = [{ title: 'Study techniques', body: '- **Active recall** is testing yourself instead of re-reading\n- **Pomodoro** is a short focus block' }];
assert.match(M.reply('what is active recall', ctx({ notes })).text, /Study techniques.*testing yourself/);
assert.match(M.reply('apa itu pomodoro', ctx({ notes })).text, /short focus block/);
assert.match(M.reply('what is quantum foam', ctx({ notes })).text, /isn’t in your notes/);
assert.deepEqual(act('card H2O = water'), { k: 'addCard', q: 'H2O', a: 'water' });

// quiz: asks a card, grades the next message, skip reveals
const cards = [{ id: 'c1', q: 'Capital of France', a: 'Paris', due: '2026-11-01' }];
const q = M.reply('quiz me', ctx({ cards }));
assert.equal(q.pending.id, 'c1');
assert.deepEqual(M.reply('paris', ctx({ pending: q.pending })).act, { k: 'review', id: 'c1', ok: true });
assert.deepEqual(M.reply('pariss', ctx({ pending: q.pending })).act, { k: 'review', id: 'c1', ok: true }, 'a typo still counts');
assert.deepEqual(M.reply('london', ctx({ pending: q.pending })).act, { k: 'review', id: 'c1', ok: false });
assert.match(M.reply('skip', ctx({ pending: q.pending })).text, /Paris/);
assert.equal(M.reply('stop', ctx({ pending: q.pending })).act.k, 'quizEnd');
assert.match(M.reply('quiz me', ctx()).text, /No flashcards/);

// memory
assert.deepEqual(act('remember my exam is on friday'), { k: 'remember', t: 'my exam is on friday' });
assert.match(M.reply('what do you remember', ctx({ mem: [{ t: 'my exam is on friday' }] })).text, /exam is on friday/);
assert.deepEqual(act('forget exam', { mem: [{ t: 'my exam is on friday' }] }), { k: 'forget', t: 'my exam is on friday' });
assert.deepEqual(act('forget everything'), { k: 'forget', all: true });

// small talk and odds and ends
assert.match(M.reply('hi', ctx()).text, /Morning|Rise/);
assert.equal(act('speak indonesian').v, 'id');
assert.equal(act('colour Toxic').v, 'toxic');
assert.equal(act('mod check').k, 'modcheck');
assert.match(M.reply('mod check', ctx({ checks: 2 })).text, /check number 3/);
assert.equal(act('call me Ryo-kun').v, 'Ryo-kun');
assert.ok(M.reply('asdfgh', ctx()).text.length > 0, 'always answers');
for (const k of Object.keys(M.T.en)) assert.ok(M.T.id[k], 'Indonesian line missing: ' + k);

// Contained: her code never reaches the network, the PC or the desktop bridge.
for (const f of ['js/capri-mind.js', 'js/capri.js']) {
  const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/, /tempoApp/, /\brequire\s*\(/, /\bimport\s*\(/, /\beval\s*\(/, /new Function/, /window\.open\s*\(/, /https?:\/\//, /RTCPeer/, /navigator\.(mediaDevices|clipboard|geolocation)/])
    assert.ok(!bad.test(src), `${f} must not use ${bad}`);
}
console.log('capri tests passed');

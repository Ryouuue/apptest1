// Run: node tests/games.test.js
const assert = require('assert');
const G = require('../js/games.js');

// chess move generation against known perft counts (covers castling, en passant, promotion, pins and checks)
assert.equal(G.perft(G.fromFen(G.START), 3), 8902);
assert.equal(G.perft(G.fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'), 2), 2039); // "Kiwipete"
assert.equal(G.perft(G.fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'), 3), 2812);
assert.equal(G.perft(G.fromFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'), 2), 264);

// game end states
let st = G.fromFen(G.START);
for (const [f, t] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) st = G.play(st, G.legal(st).find(m => G.sqName(m.f) === f && G.sqName(m.t) === t));
assert.equal(G.status(st), 'mate', "fool's mate");
assert.equal(G.status(G.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), 'stalemate');
assert.equal(G.status(G.fromFen('7k/8/6K1/8/8/8/8/8 w - - 0 1')), 'draw', 'bare kings');

// every bot returns a legal move; the strong one takes a hanging queen and finds mate in one
const legalIds = s => G.legal(s).map(m => m.f + '-' + m.t);
for (const b of G.BOTS) { const m = G.botMove(G.fromFen(G.START), b.id); assert.ok(legalIds(G.fromFen(G.START)).includes(m.f + '-' + m.t), b.id); }
const hang = G.fromFen('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1');
assert.equal(G.sqName(G.botMove(hang, 'oakley').t), 'd5');
const m1 = G.fromFen('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
const mm = G.botMove(m1, 'oakley'); assert.equal(G.status(G.play(m1, mm)), 'mate', 'back-rank mate in one');

// minesweeper: first click is never a mine and opens an area; counts are right
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const g = G.msNew(9, 9, 10, 40, rnd);
assert.equal(g.mine.filter(Boolean).length, 10);
assert.ok(!g.mine[40] && G.around(40, 9, 9).every(i => !g.mine[i]));
assert.ok(G.msOpen(g, 40).length >= 9);
assert.ok(g.num.every((n, i) => n === G.around(i, 9, 9).filter(j => g.mine[j]).length));
assert.ok(!G.msWon(g));
g.mine.forEach((m, i) => { if (!m) g.open[i] = true; }); assert.ok(G.msWon(g));

// sudoku: the puzzle has exactly one solution, it matches, and the clue count is near the target
for (const clues of [G.SD.easy, G.SD.hard]) {
  const { puz, sol } = G.sdNew(clues, rnd);
  assert.equal(G.count(puz.slice()), 1);
  assert.ok(puz.every((v, i) => !v || v === sol[i]));
  const n = puz.filter(Boolean).length; assert.ok(n >= clues && n <= clues + 6, `clues ${n}`);
  for (let i = 0; i < 81; i++) { const s = sol.slice(); s[i] = 0; assert.equal(G.cands(s, i), 1 << sol[i]); } // the solution is a valid grid
}

// pairs: every face appears exactly twice; match, miss and repeat clicks behave
for (const [l, [r, c]] of Object.entries(G.PAIRS)) {
  const p = G.prNew(r, c, rnd), n = {};
  p.deck.forEach(f => (n[f] = (n[f] || 0) + 1));
  assert.equal(p.deck.length, r * c, l); assert.ok(Object.values(n).every(k => k === 2), l);
}
const pr = G.prNew(3, 4, rnd), twin = i => pr.deck.findIndex((f, j) => j !== i && f === pr.deck[i]), other = i => pr.deck.findIndex(f => f !== pr.deck[i]);
assert.equal(G.prFlip(pr, 0), 'first'); assert.equal(G.prFlip(pr, 0), '', 'same card twice');
assert.equal(G.prFlip(pr, other(0)), 'miss'); assert.equal(pr.pick.length, 2);
assert.equal(G.prFlip(pr, 0), 'first', 'the next flip clears a missed pair'); assert.equal(G.prFlip(pr, twin(0)), 'match');
assert.ok(pr.done[0] && pr.done[twin(0)]); assert.equal(G.prFlip(pr, 0), '', 'matched cards stay put'); assert.equal(pr.flips, 4);
for (let i = 0; i < 12; i++) if (!pr.done[i]) { G.prFlip(pr, i); G.prFlip(pr, twin(i)); }
assert.ok(G.prWon(pr));

// typing: card fronts are cleaned and deduped, short pools get topped up, stats count only correct words
const tp = G.typePool(['The _____ makes ATP.', 'the Mitochondria', '"Osmosis," water moves', '', null, 'x 1945']);
assert.deepEqual(tp.pool.slice(0, tp.own), ['The', 'makes', 'ATP', 'Mitochondria', 'Osmosis', 'water', 'moves', '1945']);
assert.ok(tp.pool.length >= 20 && new Set(tp.pool.map(w => w.toLowerCase())).size === tp.pool.length);
const many = Array.from({ length: 30 }, (_, i) => 'term' + i), mp = G.typePool(many);
assert.equal(mp.own, 30); assert.equal(mp.pool.length, 30, 'no top-up with enough own words');
const tw = G.typeWords(mp.pool, 75, rnd); assert.equal(tw.length, 75); assert.ok(tw.every(w => many.includes(w)));
const ts = G.typeStats(['alpha', 'beta', 'gamma'], ['alpha', 'bete', 'gam'], 60000);
assert.deepEqual(ts, { wpm: 1, acc: 79, right: 1, wrong: 2 }); // 11 of 14 letters right; only "alpha " (6 chars) counts toward WPM
assert.deepEqual(G.typeStats(['a'], [], 0), { wpm: 0, acc: 100, right: 0, wrong: 0 });

// typing top-up follows the app language: the Indonesian list for 'id', English for 'en', unset or anything else
const ID = G.TYPE_WORDS_ID;
assert.ok(ID.length >= 80 && ID.length <= 100, `id list size ${ID.length}`);
assert.equal(new Set(ID).size, ID.length, 'id list has no duplicates'); assert.ok(ID.every(w => /^\p{Ll}+$/u.test(w)), 'id list is lowercase words');
const idp = G.typePool(['Mitokondria', 'rumus'], 'id');
assert.equal(idp.own, 2); assert.deepEqual(idp.pool.slice(0, 2), ['Mitokondria', 'rumus'], 'own words first');
assert.deepEqual(idp.pool.slice(2), ID.filter(w => w !== 'rumus'), 'then every Indonesian word, minus ones the user already has');
const enp = G.typePool([], 'en');
assert.ok(enp.pool.includes('equation') && !enp.pool.some(w => ID.includes(w)), 'English top-up has no Indonesian words');
assert.deepEqual(G.typePool([]).pool, enp.pool, 'English when no language is set'); assert.deepEqual(G.typePool([], 'fr').pool, enp.pool, 'English for other languages');
assert.equal(G.typePool(many, 'id').pool.length, 30, 'no top-up in Indonesian either with enough own words');

console.log('games ok');
